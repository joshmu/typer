/** Props put together from a few blocks, tubes and balls, then turned into one mesh with colours and soft shading painted into the vertices.
 * The shading is worked out from the same shapes as distance fields, so creases and undersides darken without any extra work. */
import * as THREE from "three";
import { bevelBox, card, lump } from "./shapes";

export type V3 = [number, number, number];

/** How a part moves, worked out on the graphics card: sway in the wind, spin about its pivot in the plane of the picture, flap like a wing,
 * turn about y like a lighthouse beam, or curl like a page. */
export type Move = {
	kind: "sway" | "spin" | "flap" | "beam" | "curl";
	amount: number;
	/** The foot of the part when left out. */
	pivot?: V3;
};
/** The numbers the shader in `prop-material.ts` knows them by. */
const MOVES = { sway: 1, spin: 2, flap: 3, beam: 4, curl: 5 } as const;

export interface Part {
	at?: V3;
	rot?: V3;
	scale?: V3;
	move?: Move;
	/** Light it gives off by itself, on top of what falls on it. */
	glow?: number;
	/** Second colour towards the top. */
	top?: number;
	/** Leave it out of the baked shading, for thin things. */
	open?: boolean;
	/** Light it like the ground it grows from, not like a card. */
	grass?: boolean;
}

type Distance = (point: THREE.Vector3) => number;

/** A shape as the shading sees it: a distance field in its own space. */
interface Solid {
	toLocal: THREE.Matrix4;
	distance: Distance;
	scale: number;
}

interface Piece {
	geometry: THREE.BufferGeometry;
	colour: number;
	part: Part;
}

/** Grass is lit from above and a little from the front, whichever way the blade happens to turn. */
const GRASS_NORMAL: V3 = [-0.25, 0.86, 0.44];

const probe = new THREE.Vector3();
const localProbe = new THREE.Vector3();
const bottomColour = new THREE.Color();
const topColour = new THREE.Color();

export class Model {
	private pieces: Piece[] = [];
	private solids: Solid[] = [];

	/** `floor` is where the ground is for the baked shading, null for things in the air. */
	constructor(private floor: number | null = 0) {}

	box(
		width: number,
		height: number,
		depth: number,
		colour: number,
		part: Part = {},
		bevel = 0.08,
	) {
		const geometry = bevelBox(width, height, depth, bevel);
		return this.put(geometry, colour, part, (p) => {
			const x = Math.abs(p.x) - width / 2;
			const y = Math.abs(p.y) - height / 2;
			const z = Math.abs(p.z) - depth / 2;
			return (
				Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) +
				Math.min(Math.max(x, y, z), 0)
			);
		});
	}

	/** A box with sharp edges, for the hundredth book on a shelf. 12 triangles. It casts no baked shading. */
	slab(
		width: number,
		height: number,
		depth: number,
		colour: number,
		part: Part = {},
	) {
		const geometry = new THREE.BoxGeometry(width, height, depth);
		return this.put(geometry, colour, part, null);
	}

	/** A tube standing on its base at y = 0. */
	tube(
		bottomRadius: number,
		topRadius: number,
		height: number,
		colour: number,
		part: Part = {},
		segments = 10,
	) {
		const bevel = Math.min(
			0.08,
			height * 0.2,
			Math.max(bottomRadius, topRadius) * 0.3,
		);
		const rings = [
			[Math.max(bottomRadius - bevel * 0.4, 0.001), 0],
			[bottomRadius, bevel * 0.5],
			[topRadius, height - bevel],
			[Math.max(topRadius - bevel, 0), height],
		].filter(([radius]) => radius > 0.0009);
		const profile = [[0, 0], ...rings, [0, height]].map(
			([radius, y]) => new THREE.Vector2(radius, y),
		);
		const geometry = new THREE.LatheGeometry(profile, segments);
		return this.put(geometry, colour, part, (p) => {
			const k = Math.max(0, Math.min(1, p.y / height));
			const radius = bottomRadius + (topRadius - bottomRadius) * k;
			const outside = Math.hypot(p.x, p.z) - radius;
			const beyond = Math.max(-p.y, p.y - height);
			return (
				Math.hypot(Math.max(outside, 0), Math.max(beyond, 0)) +
				Math.min(Math.max(outside, beyond), 0)
			);
		});
	}

	/** A ball, or with `rough` a lump. `detail` is how often its faces are split. */
	ball(radius: number, colour: number, part: Part = {}, detail = 1, rough = 0) {
		const geometry = lump(radius, detail, rough);
		return this.put(geometry, colour, part, (p) => p.length() - radius);
	}

	/** A flat card, seen from both sides: blades, sails, pages. It casts no baked shading. */
	card(points: V3[], colour: number, part: Part = {}) {
		const geometry = card(points, part.grass ? GRASS_NORMAL : null);
		return this.put(geometry, colour, part, null);
	}

	private put(
		geometry: THREE.BufferGeometry,
		colour: number,
		part: Part,
		distance: Distance | null,
	) {
		const scale = part.scale ?? [1, 1, 1];
		const place = new THREE.Matrix4().compose(
			new THREE.Vector3(...(part.at ?? [0, 0, 0])),
			new THREE.Quaternion().setFromEuler(
				new THREE.Euler(...(part.rot ?? [0, 0, 0])),
			),
			new THREE.Vector3(...scale),
		);
		geometry.applyMatrix4(place);
		this.pieces.push({ geometry, colour, part });
		if (distance && !part.open) {
			this.solids.push({
				toLocal: place.clone().invert(),
				distance,
				scale: Math.min(...scale),
			});
		}
		return this;
	}

	/** Light left at a point, 1 in the open: the closer the nearest surface is than open air would make it, the darker. */
	private shade(point: THREE.Vector3, normal: THREE.Vector3): number {
		let dark = 0;
		let weight = 1;
		for (const reach of [0.08, 0.22, 0.5, 1.0, 1.8]) {
			probe.copy(normal).multiplyScalar(reach).add(point);
			let nearest = this.floor === null ? 9 : probe.y - this.floor;
			for (const solid of this.solids) {
				localProbe.copy(probe).applyMatrix4(solid.toLocal);
				nearest = Math.min(nearest, solid.distance(localProbe) * solid.scale);
			}
			dark += (weight * Math.max(0, reach - nearest)) / reach;
			weight *= 0.72;
		}
		return Math.max(0.16, 1 - dark * 0.36);
	}

	/** Everything put together so far, as one geometry. Call it once. */
	build(): THREE.BufferGeometry {
		let vertices = 0;
		let corners = 0;
		for (const { geometry } of this.pieces) {
			vertices += geometry.getAttribute("position").count;
			corners += indexOf(geometry).count;
		}
		const buffers = new PropBuffers(vertices, corners);
		const bounds = new THREE.Box3();
		for (const piece of this.pieces) {
			const { geometry } = piece;
			geometry.computeBoundingBox();
			const box = geometry.boundingBox as THREE.Box3;
			bounds.union(box);
			buffers.append(piece, box, (point, normal) => this.shade(point, normal));
			geometry.dispose();
		}
		return buffers.toGeometry(bounds);
	}
}

const indexOf = (geometry: THREE.BufferGeometry) =>
	geometry.index as THREE.BufferAttribute;

/** The vertex data of a finished prop, filled piece by piece. */
class PropBuffers {
	private position: Float32Array;
	private normal: Float32Array;
	/** Colour, and how much light the baked shading leaves. */
	private tint: Uint8Array;
	/** How it moves, how much, how much it glows, unused. */
	private fx: Float32Array;
	private pivot: Float32Array;
	private index: Uint16Array;
	private vertices = 0;
	private corners = 0;

	constructor(vertices: number, corners: number) {
		this.position = new Float32Array(vertices * 3);
		this.normal = new Float32Array(vertices * 3);
		this.tint = new Uint8Array(vertices * 4);
		this.fx = new Float32Array(vertices * 4);
		this.pivot = new Float32Array(vertices * 3);
		this.index = new Uint16Array(corners);
	}

	append(
		{ geometry, colour, part }: Piece,
		box: THREE.Box3,
		shade: (point: THREE.Vector3, normal: THREE.Vector3) => number,
	) {
		const positions = geometry.getAttribute("position");
		const normals = geometry.getAttribute("normal");
		const point = new THREE.Vector3();
		const normal = new THREE.Vector3();
		// Read the colours as they are written. The shader turns them linear, so that eight bits are enough.
		const bottom = bottomColour.setHex(colour, THREE.LinearSRGBColorSpace);
		const top = topColour.setHex(
			part.top ?? colour,
			THREE.LinearSRGBColorSpace,
		);
		const height = Math.max(0.001, box.max.y - box.min.y);
		const pivot = part.move?.pivot ?? [0, box.min.y, 0];
		const fx = [
			part.move ? MOVES[part.move.kind] : 0,
			part.move?.amount ?? 0,
			part.glow ?? 0,
			0,
		];
		for (let i = 0; i < positions.count; i++) {
			point.fromBufferAttribute(positions, i);
			normal.fromBufferAttribute(normals, i);
			const light = part.glow ? 1 : shade(point, normal);
			const up = part.top === undefined ? 0 : (point.y - box.min.y) / height;
			const vertex = this.vertices + i;
			point.toArray(this.position, vertex * 3);
			normal.toArray(this.normal, vertex * 3);
			this.tint.set(
				[
					(bottom.r + (top.r - bottom.r) * up) * 255,
					(bottom.g + (top.g - bottom.g) * up) * 255,
					(bottom.b + (top.b - bottom.b) * up) * 255,
					light * 255,
				],
				vertex * 4,
			);
			this.fx.set(fx, vertex * 4);
			this.pivot.set(pivot, vertex * 3);
		}
		const index = indexOf(geometry);
		for (let i = 0; i < index.count; i++) {
			this.index[this.corners + i] = index.getX(i) + this.vertices;
		}
		this.corners += index.count;
		this.vertices += positions.count;
	}

	toGeometry(bounds: THREE.Box3) {
		const geometry = new THREE.BufferGeometry();
		const set = (name: string, attribute: THREE.BufferAttribute) =>
			geometry.setAttribute(name, attribute);
		set("position", new THREE.BufferAttribute(this.position, 3));
		set("normal", new THREE.BufferAttribute(this.normal, 3));
		set("tint", new THREE.BufferAttribute(this.tint, 4, true));
		set("fx", new THREE.BufferAttribute(this.fx, 4));
		set("pivot", new THREE.BufferAttribute(this.pivot, 3));
		geometry.setIndex(new THREE.BufferAttribute(this.index, 1));
		geometry.boundingBox = bounds;
		geometry.computeBoundingSphere();
		return geometry;
	}
}
