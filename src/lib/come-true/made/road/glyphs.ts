// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The alphabet, once: outlines, widths, a distance-field atlas, and solid
 * letters for comparison.
 * The font is Helvetiker Bold with three changes, because an i must never read
 * as an l: the l has a foot that turns right, and the dots of i and j stand
 * further off their stems.
 */
import * as THREE from "three";
import font from "../../road/font";

type Pt = [number, number];
const G = font.glyphs as Record<
	string,
	{ ha: number; x_min: number; x_max: number; o?: string }
>;
/**
 * World size of one font unit. A tall letter is about 0.76 high and a small one
 * 0.56.
 */
export const UNIT = 0.00075;
const EDITS: Record<string, { o: string; x_min: number; x_max: number }> = {
	i: {
		x_min: 14,
		x_max: 214,
		o: "m 222 884 l 6 884 l 6 1092 l 222 1092 l 222 884 m 214 0 l 14 0 l 14 700 l 214 700 l 214 0",
	},
	j: {
		x_min: -46,
		x_max: 250,
		o: "m 250 884 l 34 884 l 34 1092 l 250 1092 l 250 884 m 242 -119 q 180 -267 242 -221 q 20 -308 127 -308 l -45 -308 l -45 -140 l -24 -140 q 25 -130 8 -140 q 42 -88 42 -120 l 42 700 l 242 700 l 242 -119",
	},
	l: {
		x_min: 41,
		x_max: 430,
		o: "m 41 1040 l 240 1040 l 240 260 q 330 168 240 168 l 430 168 l 430 0 l 292 0 q 41 252 41 0 l 41 1040",
	},
};
export const CHARS = "abcdefghijklmnopqrstuvwxyz'-,.!?";
export const glyphOf = (ch: string) => CHARS.indexOf(ch);
const info = (ch: string) => ({ ...G[ch], ...EDITS[ch] });
/** Ink width in world units. */
export const inkWidth = (ch: string) => {
	const g = info(ch);
	return ch === " " || !g.o ? 0 : (g.x_max - g.x_min) * UNIT;
};
/** Between two words. */
const GAP = 0.62;
/**
 * Width of the block under a letter: its ink, a margin, and never too thin to
 * look like something you can stand on.
 */
export const blockWidth = (ch: string) =>
	ch === " " ? GAP : Math.max(0.4, inkWidth(ch) + 0.2);

/**
 * Contours as short straight runs. Typeface curves put the end point first and
 * the control point second.
 */
export function contours(ch: string, steps = 6): Pt[][] {
	const t = (info(ch).o ?? "").trim().split(/\s+/);
	const out: Pt[][] = [];
	let at: Pt = [0, 0];
	for (let i = 0; i < t.length; ) {
		const c = t[i++];
		const n = () => Number(t[i++]);
		if (c === "m") {
			at = [n(), n()];
			out.push([at]);
		} else if (c === "l") {
			at = [n(), n()];
			out[out.length - 1].push(at);
		} else if (c === "q") {
			const e: Pt = [n(), n()];
			const k: Pt = [n(), n()];
			const a = at;
			for (let s = 1; s <= steps; s++) {
				const u = s / steps;
				const v = 1 - u;
				out[out.length - 1].push([
					v * v * a[0] + 2 * v * u * k[0] + u * u * e[0],
					v * v * a[1] + 2 * v * u * k[1] + u * u * e[1],
				]);
			}
			at = e;
		}
	}
	return out
		.map((p) =>
			p.length > 1 &&
			Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1
				? p.slice(0, -1)
				: p,
		)
		.filter((p) => p.length > 2);
}

/**
 * Atlas layout: 8 by 4 cells. Each cell is `SPAN` font units square, starting
 * `LOW` below the baseline, with the ink centred across.
 */
export const ATLAS = {
	cols: 8,
	rows: 4,
	cell: 96,
	span: 1640,
	low: -430,
	reach: 130,
} as const;
let atlas: THREE.DataTexture | null = null;
/**
 * Signed distance to the ink's edge, half grey on the edge itself, made once in
 * about 40 ms.
 */
export function glyphAtlas(): THREE.DataTexture {
	if (atlas) {
		return atlas;
	}
	const { cols, rows, cell, span, low, reach } = ATLAS;
	const W = cols * cell;
	const data = new Uint8Array(W * rows * cell);
	const px = span / cell;
	[...CHARS].forEach((ch, gi) => {
		const g = info(ch);
		const mid = (g.x_min + g.x_max) / 2;
		const seg: number[] = [];
		for (const c of contours(ch)) {
			c.forEach((a, i) => {
				const b = c[(i + 1) % c.length];
				seg.push(a[0], a[1], b[0] - a[0], b[1] - a[1]);
			});
		}
		const ox = (gi % cols) * cell;
		const oy = Math.floor(gi / cols) * cell;
		for (let j = 0; j < cell; j++) {
			for (let i = 0; i < cell; i++) {
				const x = mid + (i + 0.5) * px - span / 2;
				const y = low + (j + 0.5) * px;
				let best = 1e12;
				let inside = false;
				for (let s = 0; s < seg.length; s += 4) {
					const ax = seg[s];
					const ay = seg[s + 1];
					const dx = seg[s + 2];
					const dy = seg[s + 3];
					const u = Math.max(
						0,
						Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)),
					);
					const ex = x - ax - u * dx;
					const ey = y - ay - u * dy;
					const d = ex * ex + ey * ey;
					if (d < best) {
						best = d;
					}
					if (ay > y !== ay + dy > y && x < ax + ((y - ay) / dy) * dx) {
						inside = !inside;
					}
				}
				const d = Math.sqrt(best) * (inside ? 1 : -1);
				data[(oy + j) * W + ox + i] = Math.round(
					Math.max(0, Math.min(1, 0.5 + d / (2 * reach))) * 255,
				);
			}
		}
	});
	atlas = new THREE.DataTexture(
		data,
		W,
		rows * cell,
		THREE.RedFormat,
		THREE.UnsignedByteType,
	);
	atlas.magFilter = THREE.LinearFilter;
	atlas.minFilter = THREE.LinearMipmapLinearFilter;
	atlas.generateMipmaps = true;
	atlas.anisotropy = 8;
	atlas.unpackAlignment = 1;
	atlas.needsUpdate = true;
	return atlas;
}

/**
 * The same letter as a solid, ink centred on x = 0, baseline on y = 0. Only the
 * comparison uses it.
 */
export function solidGlyph(ch: string, depth = 0.07): THREE.BufferGeometry {
	const g = info(ch);
	const mid = (g.x_min + g.x_max) / 2;
	const sp = new THREE.ShapePath();
	for (const c of contours(ch, 4)) {
		c.forEach((p, i) => {
			const x = (p[0] - mid) * UNIT;
			const y = p[1] * UNIT;
			if (i) {
				sp.lineTo(x, y);
			} else {
				sp.moveTo(x, y);
			}
		});
		sp.currentPath?.closePath();
	}
	return new THREE.ExtrudeGeometry(sp.toShapes(), {
		depth,
		bevelEnabled: true,
		bevelThickness: 0.02,
		bevelSize: 0.012,
		bevelSegments: 1,
	});
}
