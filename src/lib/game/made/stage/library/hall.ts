// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The library as an event: the doors at the end of the field, the road over
 * nothing behind them, and what comes loose in there when something heavy
 * happens. `Country` owns one of these. It knows nothing about light except
 * where its doors are.
 */
import * as THREE from "three";
import { Crowd, Model, storyMaterial } from "../../road/kit";
import {
	ROOM as AIR,
	AIR_GLSL,
	AIR_UNIFORMS,
	HALL_GLSL,
} from "../../road/light";
import { shaped } from "../../road/shaped";
import type { Track } from "../track";
import { LOOSE, type Loose } from "./shelves";
import { channel, Viaduct } from "./viaduct";

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (a: number, b: number, v: number) => {
	const k = clamp((v - a) / (b - a));
	return k * k * (3 - 2 * k);
};
/**
 * The far wall as the field sees it through the doors: the same drawing, with
 * its own light.
 */
const INSIDE =
	AIR_GLSL +
	"uniform vec4 uIn_glow; uniform vec4 uIn_source;\n" +
	HALL_GLSL.replace(/uAir_glow/g, "uIn_glow").replace(
		/uAir_source/g,
		"uIn_source",
	);
const PIERS = 10;
const TALL = 78;
const WIDE = 62;
const OAK = 0x54483a;
const OAK2 = 0x75644e;
const FE = 0x423d36;
const LEAF = 0xc6b48c;
/**
 * Half of the doors, seen from the field, its meeting edge at x = 0 and the
 * rest of it to the side `s`. The doors are the two boards of a book, and what
 * they shut on is its leaves.
 */
function half(m: Model, s: 1 | -1) {
	m.box(
		WIDE - 5,
		TALL,
		4.4,
		OAK,
		{ at: [s * (WIDE / 2 + 2.5), TALL / 2, 0], surf: "wood" },
		0.4,
	);
	for (let i = 0; i < 5; i++) {
		m.box(
			1.02,
			TALL - 3 - (i % 2),
			3.4 - (i % 3) * 0.3,
			i % 2 ? 0xa8966e : LEAF,
			{ at: [s * (0.55 + i * 1.02), TALL / 2 - 0.4, 0], surf: "leaves" },
			0.12,
		);
	}
	/*
	 * rails and stiles, so that it is a made thing: three panels across, four up
	 */
	for (const x of [6.6, 24.5, 42.5, 60]) {
		m.box(
			3.0,
			TALL - 1,
			1.1,
			OAK2,
			{ at: [s * x, TALL / 2, 2.5], surf: "wood" },
			0.3,
		);
	}
	for (const y of [2.4, 10.5, 45, 61, 76.4]) {
		m.box(
			WIDE - 8,
			2.6,
			1.0,
			OAK2,
			{ at: [s * (WIDE / 2 + 2), y, 2.55], surf: "wood" },
			0.3,
		);
	}
	/* the device: a ring that the doors cut in two when they part */
	const C = 27;
	for (let i = 0; i < 15; i++) {
		const a = ((i + 0.5) / 15) * Math.PI;
		m.box(
			3.2,
			3.2,
			1.6,
			FE,
			{
				at: [s * (0.6 + Math.sin(a) * 14), C + Math.cos(a) * 14, 2.9],
				rot: [0, 0, -s * a + (Math.PI / 2) * 0],
				surf: "iron",
			},
			0.3,
		);
	}
	for (let i = 0; i < 9; i++) {
		const a = ((i + 0.5) / 9) * Math.PI;
		m.box(
			1.2,
			3.1,
			1.2,
			FE,
			{
				at: [s * (0.6 + Math.sin(a) * 8.4), C + Math.cos(a) * 8.4, 2.8],
				rot: [0, 0, -s * a + Math.PI / 2],
				surf: "iron",
			},
			0.2,
		);
	}
	/* straps, with a bolt a person could sit on */
	for (const y of [6.8, 40.5, 52.5, 68]) {
		m.box(
			WIDE - 9,
			1.5,
			0.7,
			FE,
			{ at: [s * (WIDE / 2 + 3), y, 3.1], surf: "iron" },
			0.12,
		);
		for (let i = 0; i < 7; i++) {
			m.ball(
				0.62,
				0x5a5248,
				{ at: [s * (8 + i * 8.6), y, 3.45], scale: [1, 1, 0.6] },
				1,
			);
		}
	}
	/* it runs on wheels, and somebody has to get at them */
	m.box(
		WIDE,
		3.2,
		6.2,
		FE,
		{ at: [s * (WIDE / 2 + 1), 0.4, 0], surf: "iron" },
		0.2,
	);
	for (let i = 0; i < 5; i++) {
		const g = new THREE.CylinderGeometry(2.7, 2.7, 1.1, 20).rotateX(
			Math.PI / 2,
		);
		g.deleteAttribute("uv");
		m.shape(g, [2.2, 2.2, 0.55], 0x4a453d, {
			at: [s * (7 + i * 13), 0.7, 3.7],
			surf: "iron",
		});
		m.ball(
			0.8,
			FE,
			{ at: [s * (7 + i * 13), 0.7, 4.3], scale: [1, 1, 0.5] },
			1,
		);
	}
	/*
	 * a door in the door, two metres high, with a step, a hood and rungs up from
	 * it: the only thing on it the rider could use
	 */
	if (s < 0) {
		m.box(1.7, 2.7, 0.5, 0x15110d, { at: [-13.5, 3.4, 3.2] }, 0.05)
			.box(2.3, 0.3, 1.1, OAK2, { at: [-13.5, 4.95, 3.4] }, 0.05)
			.box(2.6, 0.24, 1.2, FE, { at: [-13.5, 1.95, 3.6] }, 0.04)
			.slab(1.1, 1.9, 0.1, 0xe2c08a, { at: [-13.5, 3.2, 3.48] });
		for (let i = 0; i < 44; i++) {
			m.slab(0.7, 0.07, 0.3, FE, { at: [-16.4, 2.6 + i * 1.1, 3.35] });
		}
	}
	/* patched once, with whatever there was */
	m.box(
		9,
		6.4,
		0.5,
		0x4a3b2a,
		{ at: [s * 33.5, 28.6 + s * 2, 2.5], rot: [0, 0, s * 0.05], surf: "wood" },
		0.08,
	).box(
		7.4,
		1.4,
		0.5,
		0x3d3226,
		{ at: [s * 34, 29.4 + s * 2, 2.9], rot: [0, 0, -s * 0.14], surf: "wood" },
		0.06,
	);
}
/**
 * What somebody waits on who is met away from the road, or is too wide for it:
 * a round pier of the same shut books, a metre across and drawn as wide as it
 * has to be.
 */
function pier(m: Model) {
	const C = [0x2e2922, 0x5a4c36, 0x3a3025, 0x6a5a40, 0x28302c, 0x4c4030];
	let y = 0;
	for (let i = 0; i < 26; i++) {
		const h = 0.75 + ((i * 7) % 5) * 0.13;
		const top = 27.02 - y;
		const r =
			1 + ((i * 11) % 7) * 0.014 - 0.03 + (i > 18 ? 0.06 * (i - 18) : 0);
		m.tube(
			r,
			r,
			h - 0.06,
			C[i % 6],
			{
				at: [0, top - h, 0],
				surf: i % 2 ? "leaves" : "wood",
				top: i ? undefined : 0x8a7a5e,
			},
			30,
		);
		y += h;
		if (y > 27) {
			break;
		}
	}
}
/**
 * What the doors stand in: a cliff of shut books laid flat, higher than the
 * doors, going off to the left until the air takes it.
 */
function wall(m: Model) {
	let s = 11;
	const r = () => {
		s = (Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917) >>> 0;
		return s / 4294967296;
	};
	const C = [0x4e463a, 0x62533f, 0x46544c, 0x62443a, 0x584a3a];
	for (let b = 0; b < 6; b++) {
		const x0 = -58 - b * 25;
		let y = -3;
		const top = 84 + [16, 34, 8, 24, 2, 12][b];
		while (y < top) {
			const h = 2.2 + r() * 3.6;
			const w = 27 + r() * 4;
			const x = x0 - 12 + (r() - 0.5) * 4;
			const z = -5 + (r() - 0.5) * 3.4;
			const d = 17;
			const c = C[Math.floor(r() * 5)];
			if (r() > 0.42) {
				m.box(
					w,
					h,
					d,
					c,
					{
						at: [x, y + h / 2, z],
						rot: [0, (r() - 0.5) * 0.05, (r() - 0.5) * 0.012],
						surf: "wood",
					},
					0.3,
				).box(
					w - 0.9,
					h - 0.9,
					d + 0.02,
					LEAF,
					{ at: [x, y + h / 2, z - 0.35], surf: "wood", top: 0xa08d66 },
					0.05,
				);
			} else {
				m.box(
					w,
					h,
					d,
					c,
					{
						at: [x, y + h / 2, z],
						rot: [0, (r() - 0.5) * 0.05, 0],
						surf: "wood",
					},
					Math.min(1, h * 0.3),
				);
			}
			y += h;
		}
	}
	m.box(150, 20, 18, OAK, { at: [2, TALL + 11, -3], surf: "wood" }, 0.6).box(
		152,
		2.4,
		20,
		OAK2,
		{ at: [2, TALL + 2, -3], surf: "wood" },
		0.3,
	);
	m.box(12, TALL + 4, 15, OAK2, { at: [-56, TALL / 2, -8], surf: "wood" }, 0.5);
	/* the rail it runs on */
	m.box(190, 0.7, 2.2, FE, { at: [10, -2.1, 0], surf: "iron" }, 0.08);
}
const MADE = {
	"door, far half": [-3, (m: Model) => half(m, -1)],
	"door, near half": [-3, (m: Model) => half(m, 1)],
	"door wall": [-3, wall],
	piers: [null, pier],
} as const;
const hallShape = (name: keyof typeof MADE) =>
	shaped(name, () => {
		const [floor, f] = MADE[name];
		const m = new Model(floor);
		f(m);
		return m.build();
	});
export const hallShapes = () => {
	for (const n of Object.keys(MADE) as (keyof typeof MADE)[]) {
		hallShape(n);
	}
};
interface Falling {
	mesh: THREE.InstancedMesh;
	it: Loose;
	on: boolean;
	t: number;
	wait: number;
	base: THREE.Matrix4;
	size: number;
	tip: number;
	spin: number;
	at: THREE.Vector3;
	v: THREE.Vector3;
	free: boolean;
	floor: number;
	slot: number;
	crowd: Crowd | null;
}
export interface Puff {
	(
		x: number,
		y: number,
		z: number,
		vx: number,
		vy: number,
		vz: number,
		size: number,
		life: number,
		dark: number,
		wait: number,
		rise: number,
	): void;
}

export class Hall {
	/** Everything in here that can come away, for whoever gives it weight. */
	readonly loose = LOOSE;
	readonly root = new THREE.Group();
	readonly viaduct = new Viaduct();
	readonly river = channel();
	/** Where the doors are, while they are there. `open` 0 to 1. */
	gate: { x: number; y: number; z: number; open: number } | null = null;
	private v = 0;
	private far: Crowd;
	private near: Crowd;
	private wall: Crowd;
	private piers: Crowd;
	private day: THREE.Mesh;
	private dayU = {
		uTop: { value: new THREE.Vector3(0.36, 0.28, 0.18) },
		uA: { value: 0 },
		uB: { value: 0 },
		uIn_glow: { value: new Float32Array([1, 0.92, 0.74, 0.95]) },
		uIn_source: { value: new Float32Array([0.985, 0.1, -0.17, 5]) },
	};
	private falls: Falling[] = [];
	private stopped = false;
	/** Dust, if anybody is making any. */
	puff: Puff = () => {};
	/** Something heavy came to rest: where, how hard. */
	thud: (x: number, z: number, n: number) => void = () => {};
	/**
	 * Which prop of the country goes by this name, so that a part can be taken
	 * from it.
	 */
	find: (name: string) => {
		crowd: Crowd;
		slots: { shown: boolean; x: number; y: number; z: number }[];
	} | null = () => null;
	constructor() {
		const make = (name: keyof typeof MADE) => {
			const c = new Crowd(hallShape(name), 1, false);
			c.mesh.name = name;
			this.root.add(c.mesh);
			return c;
		};
		this.far = make("door, far half");
		this.near = make("door, near half");
		this.wall = make("door wall");
		{
			this.piers = new Crowd(hallShape("piers"), PIERS, false);
			this.piers.mesh.name = "piers";
			this.root.add(this.piers.mesh);
		}
		const g = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0);
		this.day = new THREE.Mesh(
			g,
			new THREE.ShaderMaterial({
				uniforms: { ...this.dayU, ...AIR_UNIFORMS, uTime: { value: 0 } },
				transparent: true,
				depthWrite: false,
				side: THREE.DoubleSide,
				toneMapped: false,
				vertexShader: `
					varying vec3 vAt;
					varying vec3 vN;
					void main() {
						vec4 w = modelMatrix * vec4( position, 1.0 );
						vAt = w.xyz;
						vN = mat3( modelMatrix ) * vec3( 0.0, 0.0, 1.0 );
						gl_Position = projectionMatrix * viewMatrix * w;
					}
				`,
				fragmentShader: `
					varying vec3 vAt;
					varying vec3 vN;
					uniform float uA;
					uniform float uB;
					uniform vec3 uTop;
					${INSIDE}
					/** Seen from the field it is the hall, with a window at the far end of it; seen from the hall it is the field, with its masts, in weather. Neither is a painting: both turn with the eye. */
					void main() {
						vec3 r = normalize( vAt - cameraPosition );
						bool out1 = dot( r, vN ) < 0.0;
						vec3 c;
						float a;
						if ( out1 ) {
							vec3 mist = mistColour( r, vec3( 0.74, 0.62, 0.42 ) );
							c = hall( r, mist ) * 1.12;
							a = uA;
						}
						else {
							float el = r.y / max( length( r.xz ), 0.001 );
							float az = atan( r.z, -r.x );
							float n = g2( vec2( az * 3.0, el * 9.0 ) ) * 0.6 + g2( vec2( az * 8.0, el * 24.0 ) ) * 0.4;
							c = mix( vec3( 0.90, 0.92, 0.92 ), vec3( 0.66, 0.72, 0.76 ), smoothstep( 0.0, 0.5, el ) );
							c = mix( c, vec3( 0.97 ), smoothstep( 0.50, 0.53, n ) * 0.6 * smoothstep( 0.03, 0.12, el ) );
							float wood = 0.018 + 0.030 * h2( vec2( floor( az * 90.0 ), 3.0 ) ) * step( 0.35, g2( vec2( az * 7.0, 1.0 ) ) );
							c = mix( c, vec3( 0.70, 0.74, 0.76 ), step( el, wood ) );
							{
								/* the field he came from: rows of it, running to the horizon, and two of the masts */ float near1 = 1.0 / max( -el, 0.004 );
								float row = g2( vec2( az * near1 * 0.7, near1 * 0.9 ) ) * 0.6 + g2( vec2( az * near1 * 3.0, near1 * 2.2 ) ) * 0.4;
								vec3 crop = mix( vec3( 0.62, 0.57, 0.42 ), vec3( 0.84, 0.79, 0.62 ), smoothstep( 0.30, 0.62, row ) );
								crop = mix( vec3( 0.83, 0.82, 0.76 ), crop, smoothstep( 0.0, 0.10, -el ) );
								c = mix( c, crop, smoothstep( 0.002, -0.002, el ) );
								float px1 = max( fwidth( az ), 0.0005 );
								for ( int i = 0; i < 3; i++ ) {
									float m0 = -0.34 + 0.33 * float( i ) + 0.05 * float( i * i );
									float hi = 0.30 - 0.05 * float( i );
									float w1 = mix( 0.026, 0.006, clamp( el / hi, 0.0, 1.0 ) );
									float x1 = az - m0;
									float leg = smoothstep( 0.0016 + px1, 0.0016, abs( abs( x1 ) - w1 ) );
									float zig = smoothstep( 0.0012 + px1, 0.0012, abs( abs( fract( el * 26.0 ) - 0.5 ) * 4.0 - 1.0 - x1 / w1 ) * w1 * 0.4 ) * step( abs( x1 ), w1 );
									float arm = step( abs( x1 ), 0.055 ) * ( smoothstep( 0.004, 0.002, abs( el - hi * 0.94 ) ) + smoothstep( 0.004, 0.002, abs( el - hi * 0.76 ) ) );
									c = mix( c, vec3( 0.42, 0.46, 0.49 ), clamp( leg + zig * 0.8 + arm, 0.0, 1.0 ) * step( 0.0, el ) * step( el, hi ) * ( 0.85 - 0.16 * float( i ) ) );
								}
							}
							a = uB;
						}
						gl_FragColor = vec4( min( c, 1.0 ), a );
					}
				`,
			}),
		);
		this.day.frustumCulled = false;
		this.day.rotation.y = -Math.PI / 2;
		this.day.renderOrder = 3;
		this.day.name = "daylight";
		this.day.visible = false;
		this.river.mesh.name = "channel";
		this.root.add(this.day, this.viaduct.mesh, this.river.mesh);
	}
	/**
	 * The parts that may be seen to fall, lifted out of the props they belong to.
	 */
	spares(model: (name: string) => THREE.BufferGeometry | null) {
		for (const [name, parts] of Object.entries(LOOSE)) {
			const g = model(name);
			if (!g) {
				continue;
			}
			for (const it of parts
				.filter(
					(p) =>
						(p.what === "book" || p.what === "scroll") &&
						p.hold === "rests" &&
						p.at[1] > 26 &&
						p.at[1] < 46,
				)
				.slice(0, 2)) {
				const only = lift(g, it.part);
				if (!only) {
					continue;
				}
				const mesh = new THREE.InstancedMesh(only, storyMaterial(), 1);
				only.setAttribute(
					"iKind",
					new THREE.InstancedBufferAttribute(
						new Float32Array([0.5, 0, 1, -9]),
						4,
					),
				);
				only.setAttribute(
					"iGone",
					new THREE.InstancedBufferAttribute(new Float32Array(1), 1),
				);
				mesh.frustumCulled = false;
				mesh.visible = false;
				mesh.receiveShadow = true;
				mesh.name = `falls: ${name} ${it.part}`;
				this.root.add(mesh);
				this.falls.push({
					mesh,
					it,
					on: false,
					t: 0,
					wait: 0,
					base: new THREE.Matrix4(),
					size: 1,
					tip: 0,
					spin: 0,
					at: new THREE.Vector3(),
					v: new THREE.Vector3(),
					free: false,
					floor: 0,
					slot: 0,
					crowd: null,
				});
			}
		}
	}
	enter(x: number, y: number, z: number) {
		this.gate = { x, y, z, open: 0 };
		this.v = 0;
		this.stopped = false;
	}
	clear() {
		this.gate = null;
		for (const f of this.falls) {
			f.on = false;
			f.mesh.visible = false;
		}
		this.viaduct.lay(NOWHERE, 0, -1, () => false);
	}
	road(t: Track, u0: number, u1: number, here: (x: number) => boolean) {
		this.viaduct.lay(t, u0, u1, here);
	}
	/**
	 * Something heavy has come down at x. What was only just standing on the
	 * shelves near there goes, each when the blow gets to it.
	 */
	shake(x: number, z: number, n: number, most = 2) {
		let left = most;
		const near = this.falls
			.filter((f) => !f.on)
			.map((f) => {
				const c = this.find(f.it.kind);
				if (!c) {
					return null;
				}
				let best = -1;
				let d = 44;
				c.slots.forEach((s, i) => {
					const q = Math.abs(s.x + f.it.at[0] - x - 5);
					if (s.shown && !c.crowd.lost(i, f.it.part) && q < d) {
						d = q;
						best = i;
					}
				});
				return best < 0 ? null : { f, c, best, d };
			})
			.filter((q) => q !== null)
			.sort((a, b) => a.d - b.d);
		const used = new Set<number>();
		for (const { f, c, best, d } of near) {
			if (!left) {
				break;
			}
			if (used.has(Math.round(d))) {
				continue;
			}
			used.add(Math.round(d));
			const m = c.crowd.take(best, f.it.part, false);
			if (!m) {
				continue;
			}
			f.base.copy(m);
			f.size = m.getMaxScaleOnAxis();
			f.crowd = c.crowd;
			f.slot = best;
			f.on = true;
			f.t = 0;
			f.wait = Math.hypot(d, z - c.slots[best].z) / 60 + (most - left) * 0.35;
			f.tip = 0.02;
			f.spin = 0.22;
			f.free = false;
			f.at.set(0, 0, 0);
			f.v.set(
				0,
				0,
				Math.sqrt(2 * 0.3 * 9.81 * f.it.size[2] * f.size * 0.5) *
					(1.02 + 0.1 * n),
			);
			f.floor = c.slots[best].y;
			left--;
		}
		for (const name of ["shelf", "failed shelf", "roll case"]) {
			const c = this.find(name);
			if (!c) {
				continue;
			}
			for (const s of c.slots) {
				if (!s.shown || Math.abs(s.x - x) > 46) {
					continue;
				}
				const w = Math.hypot(s.x - x, s.z - z) / 60;
				for (let k = 0; k < 5; k++) {
					this.puff(
						s.x - 6 + Math.random() * 12,
						s.y + 34.5 + Math.floor(Math.random() * 2) * 8.4,
						s.z + 2.3,
						(Math.random() - 0.5) * 0.5,
						-1.2 - Math.random(),
						0.5 + Math.random() * 0.5,
						0.2 + Math.random() * 0.3 * n,
						1.5 + Math.random(),
						0.55,
						w + Math.random() * 0.4,
						-2.2,
					);
				}
			}
		}
	}
	private m = new THREE.Matrix4();
	private n = new THREE.Matrix4();
	update(
		dt: number,
		me: THREE.Vector3 | { x: number; z: number },
		dir: number,
		cut?: {
			x: number;
			z: number;
			yaw: number;
			half: number;
			y: number;
			ice?: number;
		},
		piers: { x: number; z: number; r: number; y: number }[] = [],
		wet = false,
	) {
		this.viaduct.update(dt, cut);
		for (let i = 0; i < PIERS; i++) {
			const r = piers[i];
			if (r) {
				this.piers.put(i, r.x, r.y - 27.04, r.z, [r.r, 1, r.r], i * 1.7, 0.5);
			} else {
				this.piers.hide(i);
			}
		}
		this.river.channel(wet ? cut : undefined);
		this.river.uniforms.uIce.value +=
			((cut?.ice ?? 0) - this.river.uniforms.uIce.value) *
			(1 - Math.exp(-dt * 5));
		this.river.uniforms.uTime.value += dt;
		const g = this.gate;
		const show = !!g;
		for (const c of [this.far, this.near, this.wall]) {
			if (!show) {
				c.hide(0);
			}
		}
		this.day.visible = false;
		AIR.blade[3] = 0;
		if (g) {
			const d = (g.x - me.x) * dir;
			if (d < -190) {
				this.gate = null;
				return;
			}
			/*
			 * six thousand tonnes a side. They are pushed by how near he is, start
			 * late, and are brought up by the stops
			 */
			const want = clamp((40 - d) / 27) ** 1.7;
			const push = clamp((want - g.open) * 2.4, -0.02, 0.5);
			this.v += (push - this.v) * (1 - Math.exp(-dt * 1.5));
			if (d < 13) {
				this.v = Math.max(this.v, 0.24);
			}
			g.open += this.v * dt;
			if (g.open >= 1) {
				if (!this.stopped) {
					this.stopped = true;
					this.thud(g.x, g.z - 13, 0.8);
					this.shake(g.x + 14, g.z, 0.8, 1);
					for (let k = 0; k < 16; k++) {
						this.puff(
							g.x - 4 - Math.random() * 3,
							g.y + 0.5,
							g.z - 14 - Math.random() * 40,
							-2 - Math.random() * 3,
							0.5 + Math.random() * 2,
							(Math.random() - 0.5) * 3,
							0.5 + Math.random() * 0.8,
							1.4 + Math.random(),
							0.6,
							Math.random() * 0.2,
							0.8,
						);
					}
				}
				g.open = 1;
				this.v = 0;
			}
			const a = g.z - 13.5 * g.open - 0.02;
			const b = g.z + 47 * g.open + 0.02;
			const judder = this.v > 0.01 ? Math.sin(g.open * 190) * 0.018 : 0;
			const yaw = (-Math.PI / 2) * dir;
			this.far.put(0, g.x, g.y + judder, a, [1, 1, 1], yaw, 0.5);
			this.near.put(0, g.x, g.y - judder, b, [1, 1, 1], yaw, 0.4);
			this.wall.put(0, g.x + 7 * dir, g.y, g.z, [1, 1, 1], yaw, 0.5);
			if (this.v > 0.02 && Math.random() < dt * 26) {
				this.puff(
					g.x - 3.5,
					g.y + 0.2,
					a - Math.random() * 30,
					-1,
					0.6,
					(Math.random() - 0.5) * 2,
					0.4 + Math.random() * 0.7,
					1.1 + Math.random(),
					0.55,
					0,
					0.6,
				);
			}
			this.dayU.uA.value = ease(8, 17, d);
			this.dayU.uB.value = ease(9, 24, -d);
			{
				const k = this.dayU.uA.value * (d > 0 ? 1 : 0);
				AIR.blade.set([
					g.x,
					(a + b) / 2,
					Math.max(0.05, (b - a) / 2),
					3.6 * k * clamp((b - a) / 3),
				]);
			}
			this.day.visible =
				b - a > 0.06 &&
				Math.max(this.dayU.uA.value * (d > 0 ? 1 : 0), this.dayU.uB.value) >
					0.01;
			this.day.position.set(g.x + 2.6 * dir, g.y - 32, a);
			this.day.scale.set(b - a, 32 + TALL, 1);
		}
		for (const f of this.falls) {
			if (f.on) {
				this.fall(f, dt);
			}
		}
	}
	/**
	 * A slab is shoved along its board until its middle is past the edge, goes
	 * over about that edge, lets go of it, and then there is nothing under it.
	 * Its own size decides how slowly: nothing here is timed. Steps of 1/240 s.
	 */
	private fall(f: Falling, dt: number) {
		f.wait -= dt;
		if (f.wait > 0) {
			return;
		}
		if (!f.mesh.visible) {
			f.mesh.visible = true;
			f.crowd?.take(f.slot, f.it.part);
		}
		const h = f.it.size[1] * f.size;
		const d = f.it.size[2] * f.size;
		const G = 9.81;
		const [x, y, z] = f.it.at;
		const E = d / 2 + 0.06;
		const inertia = (h * h) / 3 + (d * d) / 12;
		for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 240) {
			const s = Math.min(left, 1 / 240);
			if (!f.free && f.at.z < E) {
				f.v.z = Math.max(0.12, f.v.z - 0.3 * G * s);
				f.at.z += f.v.z * s;
			} else if (!f.free) {
				f.spin += ((G * (h / 2) * Math.sin(f.tip)) / inertia) * s;
				f.tip += f.spin * s;
				f.at.y = (h / 2) * (Math.cos(f.tip) - 1);
				f.at.z = E + (h / 2) * Math.sin(f.tip);
				if (f.tip > 1.0) {
					f.free = true;
					f.v.set(
						0.2,
						-f.spin * (h / 2) * Math.sin(f.tip),
						f.spin * (h / 2) * Math.cos(f.tip),
					);
				}
			} else {
				f.v.y -= G * s;
				f.v.multiplyScalar(1 - 0.03 * s);
				f.at.addScaledVector(f.v, s);
				f.tip += f.spin * s;
			}
		}
		this.m.makeTranslation(
			x + f.at.x / f.size,
			y + f.at.y / f.size,
			z + f.at.z / f.size,
		);
		this.m.multiply(this.n.makeRotationX(f.tip));
		this.m.multiply(this.n.makeTranslation(-x, -y, -z));
		this.m.premultiply(f.base);
		f.mesh.setMatrixAt(0, this.m);
		f.mesh.instanceMatrix.needsUpdate = true;
		if (y * f.size + f.at.y < 2) {
			const e = f.base.elements;
			const cx = e[0] * x + e[8] * z + e[12];
			const cz = e[2] * x + e[10] * z + e[14] + f.at.z;
			f.on = false;
			f.mesh.visible = false;
			this.thud(cx, cz, 0.45);
			for (let k = 0; k < 18; k++) {
				const a = (k / 18) * Math.PI * 2;
				this.puff(
					cx + Math.cos(a) * 3,
					f.floor + 1,
					cz + Math.sin(a) * 3,
					Math.cos(a) * 9,
					5 + Math.random() * 7,
					Math.sin(a) * 7,
					2 + Math.random() * 2,
					2 + Math.random() * 1.4,
					0.6,
					0,
					1.4,
				);
			}
		}
	}
	/** Draw everything once, before play. */
	showAll(on: boolean) {
		for (const c of [this.far, this.near, this.wall, this.piers]) {
			c.show(on);
		}
		this.day.visible = on;
		for (const f of this.falls) {
			f.mesh.visible = on;
		}
		this.viaduct.mesh.visible = this.river.mesh.visible = on;
	}
}
const NOWHERE = {
	start: 0,
	land: (_: number, o: THREE.Vector3) => o,
	heading: () => 0,
} as unknown as Track;
/** One loose part as a mesh of its own. */
function lift(
	g: THREE.BufferGeometry,
	part: number,
): THREE.BufferGeometry | null {
	const fx = g.getAttribute("fx");
	const idx = g.index as THREE.BufferAttribute;
	const to = new Map<number, number>();
	const out: number[] = [];
	for (let i = 0; i < idx.count; i++) {
		const v = idx.getX(i);
		if (fx.getW(v) !== part) {
			continue;
		}
		let k = to.get(v);
		if (k === undefined) {
			k = to.size;
			to.set(v, k);
		}
		out.push(k);
	}
	if (!out.length) {
		return null;
	}
	const o = new THREE.BufferGeometry();
	for (const n of ["position", "normal", "tint", "fx", "pivot"]) {
		const a = g.getAttribute(n) as THREE.BufferAttribute;
		const C = a.array.constructor as new (n: number) => Float32Array;
		const b = new C(to.size * a.itemSize);
		for (const [v, k] of to) {
			for (let j = 0; j < a.itemSize; j++) {
				b[k * a.itemSize + j] = a.array[v * a.itemSize + j];
			}
		}
		if (n === "fx") {
			for (let k = 0; k < to.size; k++) {
				b[k * 4 + 3] = 0;
			}
		}
		o.setAttribute(n, new THREE.BufferAttribute(b, a.itemSize, a.normalized));
	}
	o.setIndex(out);
	return o;
}
