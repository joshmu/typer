// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the road stands on inside the library: a viaduct over nothing, built of
 * shut books laid flat, eight leaves thick, on arches. It is laid as the
 * sentence is laid, and its working end is ragged. One ribbon of sections
 * across the road. The arches and the ragged end are cut in the shader, so a
 * longer road costs no more geometry than a short one.
 */
import * as THREE from "three";
import { MATTER, matter } from "../../road/matter";
import type { Track } from "../track";

/**
 * The top of it lies this far under the road's own line, and the floor this far
 * under that.
 */
export const DECK = 1.3;
export const DEEP = 27;
/**
 * Its edges, metres to the left of the road: near the reader, and on the far
 * side.
 */
export const NEAR = -2.7;
export const FAR = 7.4;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const STEP = 0.9;
const MOST = 170;
/**
 * Across: where, how far down, which way it faces (0 up, 1 to the reader, 2
 * away), and what it is (0 paving, 1 kerb, 2 wall, 3 an inner leaf).
 */
const PROFILE: [v: number, down: number, face: number, what: number][] = [
	[NEAR - 0.35, 0, 0, 0],
	[-0.6, 0, 0, 0],
	[FAR - 0.7, 0, 0, 0],
	[NEAR - 0.35, 0, 1, 1],
	[NEAR - 0.35, 0.62, 1, 1],
	[NEAR, 0.62, 1, 2],
	[NEAR, DEEP, 1, 2],
	...[-1.1, 0.6, 2.3, 4.0, 5.7].flatMap(
		(v) =>
			[
				[v, 0.62, 1, 3],
				[v, DEEP, 1, 3],
			] as [number, number, number, number][],
	),
	[FAR, -0.42, 2, 2],
	[FAR, DEEP, 2, 2],
	[FAR - 0.7, 0, 1, 1],
	[FAR - 0.7, -0.42, 1, 1],
	[FAR - 0.7, -0.42, 0, 1],
	[FAR, -0.42, 0, 1],
];
/** Which neighbours in the profile are joined. */
const JOIN = [
	[0, 1],
	[1, 2],
	[3, 4],
	[5, 6],
	[7, 8],
	[9, 10],
	[11, 12],
	[13, 14],
	[15, 16],
	[17, 18],
	[19, 20],
	[21, 22],
].filter(([, b]) => b < PROFILE.length);

/**
 * The channel a river comes through on, where there is no ground for it either:
 * a lip each side of the water, and the same arches under it.
 */
const CHANNEL: typeof PROFILE = [
	[-1, 0.95, 1, 1],
	[-1, -0.3, 1, 1],
	[-1, -0.3, 0, 1],
	[-2.5, -0.3, 0, 1],
	[-2.5, -0.3, 1, 1],
	[-2.5, 0.4, 1, 1],
	[-2.3, 0.4, 1, 2],
	[-2.3, DEEP, 1, 2],
	[1, 0.95, 2, 1],
	[1, -0.3, 2, 1],
	[1, -0.3, 0, 1],
	[2.5, -0.3, 0, 1],
	[2.5, -0.3, 2, 1],
	[2.5, 0.4, 2, 1],
	[2.3, 0.4, 2, 2],
	[2.3, DEEP, 2, 2],
	[-1.4, -0.03, 0, 4],
	[1.4, -0.03, 0, 4],
];
export class Viaduct {
	readonly mesh: THREE.Mesh;
	readonly uniforms = {
		uFrom: { value: -1e6 },
		uEnd: { value: 0 },
		uCut: { value: new THREE.Vector4(0, 0, 0, 0) },
		uIce: { value: 0 },
		uTime: { value: 0 },
	};
	private want = 0;
	private p = new THREE.Vector3();
	private a = new Float32Array(MOST);
	private n = 0;
	constructor(
		private profile = PROFILE,
		private join = JOIN,
	) {
		const PROFILE = profile;
		const JOIN = join;
		const R = PROFILE.length;
		const g = new THREE.BufferGeometry();
		for (const [k, s] of [
			["position", 3],
			["normal", 3],
			["at", 4],
		] as const) {
			const t = new THREE.BufferAttribute(new Float32Array(MOST * R * s), s);
			t.setUsage(THREE.DynamicDrawUsage);
			g.setAttribute(k, t);
		}
		const idx: number[] = [];
		for (let i = 0; i + 1 < MOST; i++) {
			for (const [a, b] of JOIN) {
				const p = i * R;
				const q = p + R;
				idx.push(p + a, q + a, p + b, q + a, q + b, p + b);
			}
		}
		g.setIndex(idx);
		const m = matter(
			"viaduct",
			new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
			MATTER.arches,
			(s) => {
				Object.assign(s.uniforms, this.uniforms);
				s.vertexShader = s.vertexShader
					.replace("#include <common>", "#include <common>\nattribute vec4 at;")
					.replace(
						"#include <begin_vertex>",
						"#include <begin_vertex>\nvTint = at; vAt = position;",
					);
			},
		);
		this.mesh = new THREE.Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.receiveShadow = true;
		this.mesh.name = "viaduct";
		this.mesh.visible = false;
	}
	/**
	 * Lay it along the road from `u0` to `u1`, wherever `here` says there is no
	 * ground.
	 */
	lay(t: Track, u0: number, u1: number, here: (x: number) => boolean) {
		const PROFILE = this.profile;
		const JOIN = this.join;
		const g = this.mesh.geometry;
		const pos = g.getAttribute("position") as THREE.BufferAttribute;
		const nor = g.getAttribute("normal") as THREE.BufferAttribute;
		const at = g.getAttribute("at") as THREE.BufferAttribute;
		const R = PROFILE.length;
		const P = pos.array as Float32Array;
		const N = nor.array as Float32Array;
		const A = at.array as Float32Array;
		let n = 0;
		let from = 1e9;
		const first = Math.ceil(Math.max(u0, t.start) / STEP) * STEP;
		for (let u = first; u <= u1 + STEP && n < MOST; u += STEP) {
			t.land(u, this.p);
			const { x, y, z } = this.p;
			if (!here(x)) {
				if (n) {
					break;
				}
				continue;
			}
			from = Math.min(from, u);
			const h = t.heading(u);
			const sx = -Math.sin(h);
			const sz = -Math.cos(h);
			this.a[n] = u;
			PROFILE.forEach(([v, down, face, what], i) => {
				const j = (n * R + i) * 3;
				P[j] = x + sx * v;
				P[j + 1] = y - DECK - down;
				P[j + 2] = z + sz * v;
				N[j] = face ? (face === 1 ? -sx : sx) : 0;
				N[j + 1] = face ? 0 : 1;
				N[j + 2] = face ? (face === 1 ? -sz : sz) : 0;
				const k = (n * R + i) * 4;
				A[k] = u;
				A[k + 1] = down;
				A[k + 2] = v;
				A[k + 3] = what;
			});
			n++;
		}
		this.n = n;
		this.mesh.visible = n > 1;
		g.setDrawRange(0, Math.max(0, n - 1) * JOIN.length * 6);
		this.uniforms.uFrom.value = from;
		this.want = Math.min(u1, n ? this.a[n - 1] : u1);
		if (
			this.uniforms.uEnd.value > this.want ||
			this.want - this.uniforms.uEnd.value > 60
		) {
			this.uniforms.uEnd.value = this.want;
		}
		for (const b of [pos, nor, at]) {
			b.clearUpdateRanges();
			b.addUpdateRange(0, n * R * b.itemSize);
			b.needsUpdate = true;
		}
	}
	/**
	 * Lay it as a channel for a river instead: straight on both ways, with the
	 * same bend in it as the water.
	 */
	channel(
		c:
			| { x: number; z: number; yaw: number; half: number; y: number }
			| undefined,
	) {
		if (!c) {
			this.mesh.visible = false;
			this.held = "";
			return;
		}
		const key = [c.x, c.z, c.yaw, c.half, c.y].map((v) => v.toFixed(2)).join();
		if (key === this.held) {
			return;
		}
		this.held = key;
		const wave = (al: number) => {
			const k = clamp01((Math.abs(al) - 4) / 16);
			return Math.sin(al * 0.1) * 2.2 * k * k * (3 - 2 * k);
		};
		const cs = Math.cos(c.yaw);
		const sn = Math.sin(c.yaw);
		const g = this.mesh.geometry;
		const [P, N, A] = ["position", "normal", "at"].map(
			(k) => (g.getAttribute(k) as THREE.BufferAttribute).array as Float32Array,
		);
		const R = this.profile.length;
		let n = 0;
		for (let al = -120; al <= 80; al += 2) {
			const h = c.half * (1 + 0.012 * Math.abs(al));
			const mid = wave(al);
			const lip = clamp01((-1 - al) / 5);
			/*
			 * on the reader's side of the road there is no lip, or it would stand in
			 * front of the words
			 */
			this.profile.forEach(([v, down, face, what], i) => {
				const q = mid + Math.sign(v) * (h + Math.abs(v) - 0.85);
				const j = (n * R + i) * 3;
				P[j] = c.x + q * cs + al * sn;
				P[j + 1] =
					c.y - (down < 0 && what !== 4 ? down * lip + (1 - lip) * 0.12 : down);
				P[j + 2] = c.z - q * sn + al * cs;
				const s = Math.sign(v) * (Math.abs(v) > 1.5 ? 1 : -1);
				N[j] = face ? s * cs : 0;
				N[j + 1] = face ? 0 : 1;
				N[j + 2] = face ? -s * sn : 0;
				const k = (n * R + i) * 4;
				A[k] = al;
				A[k + 1] = Math.max(0, down);
				A[k + 2] = v;
				A[k + 3] = what;
			});
			n++;
		}
		this.mesh.visible = true;
		g.setDrawRange(0, (n - 1) * this.join.length * 6);
		this.uniforms.uFrom.value = -1e6;
		this.want = this.uniforms.uEnd.value = 1e6;
		for (const k of ["position", "normal", "at"]) {
			const b = g.getAttribute(k) as THREE.BufferAttribute;
			b.clearUpdateRanges();
			b.needsUpdate = true;
		}
	}
	private held = "";
	/**
	 * The working end goes forward at the pace of somebody setting stones, only
	 * very fast.
	 */
	update(
		dt: number,
		cut: { x: number; z: number; yaw: number; half: number } | undefined,
	) {
		const e = this.uniforms.uEnd;
		e.value += (this.want - e.value) * (1 - Math.exp(-dt * 3.2));
		if (cut) {
			this.uniforms.uCut.value.set(cut.x, cut.z, cut.yaw, cut.half);
		} else {
			this.uniforms.uCut.value.w = 0;
		}
	}
}
export const channel = () =>
	new Viaduct(
		CHANNEL,
		CHANNEL.map((_, i) => [i, i + 1]).filter((_, i) => i % 2 === 0),
	);
