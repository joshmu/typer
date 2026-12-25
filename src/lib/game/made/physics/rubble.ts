// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Broken pieces that have weight: lumps of concrete with the bars still in
 * them, clods of earth, shards of ice. One draw for all of them. Each looks
 * exactly like the hull that is being solved, so what touches is what is seen
 * to touch.
 */
import * as THREE from "three";
import { box, dice, type Hull, shatter } from "./hull";
import { NOISE } from "./loose";
export type Stuff = "stone" | "earth" | "ice";
export interface Piece {
	hull: Hull;
	stuff: Stuff;
	geo: number;
}
export const MATTER: Record<
	Stuff,
	{ density: number; grip: number; bounce: number }
> = {
	stone: { density: 1, grip: 0.66, bounce: 0.1 },
	earth: { density: 0.62, grip: 0.9, bounce: 0.0 },
	ice: { density: 0.4, grip: 0.12, bounce: 0.18 },
};
/**
 * Flat faces from a hull, edges knocked back a little so they catch the light.
 * `at` is a number of its own for each piece.
 */
export function facets(
	h: Hull,
	stuff: Stuff,
	bars = 0,
	rnd = dice(1),
): THREE.BufferGeometry {
	const pos: number[] = [];
	const nor: number[] = [];
	const mat: number[] = [];
	const kind = stuff === "stone" ? 0 : stuff === "earth" ? 1 : 2;
	const c = Math.min(0.035, h.thin * 0.12);
	const V = (i: number) =>
		new THREE.Vector3(h.v[i * 3], h.v[i * 3 + 1], h.v[i * 3 + 2]);
	const N = (f: number) =>
		new THREE.Vector3(h.n[f * 3], h.n[f * 3 + 1], h.n[f * 3 + 2]);
	const tri = (
		a: THREE.Vector3,
		b: THREE.Vector3,
		d: THREE.Vector3,
		n: THREE.Vector3,
		m = kind,
	) => {
		pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
		for (let i = 0; i < 3; i++) {
			nor.push(n.x, n.y, n.z);
			mat.push(m);
		}
	};
	// each face drawn in from its edge, then a strip across every edge and a cap
	// on every corner
	const inner: THREE.Vector3[][] = h.faces.map((f) => {
		const mid = f
			.reduce((m, i) => m.add(V(i)), new THREE.Vector3())
			.multiplyScalar(1 / f.length);
		return f.map((i) => {
			const p = V(i);
			const d = mid.clone().sub(p);
			return p.addScaledVector(d.normalize(), c * 1.3);
		});
	});
	h.faces.forEach((_, f) => {
		const p = inner[f];
		for (let i = 1; i + 1 < p.length; i++) {
			tri(p[0], p[i], p[i + 1], N(f));
		}
	});
	const of = new Map<string, [number, number]>();
	h.faces.forEach((f, k) =>
		f.forEach((a, i) => of.set(`${a},${f[(i + 1) % f.length]}`, [k, i])),
	);
	const round = new Map<number, THREE.Vector3[]>();
	h.faces.forEach((f, k) =>
		f.forEach((a, i) => {
			const l = round.get(a) ?? [];
			l.push(inner[k][i]);
			round.set(a, l);
			const b = f[(i + 1) % f.length];
			const o = of.get(`${b},${a}`);
			if (!o || o[0] < k) {
				return;
			}
			const [g, j] = o;
			const n = N(k).add(N(g)).normalize();
			const p0 = inner[k][i];
			const p1 = inner[k][(i + 1) % f.length];
			const q0 = inner[g][j];
			const q1 = inner[g][(j + 1) % h.faces[g].length];
			tri(p0, q1, q0, n);
			tri(p0, q0, p1, n);
		}),
	);
	for (const [i, l] of round) {
		const n = V(i).normalize();
		const m = l
			.reduce((s, p) => s.add(p), new THREE.Vector3())
			.multiplyScalar(1 / l.length);
		const u = new THREE.Vector3(0.3, 1, 0.2).cross(n).normalize();
		const w = n.clone().cross(u);
		l.sort(
			(a, b) =>
				Math.atan2(a.clone().sub(m).dot(w), a.clone().sub(m).dot(u)) -
				Math.atan2(b.clone().sub(m).dot(w), b.clone().sub(m).dot(u)),
		);
		for (let k = 1; k + 1 < l.length; k++) {
			tri(l[0], l[k], l[k + 1], n);
		}
	}
	// the steel that held it: bent bars out of a broken face
	for (let k = 0; k < bars; k++) {
		const f = Math.floor(rnd() * h.faces.length);
		const n = N(f);
		const l = h.faces[f];
		const p = V(l[0]).lerp(V(l[Math.floor(l.length / 2)]), 0.3 + rnd() * 0.4);
		const t = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)
			.cross(n)
			.normalize();
		let a = p.clone().addScaledVector(n, -0.03);
		let d = n.clone();
		for (let s = 0; s < 3; s++) {
			const b = a.clone().addScaledVector(d, 0.1 + rnd() * 0.07);
			const u = new THREE.Vector3().crossVectors(d, t).normalize();
			const r = 0.013;
			const e = [
				t.clone().multiplyScalar(r),
				u.clone().multiplyScalar(r),
				t.clone().multiplyScalar(-r),
				u.clone().multiplyScalar(-r),
			];
			for (let q = 0; q < 4; q++) {
				const x = e[q];
				const y = e[(q + 1) % 4];
				const o = x.clone().add(y).normalize();
				tri(a.clone().add(x), a.clone().add(y), b.clone().add(y), o, 3);
				tri(a.clone().add(x), b.clone().add(y), b.clone().add(x), o, 3);
			}
			a = b;
			d = d.addScaledVector(t, (rnd() - 0.4) * 0.9).normalize();
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
	g.setAttribute("mat", new THREE.Float32BufferAttribute(mat, 1));
	return g;
}
const seeds = (w: number, h: number, d: number, n: number, rnd: () => number) =>
	Array.from({ length: n }, (): [number, number, number] => [
		(rnd() - 0.5) * w,
		(rnd() - 0.5) * h,
		(rnd() - 0.5) * d,
	]);
export class Rubble {
	readonly mesh: THREE.BatchedMesh;
	readonly pieces: Piece[] = [];
	readonly by: Record<Stuff, Piece[]> = { stone: [], earth: [], ice: [] };
	private free: number[] = [];
	private m = new THREE.Matrix4();
	private p = new THREE.Vector3();
	private q = new THREE.Quaternion();
	private one = new THREE.Vector3(1, 1, 1);
	constructor(max = 150, more: { hull: Hull; stuff: Stuff }[] = []) {
		const rnd = dice(21);
		const made: { hull: Hull; stuff: Stuff; bars: number }[] = [];
		for (let k = 0; k < 2; k++) {
			for (const h of shatter(
				box(1.1, 0.95, 1.05),
				seeds(1.1, 0.95, 1.05, 9, rnd),
			)) {
				made.push({
					hull: h,
					stuff: "stone",
					bars: h.volume > 0.09 ? 2 : h.volume > 0.05 ? 1 : 0,
				});
			}
		}
		for (const h of shatter(
			box(2.6, 0.8, 2.2),
			seeds(2.6, 0.7, 2.2, 10, rnd),
		)) {
			made.push({ hull: h, stuff: "earth", bars: 0 });
		}
		for (const h of shatter(
			box(1.25, 1.2, 1.0),
			seeds(1.25, 1.2, 1.0, 14, rnd),
		)) {
			made.push({ hull: h, stuff: "ice", bars: 0 });
		}
		for (const o of more) {
			made.push({ ...o, bars: 0 });
		}
		const gs = made.map((o) => facets(o.hull, o.stuff, o.bars, rnd));
		const count = gs.reduce((n, g) => n + g.getAttribute("position").count, 0);
		const mat = new THREE.MeshLambertMaterial();
		mat.customProgramCacheKey = () => "physics-rubble";
		mat.onBeforeCompile = (s) => {
			s.vertexShader = s.vertexShader
				.replace(
					"#include <common>",
					`
#include <common>
						attribute float mat;
						varying float vMat;
						varying vec3 vRest;
						varying vec3 vN0;
					`,
				)
				.replace(
					"#include <begin_vertex>",
					`
#include <begin_vertex>
						vMat = mat;
						vRest = position + float( gl_VertexID ) * 0.0;
						vN0 = normal;
					`,
				);
			s.fragmentShader = s.fragmentShader
				.replace(
					"#include <common>",
					`
#include <common>
						varying float vMat;
						varying vec3 vRest;
						varying vec3 vN0;
						${NOISE}`,
				)
				.replace(
					"#include <color_fragment>",
					/* glsl */ `
						vec3 q = vRest;
						float px = length( fwidth( q ) );
						float fine = 1.0 - smoothstep( 0.012, 0.05, px );
						float a = n3( q * 2.7 + 3.0 ), b = n3( q * 11.0 ), c = n3( q * 27.0 );
						if ( vMat < 0.5 ) {
							/* broken concrete: pale paste, dark stones in it */ vec3 k = mix( vec3( 0.30, 0.305, 0.30 ), vec3( 0.50, 0.50, 0.475 ), a );
							float st = smoothstep( 0.56, 0.62, b );
							k = mix( k, mix( vec3( 0.16, 0.165, 0.17 ), vec3( 0.42, 0.36, 0.30 ), n3( q * 5.0 + 20.0 ) ), st * 0.75 );
							k *= 0.82 + 0.3 * c * fine;
							diffuseColor.rgb = k;
							gEdge = ( b - 0.5 ) * 0.5;
						}
						else if ( vMat < 1.5 ) {
							/* earth: dark and wet below, straw on top */ float top = smoothstep( 0.35, 0.7, vN0.y );
							vec3 k = mix( vec3( 0.075, 0.060, 0.048 ), vec3( 0.20, 0.165, 0.125 ), a * 0.6 + b * 0.4 );
							k = mix( k, vec3( 0.52, 0.44, 0.27 ) * ( 0.55 + 0.7 * n3( q * vec3( 30.0, 3.0, 9.0 ) ) ), top * smoothstep( 0.25, 0.55, b ) );
							diffuseColor.rgb = k;
							gEdge = ( b - 0.5 ) * 0.7;
						}
						else if ( vMat < 2.5 ) {
							/* ice: deep inside, cracks in it, frost on what lies up, and light along its edges */ vec3 v = normalize( vViewPosition );
							float face = abs( dot( v, normalize( vNormal ) ) );
							vec3 look = q - vN0 * 0.10 - v * 0.05;
							float cr = smoothstep( 0.955, 0.99, 1.0 - abs( n3( look * 4.2 ) * 2.0 - 1.0 ) ) + 0.6 * smoothstep( 0.94, 0.99, 1.0 - abs( n3( q * 9.0 + 7.0 ) * 2.0 - 1.0 ) ) * fine;
							vec3 k = mix( vec3( 0.035, 0.11, 0.15 ), vec3( 0.17, 0.36, 0.43 ), n3( look * 2.6 ) );
							k = mix( k, vec3( 0.80, 0.92, 0.97 ), clamp( cr * 0.8 + 0.85 * pow( 1.0 - face, 3.0 ) + smoothstep( 0.60, 0.78, a ) * 0.55, 0.0, 1.0 ) );
							diffuseColor.rgb = k;
							totalEmissiveRadiance = k * 0.35;
							gEdge = ( b - 0.5 ) * 0.2;
						}
						else {
							diffuseColor.rgb = mix( vec3( 0.10, 0.055, 0.035 ), vec3( 0.24, 0.12, 0.065 ), b );
						}
					`,
				);
		};
		this.mesh = new THREE.BatchedMesh(max, count, count, mat);
		this.mesh.frustumCulled = false;
		this.mesh.perObjectFrustumCulled = false;
		this.mesh.sortObjects = false;
		this.mesh.castShadow = this.mesh.receiveShadow = true;
		this.mesh.name = "rubble";
		gs.forEach((g, i) => {
			const id = this.mesh.addGeometry(g);
			const p = { hull: made[i].hull, stuff: made[i].stuff, geo: id };
			this.pieces.push(p);
			this.by[p.stuff].push(p);
		});
		for (let i = 0; i < max; i++) {
			const k = this.mesh.addInstance(this.pieces[0].geo);
			this.mesh.setVisibleAt(k, false);
			this.free.push(k);
		}
	}
	/** Show one more piece. -1 if there are too many. */
	take(p: Piece) {
		const k = this.free.pop();
		if (k === undefined) {
			return -1;
		}
		this.mesh.setGeometryIdAt(k, p.geo);
		this.mesh.setVisibleAt(k, true);
		return k;
	}
	give(k: number) {
		this.mesh.setVisibleAt(k, false);
		this.free.push(k);
	}
	place(
		k: number,
		x: number,
		y: number,
		z: number,
		qx: number,
		qy: number,
		qz: number,
		qw: number,
	) {
		this.mesh.setMatrixAt(
			k,
			this.m.compose(this.p.set(x, y, z), this.q.set(qx, qy, qz, qw), this.one),
		);
	}
	get shown() {
		return this.free.length;
	}
}
