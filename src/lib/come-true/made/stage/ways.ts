// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Ways of going: what the road, the land, the camera and his body do on a path
 * that is not the plain one. The sentence stays the sentence on all of them,
 * with its lanes and its choices; what changes is what it hangs in. Which way
 * it is, along what, and how well it goes is the core's (`going` in
 * `../paths.ts`); how it is laid is here, in numbers, and `stage.ts` lays it.
 */
import * as THREE from "three";
import { MAT } from "../places/surface";
import { Model, single, type V3 } from "../road/kit";
import type { MoveId } from "../rules/paths";

export interface Rule {
	/** What his body does. */
	mode: string;
	/** Metres up for every metre along. */
	rise: number;
	/** Once, at the start, and taken back at the end. */
	step?: number;
	/** The land stays below: at the height it had, or so far under the road. */
	land?: "stays" | number;
	/** Each word is level, a step above or below the one before. */
	level?: boolean;
	/** Air after a word, in place of the space. */
	air?: number;
	/** How deep a word hangs, for its length. */
	hang?: number;
	/** Slow waves in the road. */
	wave?: number;
	/** How far the posts go down. */
	post?: number;
	/** How high over the road he is, and how much more when it goes well. */
	up?: number;
	more?: number;
	/** How the camera stands to it, added to what every shot asks for. */
	look: { elev?: number; yaw?: number; fov?: number; roll?: number };
	/**
	 * Where the camera stands while there is only the way itself to be seen:
	 * turned from straight across (- from behind him), how far down it looks, the
	 * lens, the lean, how near it may come, and where he is in the picture. `k`
	 * is how well it goes, `in_` how far into it he is, 0 to 1.
	 */
	cam?: (
		k: number,
		in_: number,
		/** How near a wall is. */ wall?: number,
	) => Eye;
	/**
	 * What the camera hangs its liveliness on: 0 to 1 of `power` widens the lens
	 * this much.
	 */
	rush?: number;
}
export interface Eye {
	yaw: number;
	elev: number;
	fov: number;
	roll: number;
	near: number;
	lead: number;
	low: number;
	px?: number;
}
const eye = (
	yaw: number,
	elev: number,
	fov: number,
	roll: number,
	near: number,
	lead: number,
	low: number,
	px?: number,
): Eye => ({ yaw, elev, fov, roll, near, lead, low, ...(px ? { px } : {}) });
export const RULES: Partial<Record<MoveId, Rule>> = {
	leap: {
		mode: "leap",
		rise: 0,
		land: 9,
		air: 1.7,
		post: 1.5,
		look: { elev: -0.02, fov: 6 },
		cam: () => eye(-0.2, 0.1, 36, -0.02, 12, -0.45, -0.1),
	},
	climb: {
		mode: "climb",
		rise: 0.34,
		land: "stays",
		level: true,
		post: 0.8,
		look: { elev: -0.17, yaw: 0.05, fov: 8, roll: 0.1 },
		cam: (_, i) => eye(0.42 * i, 0.08 - 0.5 * i, 44, 0.03, 9, -0.35, -0.35),
	},
	slide: {
		mode: "slide",
		rise: -0.27,
		post: 0.9,
		look: { elev: 0.05, yaw: -0.14, fov: 6, roll: -0.05 },
		rush: 9,
		cam: (k) =>
			eye(
				0.2 + 0.12 * k,
				0.17 - 0.05 * k,
				36 + 9 * k,
				0.03 + 0.045 * k,
				11 - 2 * k,
				-0.45,
				-0.05,
			),
	},
	dive: {
		mode: "dive",
		rise: -0.62,
		land: 15,
		level: true,
		air: 0.35,
		post: 0.5,
		up: 1.05,
		look: { elev: 0.12, yaw: 0.06, fov: 12, roll: -0.14 },
		rush: 10,
		cam: (k, i) => eye(0.05, 0.2 + 0.62 * i, 43 + 7 * k, -0.06, 11, -0.3, 0.45),
	},
	swim: {
		mode: "swim",
		rise: 0,
		step: -7,
		land: 4,
		air: 0.45,
		post: 1.2,
		up: 1.15,
		look: { elev: 0.03, fov: 8 },
		cam: (_, i) => eye(-0.24, 0.08 - 0.36 * i, 42, 0, 10, -0.42, -0.1),
	},
	swing: {
		mode: "swing",
		rise: 0,
		land: 10,
		air: 1.5,
		hang: 0.24,
		post: 0.45,
		up: 0.55,
		look: { elev: -0.01, fov: 9 },
		cam: () => eye(-0.1, 0.02, 38, 0, 14, -0.38, -0.15),
	},
	glide: {
		mode: "glide",
		rise: 0.02,
		land: 15,
		air: 2.6,
		wave: 0.8,
		post: 0.4,
		up: 0.95,
		more: 1.3,
		look: { elev: 0.06, yaw: -0.1, fov: 11 },
		rush: 4,
		cam: (_, i) =>
			eye(0, 0.05 + 0.31 * i, 38 + 7 * i, 0, 13 + 2 * i, -0.42 + 0.1 * i, 0),
	},
	ride: {
		mode: "ride",
		rise: 0,
		look: { elev: 0.02, fov: 6 },
		rush: 8,
		cam: (k) => eye(-0.16, 0.05, 38 + 5 * k, 0, 13, -0.35, 0.05),
	},
	turn: {
		mode: "run",
		rise: 0,
		look: { elev: 0.1, fov: 6 },
		cam: (k) => eye(-0.06, 0.17 - 0.07 * k, 38, 0, 12, -0.35, -0.1),
	},
	break: {
		mode: "run",
		rise: 0,
		look: {},
		rush: 6,
		cam: (_, __, k = 0) =>
			eye(-0.16 - 0.3 * k, 0.11 - 0.05 * k, 34 + 4 * k, 0, 10, -0.4, -0.2),
	},
};
/**
 * One path, from where it leaves the road to where it comes back to it. In
 * metres along the road.
 */
export interface Trip {
	move: MoveId;
	rule: Rule;
	by: string;
	line: number;
	s0: number;
	/** Not known while it is still being laid. */
	s1: number;
	x0: number;
	x1: number;
	y0: number;
	words: number;
	dir: 1 | -1;
	dip: { a: number; b: number; stays?: number; deep?: number } | null;
	/** Its words, where each hangs. */
	marks: { s0: number; s1: number; y: number }[];
}

const limb = (
	m: Model,
	a: V3,
	b: V3,
	r0: number,
	r1: number,
	c: number,
	seg = 7,
	more: object = {},
) => {
	const p = new THREE.Vector3(...a);
	const q = new THREE.Vector3(...b);
	const g = new THREE.CylinderGeometry(r1, r0, p.distanceTo(q), seg);
	g.deleteAttribute("uv");
	g.applyQuaternion(
		new THREE.Quaternion().setFromUnitVectors(
			new THREE.Vector3(0, 1, 0),
			q.clone().sub(p).normalize(),
		),
	);
	g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
	m.raw(g, c, { open: true, ...more });
	return m;
};
/**
 * x along the road, y up, +z to the reader. Nothing here may stand between him
 * and the words, so all of it is behind the road, over it or under it.
 */
const PROPS: Record<string, (m: Model) => void> = {
	/**
	 * Twelve metres of a wall that goes up out of the picture and down out of it:
	 * old courses of stone or poured concrete, ledges, holes where beams were,
	 * bars that have been climbed before.
	 */
	wall: (m) => {
		/*
		 * a printer's page, stood on end: every stone of it a letter cast in lead,
		 * as large as a door, the right way round for the paper and so the wrong
		 * way for him
		 */
		const S: Record<string, [number, number, number, number][]> = {
			H: [
				[-0.36, 0, 0.26, 1],
				[0.36, 0, 0.26, 1],
				[0, 0, 0.5, 0.2],
			],
			E: [
				[0.34, 0, 0.26, 1],
				[-0.1, 0.41, 0.66, 0.18],
				[-0.06, 0, 0.56, 0.16],
				[-0.1, -0.41, 0.66, 0.18],
			],
			T: [
				[0, 0, 0.28, 1],
				[0, 0.4, 1, 0.2],
			],
			L: [
				[0.34, 0, 0.26, 1],
				[-0.1, -0.4, 0.66, 0.2],
			],
			F: [
				[0.34, 0, 0.26, 1],
				[-0.1, 0.41, 0.66, 0.18],
				[-0.04, 0.02, 0.52, 0.16],
			],
			I: [[0, 0, 0.3, 1]],
			D: [
				[0.36, 0, 0.26, 1],
				[-0.36, 0, 0.26, 0.7],
				[0.02, 0.41, 0.6, 0.18],
				[0.02, -0.41, 0.6, 0.18],
			],
			P: [
				[0.36, 0, 0.26, 1],
				[-0.34, 0.24, 0.26, 0.4],
				[0, 0.41, 0.6, 0.18],
				[0, 0.0, 0.6, 0.16],
			],
		};
		const row = "THELIPDFEHTPLIDEFTHLEPIDTEHF";
		m.of(MAT.iron);
		for (let i = 0; i < 4; i++) {
			for (let k = 0; k < 9; k++) {
				const n = i * 9 + k * 5;
				const out = 0.42 * (((i * 7 + k * 5) % 4) / 3);
				const x = -4.5 + i * 3;
				const y = -15.4 + k * 3.9;
				const z = -4.5 + out;
				m.box(2.94, 3.8, 1.5, 0x1b2026, { at: [x, y, z], open: true }, 0.09);
				const over = (i * 3 + k * 7) % 5 === 0 ? -1 : 1;
				for (const [a, b, w, h] of S[row[n % row.length]]) {
					m.box(
						w * 2.3,
						h * 3.0,
						0.42,
						0x59646e,
						{ at: [x + a * 2.3, y + b * 3.0 * over, z + 0.9], open: true },
						0.08,
					);
				}
			}
		}
		for (const y of [-5.9, 7.9]) {
			m.box(
				12.4,
				0.34,
				1.0,
				0x8a6a34,
				{ at: [0, y - 0.05, -3.4], open: true },
				0.05,
			);
		}
		for (let i = 0; i < 22; i++) {
			const y = -15 + i * 1.5;
			limb(m, [2.35, y, -2.95], [3.65, y, -2.95], 0.055, 0.055, 0xa08244, 5);
		}
		limb(m, [2.35, -18, -2.98], [2.35, 19, -2.98], 0.06, 0.06, 0x6b5630, 5);
		limb(m, [3.65, -18, -2.98], [3.65, 19, -2.98], 0.06, 0.06, 0x6b5630, 5);
	},
	/** A post for a word that stands alone over a drop. */
	pile: (m) => {
		m.of(MAT.concrete).box(
			1.7,
			0.6,
			1.5,
			0x7a8387,
			{ at: [0, -1.75, -0.75], open: true },
			0.07,
		);
		m.box(0.95, 13, 0.95, 0x656f74, { at: [0, -8.4, -0.75], open: true }, 0.06);
		m.of(MAT.iron);
		for (let i = 0; i < 4; i++) {
			limb(
				m,
				[-0.5 + i * 0.33, -2.0, -0.2],
				[-0.5 + i * 0.33, -2.9 - (i % 2) * 0.5, -0.1],
				0.03,
				0.03,
				0x5a4030,
				4,
			);
		}
	},
	/** What he falls past: a rib of the shaft, open to the reader. */
	rib: (m) => {
		m.of(MAT.concrete)
			.box(1.0, 0.8, 7.5, 0x6b757a, { at: [0, 6.6, -3.4], open: true }, 0.08)
			.box(1.0, 14, 0.9, 0x59636a, { at: [0, 0.2, -6.9], open: true }, 0.08)
			.box(1.0, 0.8, 7.5, 0x59636a, { at: [0, -6.4, -3.4], open: true }, 0.08);
		m.of(MAT.iron);
		limb(m, [-1.7, 9, -6.2], [1.7, 7.6, -6.2], 0.13, 0.13, 0x39444b);
		limb(m, [-1.7, 8.2, -6.0], [1.7, 6.8, -6.0], 0.07, 0.07, 0x2b3136);
	},
	/** The beam the ropes hang from, over one word. */
	beam: (m) => {
		m.of(MAT.iron);
		const c = 0x39444b;
		for (const [y, z] of [
			[0, -0.5],
			[0, 0.5],
			[1.1, 0],
		] as const) {
			m.box(6, 0.18, 0.18, c, { at: [0, y, z], open: true }, 0.03);
		}
		for (let i = 0; i < 4; i++) {
			for (const z of [-0.5, 0.5]) {
				limb(
					m,
					[-3 + i * 1.5, 0, z],
					[-2.25 + i * 1.5, 1.1, 0],
					0.045,
					0.045,
					c,
					5,
				);
				limb(
					m,
					[-2.25 + i * 1.5, 1.1, 0],
					[-1.5 + i * 1.5, 0, z],
					0.045,
					0.045,
					c,
					5,
				);
			}
		}
	},
	leg: (m) => {
		m.of(MAT.iron);
		for (const x of [-0.7, 0.7]) {
			for (const z of [-4.6, -6.4]) {
				limb(m, [x, 0.6, z], [x * 1.5, -30, z], 0.2, 0.24, 0x2f393f, 6);
			}
		}
		for (let i = 0; i < 9; i++) {
			for (const z of [-4.6, -6.4]) {
				limb(
					m,
					[-0.75, -i * 3.2, z],
					[0.8, -3.2 - i * 3.2, z],
					0.06,
					0.06,
					0x2f393f,
					5,
				);
			}
		}
		m.box(0.7, 0.5, 7.4, 0x39444b, { at: [0, 0.5, -3.0], open: true }, 0.05);
	},
	rope: (m) => {
		m.of(MAT.cloth);
		limb(m, [0, 0, 0], [0, -1, 0], 0.05, 0.05, 0x1d2226, 6);
	},
	/**
	 * What the wind left up here: one torn page, as big as a sail, that carries
	 * him.
	 */
	page: (m) => {
		const N = 10;
		m.of(MAT.cloth).raw(
			(() => {
				const g = new THREE.PlaneGeometry(4.6, 2.5, N, 4).rotateX(-Math.PI / 2);
				g.deleteAttribute("uv");
				const p = g.getAttribute("position");
				for (let i = 0; i < p.count; i++) {
					const x = p.getX(i) / 2.3;
					const z = p.getZ(i);
					p.setY(
						i,
						0.62 * (1 - x * x) +
							0.1 * Math.sin(x * 9 + z * 3) -
							0.14 * z * z * 0.3,
					);
				}
				g.computeVertexNormals();
				return g;
			})(),
			0xf1ead6,
			{ open: true, move: { kind: "sway", amount: 0.05, pivot: [0, 0, 0] } },
		);
		m.of(MAT.iron);
		for (const x of [-1.9, 1.9]) {
			limb(
				m,
				[x, 0.18, 0],
				[Math.sign(x) * 0.24, -1.15, 0.05],
				0.014,
				0.014,
				0x1d2226,
				4,
			);
		}
	},
	/** Seen from below: the top of the water. */
	surface: (m) => {
		const g = new THREE.PlaneGeometry(60, 46, 30, 22).rotateX(Math.PI / 2);
		g.deleteAttribute("uv");
		const p = g.getAttribute("position");
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i);
			const z = p.getZ(i);
			p.setY(
				i,
				0.22 * Math.sin(x * 0.7 + z * 0.4) +
					0.16 * Math.sin(z * 1.1 - x * 0.35),
			);
		}
		g.computeVertexNormals();
		m.of(MAT.sea).raw(g, 0x9fd8cc, {
			open: true,
			glow: 0.55,
			move: { kind: "sway", amount: 0.02, pivot: [0, 0, 0] },
		});
	},
	/** One wall, right across the road. */
	barrier: (m) => {
		m.of(MAT.concrete);
		for (let k = 0; k < 7; k++) {
			for (let i = 0; i < 6; i++) {
				m.box(
					0.78,
					0.86,
					1.12,
					[0xb9b2a2, 0xa39c8e, 0xc7c1b2][(i * 5 + k * 3) % 3],
					{
						at: [
							((i + k) % 3) * 0.05,
							0.42 + k * 0.88,
							-7.0 + i * 1.15 + (k % 2) * 0.4,
						],
						open: true,
					},
					0.07,
				);
			}
		}
	},
};
const shapes = new Map<string, THREE.BufferGeometry>();
const spare = new Map<string, THREE.InstancedMesh[]>();
export function prop(id: string): THREE.InstancedMesh {
	const m = spare.get(id)?.pop();
	if (m) {
		return m;
	}
	let g = shapes.get(id);
	if (!g) {
		shapes.set(id, (g = new Model(null).add(PROPS[id]).build()));
	}
	const n = single(g);
	n.name = `way ${id}`;
	n.castShadow = id !== "surface" && id !== "rope";
	n.receiveShadow = true;
	n.userData.id = id;
	return n;
}
export function putAway(o: THREE.InstancedMesh) {
	o.removeFromParent();
	o.position.set(0, 0, 0);
	o.rotation.set(0, 0, 0);
	o.scale.set(1, 1, 1);
	const id = o.userData.id as string;
	const l = spare.get(id) ?? [];
	l.push(o);
	spare.set(id, l);
}
/** One of each, for the card to have before they are wanted. */
export const waysReady = (): THREE.Object3D[] =>
	Object.keys(PROPS).map((k) => {
		const m = prop(k);
		spare.set(k, [...(spare.get(k) ?? []), m]);
		return m;
	});
/** Under water there is another air. */
export const WET = {
	mist: 0x1c5a5c,
	top: 0xb4ded2,
	near: 12,
	far: 70,
	sun: 0xd8f4e6,
	sunPower: 2.3,
	above: 0xa8d8d0,
	below: 0x12363a,
	fill: 1.5,
	disc: 0.4,
	roof: 0,
};

/** Down the shaft the light comes from under him. */
export const SHAFT = {
	mist: 0x8a4a5e,
	top: 0x1c1226,
	near: 14,
	far: 75,
	sun: 0xffd0a0,
	sunPower: 2.4,
	above: 0x7a5a78,
	below: 0xb06a4a,
	fill: 1.9,
	disc: 0,
	roof: 0,
};
