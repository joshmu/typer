/** The alphabet: which letters there are, how wide they are, and a distance-field atlas to draw them from. */
import * as THREE from "three";
import { OUTLINES } from "../../../come-true/road/glyph-outlines";

type Point = [number, number];

/** World size of one font unit. A tall letter is about 0.76 high and a small one 0.56. */
export const UNIT = 0.00075;

/** Every character the road can show, in the order of the atlas. */
export const CHARS = "abcdefghijklmnopqrstuvwxyz'-,.!?";

/** Index of a character's cell in the atlas, -1 for a space or a character that is not in it. */
export const glyphOf = (ch: string) => CHARS.indexOf(ch);

/** Width of the block under a letter: its ink, a margin, and never too thin to look like something you can stand on. */
export const blockWidth = (ch: string) => {
	const outline = OUTLINES[ch];
	if (!outline) {
		return 0.4;
	}
	return Math.max(0.4, (outline.right - outline.left) * UNIT + 0.2);
};

const CURVE_STEPS = 6;

/** The contours of a letter as short straight runs. */
function contours(path: string): Point[][] {
	const tokens = path.split(" ");
	const found: Point[][] = [];
	let at: Point = [0, 0];
	let i = 0;
	const point = (): Point => [Number(tokens[i++]), Number(tokens[i++])];
	while (i < tokens.length) {
		const command = tokens[i++];
		if (command === "m") {
			at = point();
			found.push([at]);
		} else if (command === "l") {
			at = point();
			found[found.length - 1].push(at);
		} else if (command === "q") {
			const end = point();
			const control = point();
			found[found.length - 1].push(...curve(at, control, end));
			at = end;
		}
	}
	return found.map(withoutRepeatedEnd);
}

/** Points along a quadratic curve, leaving out the first. */
function curve(from: Point, control: Point, to: Point): Point[] {
	const points: Point[] = [];
	for (let step = 1; step <= CURVE_STEPS; step++) {
		const u = step / CURVE_STEPS;
		const v = 1 - u;
		points.push([
			v * v * from[0] + 2 * v * u * control[0] + u * u * to[0],
			v * v * from[1] + 2 * v * u * control[1] + u * u * to[1],
		]);
	}
	return points;
}

/** Outlines end on the point they began at, which would give an edge of no length. */
function withoutRepeatedEnd(contour: Point[]): Point[] {
	const first = contour[0];
	const last = contour[contour.length - 1];
	return Math.hypot(first[0] - last[0], first[1] - last[1]) < 1
		? contour.slice(0, -1)
		: contour;
}

/** 8 by 4 cells of `cell` pixels. Each shows `span` font units square, starting `low` from the baseline, with the ink centred across.
 * A pixel is half grey on the edge of the ink, and white or black `reach` units inside or outside it. */
export const ATLAS = {
	cols: 8,
	rows: 4,
	cell: 96,
	span: 1640,
	low: -430,
	reach: 130,
} as const;

let atlas: THREE.DataTexture | null = null;

/** The atlas, made on first use in about 40 ms and shared after that. */
export function glyphAtlas(): THREE.DataTexture {
	atlas ??= atlasTexture(atlasPixels());
	return atlas;
}

/** Free the graphics card's copy. The pixels are kept, so the next renderer to use the atlas uploads it again. */
export function disposeGlyphAtlas() {
	atlas?.dispose();
}

export function atlasPixels(): Uint8Array<ArrayBuffer> {
	const width = ATLAS.cols * ATLAS.cell;
	const pixels = new Uint8Array(width * ATLAS.rows * ATLAS.cell);
	[...CHARS].forEach((ch, index) => {
		const column = index % ATLAS.cols;
		const row = Math.floor(index / ATLAS.cols);
		drawCell(pixels, (row * width + column) * ATLAS.cell, width, ch);
	});
	return pixels;
}

/** Write one letter's distances into its cell. `start` is the cell's first pixel. */
function drawCell(
	pixels: Uint8Array,
	start: number,
	width: number,
	ch: string,
) {
	const { cell, span, low, reach } = ATLAS;
	const { left, right, path } = OUTLINES[ch];
	const middle = (left + right) / 2;
	const edges = edgesOf(path);
	const pixel = span / cell;
	for (let j = 0; j < cell; j++) {
		for (let i = 0; i < cell; i++) {
			const x = middle + (i + 0.5) * pixel - span / 2;
			const y = low + (j + 0.5) * pixel;
			const grey = 0.5 + signedDistance(edges, x, y) / (2 * reach);
			pixels[start + j * width + i] = Math.round(
				Math.max(0, Math.min(1, grey)) * 255,
			);
		}
	}
}

/** Every edge of a letter as four numbers in a row: start x, start y, and the way to its end. */
function edgesOf(path: string): number[] {
	const edges: number[] = [];
	for (const contour of contours(path)) {
		contour.forEach((from, i) => {
			const to = contour[(i + 1) % contour.length];
			edges.push(from[0], from[1], to[0] - from[0], to[1] - from[1]);
		});
	}
	return edges;
}

/** Distance from a point to the nearest edge, positive inside the ink. */
function signedDistance(edges: number[], x: number, y: number): number {
	let nearest = 1e12;
	let inside = false;
	for (let e = 0; e < edges.length; e += 4) {
		const ax = edges[e];
		const ay = edges[e + 1];
		const dx = edges[e + 2];
		const dy = edges[e + 3];
		const along = Math.max(
			0,
			Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)),
		);
		const offX = x - ax - along * dx;
		const offY = y - ay - along * dy;
		nearest = Math.min(nearest, offX * offX + offY * offY);
		if (ay > y !== ay + dy > y && x < ax + ((y - ay) / dy) * dx) {
			inside = !inside;
		}
	}
	return Math.sqrt(nearest) * (inside ? 1 : -1);
}

function atlasTexture(pixels: Uint8Array<ArrayBuffer>): THREE.DataTexture {
	const texture = new THREE.DataTexture(
		pixels,
		ATLAS.cols * ATLAS.cell,
		ATLAS.rows * ATLAS.cell,
		THREE.RedFormat,
		THREE.UnsignedByteType,
	);
	texture.magFilter = THREE.LinearFilter;
	texture.minFilter = THREE.LinearMipmapLinearFilter;
	texture.generateMipmaps = true;
	texture.anisotropy = 8;
	texture.unpackAlignment = 1;
	texture.needsUpdate = true;
	return texture;
}
