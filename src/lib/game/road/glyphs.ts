/** The letters as a picture that the graphics card can draw them from at any
 * size: how far each pixel is from the edge of the ink. */
import * as THREE from "three";
import { OUTLINES as GAME } from "./faces/game";
import { CHARS, contours, type Outlines, type Point } from "./letters";

// what made/ asks this file for
export { blockWidth, UNIT } from "./letters";
export { CHARS };

/** "clear" is wide and open, and keeps i, l, r, n and m well apart. */
export type Face = "game" | "clear";
const FACES: Partial<Record<Face, Outlines>> = { game: GAME };

export const hasFace = (face: Face) => face in FACES;

/** "clear" is asked for by few, so it only comes when it is. */
export async function fetchFace(face: Face) {
	if (face === "clear") FACES.clear = (await import("./faces/clear")).OUTLINES;
}

/** Index of a character's cell in the atlas, -1 for a space or a character that
 * is not in it. */
export const glyphOf = (ch: string) => CHARS.indexOf(ch);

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

const atlases: Partial<Record<Face, THREE.DataTexture>> = {};

/** The atlas of a face, made on first use in about 40 ms and shared after
 * that. */
export function glyphAtlas(face: Face = "game"): THREE.DataTexture {
	atlases[face] ??= atlasTexture(atlasPixels(face));
	return atlases[face];
}

export function atlasPixels(face: Face): Uint8Array<ArrayBuffer> {
	const outlines = FACES[face];
	if (!outlines) throw new Error(`the ${face} face has not been fetched`);
	const width = ATLAS.cols * ATLAS.cell;
	const pixels = new Uint8Array(width * ATLAS.rows * ATLAS.cell);
	[...CHARS].forEach((ch, index) => {
		const column = index % ATLAS.cols;
		const row = Math.floor(index / ATLAS.cols);
		drawCell(pixels, (row * width + column) * ATLAS.cell, width, outlines, ch);
	});
	return pixels;
}

/** Write one letter's distances into its cell. `start` is the cell's first pixel. */
function drawCell(
	pixels: Uint8Array,
	start: number,
	width: number,
	outlines: Outlines,
	ch: string,
) {
	const { cell, span, low, reach } = ATLAS;
	const { left, right } = outlines[ch];
	const middle = (left + right) / 2;
	const edges = edgesOf(contours(ch, 6, outlines));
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
function edgesOf(contours: Point[][]): number[] {
	const edges: number[] = [];
	for (const contour of contours) {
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
