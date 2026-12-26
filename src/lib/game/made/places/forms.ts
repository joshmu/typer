// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Shapes made of numbers, for things too large or too curved for the kit's
 * blocks: a sheet over a grid, a skin over rounded solids, a strut, a chain.
 * All of them end up in a `Model`.
 */
import * as THREE from "three";
import type { Model, Part, V3 } from "../road/kit";

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ss = (a: number, b: number, v: number) => {
	const k = clamp((v - a) / (b - a));
	return k * k * (3 - 2 * k);
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const mix = (a: number, b: number, k: number) => {
	k = clamp(k);
	const f = (s: number) =>
		Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
	return (f(16) << 16) | (f(8) << 8) | f(0);
};
export const dice = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const h3 = (x: number, y: number, z: number) => {
	let n =
		Math.imul(x, 374761393) ^
		Math.imul(y, 668265263) ^
		Math.imul(z, 2147483647);
	n = Math.imul(n ^ (n >>> 13), 1274126177);
	return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise, 0 to 1. */
export const noise = (x: number, y: number, z = 0) => {
	const X = Math.floor(x);
	const Y = Math.floor(y);
	const Z = Math.floor(z);
	const f = (t: number) => t * t * (3 - 2 * t);
	const a = f(x - X);
	const b = f(y - Y);
	const c = f(z - Z);
	const l = lerp;
	return l(
		l(
			l(h3(X, Y, Z), h3(X + 1, Y, Z), a),
			l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), a),
			b,
		),
		l(
			l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), a),
			l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), a),
			b,
		),
		c,
	);
};

/** A sheet: `f` says where each point of the grid lies. */
export function sheet(
	nu: number,
	nv: number,
	f: (u: number, v: number) => V3,
	flip = false,
): THREE.BufferGeometry {
	const pos: number[] = [];
	const idx: number[] = [];
	for (let j = 0; j <= nv; j++) {
		for (let i = 0; i <= nu; i++) {
			pos.push(...f(i / nu, j / nv));
		}
	}
	const w = nu + 1;
	for (let j = 0; j < nv; j++) {
		for (let i = 0; i < nu; i++) {
			const a = j * w + i;
			const q = [a, a + 1, a + w, a + 1, a + w + 1, a + w];
			if (flip) {
				q.reverse();
			}
			idx.push(...q);
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	g.setIndex(idx);
	g.computeVertexNormals();
	return g;
}
/** Hard edges: every face its own corners. */
export function cut(g: THREE.BufferGeometry): THREE.BufferGeometry {
	g.deleteAttribute("uv");
	const n = g.index ? g.toNonIndexed() : g.clone();
	n.computeVertexNormals();
	const c = n.getAttribute("position").count;
	n.setIndex(Array.from({ length: c }, (_, i) => i));
	return n;
}
const UP = new THREE.Vector3(0, 1, 0);
/** A post from one point to another. */
export function strut(
	m: Model,
	a: V3,
	b: V3,
	ra: number,
	rb: number,
	colour: number,
	part: Part = {},
	seg = 5,
	hard = true,
) {
	const A = new THREE.Vector3(...a);
	const d = new THREE.Vector3(...b).sub(A);
	const l = d.length();
	let g: THREE.BufferGeometry = new THREE.CylinderGeometry(rb, ra, l, seg, 1);
	g.deleteAttribute("uv");
	if (hard) {
		g = cut(g);
	}
	g.translate(0, l / 2, 0);
	g.applyQuaternion(
		new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()),
	);
	g.translate(...a);
	m.raw(g, colour, part);
	return m;
}
/** A chain that hangs between two points: links as thick as a man. */
export function chain(
	m: Model,
	a: V3,
	b: V3,
	sag: number,
	link: number,
	thick: number,
	colour: number,
	part: Part = {},
) {
	const at = (t: number): V3 => [
		lerp(a[0], b[0], t),
		lerp(a[1], b[1], t) - sag * 4 * t * (1 - t),
		lerp(a[2], b[2], t),
	];
	const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + sag * 0.8;
	const n = Math.max(2, Math.round(L / (link * 0.72)));
	for (let i = 0; i < n; i++) {
		const p = at((i + 0.5) / n);
		const q = at((i + 0.6) / n);
		const g = new THREE.TorusGeometry(link * 0.36, thick, 4, 8);
		g.deleteAttribute("uv");
		g.scale(0.72, 1.35, 1);
		g.rotateY(i % 2 ? Math.PI / 2 : 0);
		const d = new THREE.Vector3(
			q[0] - p[0],
			q[1] - p[1],
			q[2] - p[2],
		).normalize();
		g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d));
		g.translate(...p);
		m.raw(g, colour, part);
	}
}
// ---------------------------------------------------------------- skins
type F = (x: number, y: number, z: number) => number;
export const egg =
	(c: V3, r: V3): F =>
	(x, y, z) => {
		const X = (x - c[0]) / r[0];
		const Y = (y - c[1]) / r[1];
		const Z = (z - c[2]) / r[2];
		const l = Math.hypot(X, Y, Z);
		const g = Math.hypot(X / r[0], Y / r[1], Z / r[2]);
		return g < 1e-6 ? -Math.min(...r) : (l * (l - 1)) / g;
	};
export const rod = (a: V3, b: V3, ra: number, rb = ra): F => {
	const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-6;
	return (x, y, z) => {
		const p = [x - a[0], y - a[1], z - a[2]];
		const t = clamp((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / l2);
		return (
			Math.hypot(p[0] - d[0] * t, p[1] - d[1] * t, p[2] - d[2] * t) -
			lerp(ra, rb, t)
		);
	};
};
/**
 * Solids that melt into each other: [solid, how softly it joins, taken away?].
 */
export const melt =
	(list: [F, number, boolean?][]): F =>
	(x, y, z) => {
		let d = 1e3;
		for (const [f, k, off] of list) {
			const e = f(x, y, z);
			if (off) {
				const h = clamp(0.5 - (0.5 * (d + e)) / k);
				d = d + (-e - d) * h + k * h * (1 - h);
			} else {
				const h = clamp(0.5 + (0.5 * (d - e)) / k);
				d = d + (e - d) * h - k * h * (1 - h);
			}
		}
		return d;
	};
/** Pull a skin over a solid. `cell` is the size of a face. */
export function skin(
	f: F,
	lo: V3,
	hi: V3,
	cell: number,
	hard = false,
): THREE.BufferGeometry {
	const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1);
	const [nx, ny, nz] = n;
	const g = new Float32Array(nx * ny * nz);
	const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
	/* look coarsely first: where the surface is far away only the side matters */
	const B = 5;
	const safe = B * cell * 1.9;
	for (let K = 0; K < nz; K += B) {
		for (let J = 0; J < ny; J += B) {
			for (let I = 0; I < nx; I += B) {
				const h = (B - 1) * 0.5;
				const m = f(
					lo[0] + (I + h) * cell,
					lo[1] + (J + h) * cell,
					lo[2] + (K + h) * cell,
				);
				const far = cell < 0.4 && Math.abs(m) > safe;
				for (let k = K; k < Math.min(nz, K + B); k++) {
					for (let j = J; j < Math.min(ny, J + B); j++) {
						for (let i = I; i < Math.min(nx, I + B); i++) {
							g[at(i, j, k)] = far
								? m
								: f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
						}
					}
				}
			}
		}
	}
	const vert = new Int32Array(nx * ny * nz).fill(-1);
	const pos: number[] = [];
	const nor: number[] = [];
	const idx: number[] = [];
	const e = cell * 0.5;
	for (let k = 0; k + 1 < nz; k++) {
		for (let j = 0; j + 1 < ny; j++) {
			for (let i = 0; i + 1 < nx; i++) {
				let mask = 0;
				for (let c = 0; c < 8; c++) {
					if (g[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))] < 0) {
						mask |= 1 << c;
					}
				}
				if (!mask || mask === 255) {
					continue;
				}
				let sx = 0;
				let sy = 0;
				let sz = 0;
				let m = 0;
				for (let c = 0; c < 8; c++) {
					for (const a of [1, 2, 4]) {
						if (c & a) {
							continue;
						}
						const o = c | a;
						if (((mask >> c) & 1) === ((mask >> o) & 1)) {
							continue;
						}
						const d0 = g[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
						const d1 = g[at(i + (o & 1), j + ((o >> 1) & 1), k + (o >> 2))];
						const t = d0 / (d0 - d1);
						sx += (c & 1) + (a === 1 ? t : 0);
						sy += ((c >> 1) & 1) + (a === 2 ? t : 0);
						sz += (c >> 2) + (a === 4 ? t : 0);
						m++;
					}
				}
				const x = lo[0] + (i + sx / m) * cell;
				const y = lo[1] + (j + sy / m) * cell;
				const z = lo[2] + (k + sz / m) * cell;
				const a = f(x + e, y, z) - f(x - e, y, z);
				const b = f(x, y + e, z) - f(x, y - e, z);
				const c = f(x, y, z + e) - f(x, y, z - e);
				const l = Math.hypot(a, b, c) || 1;
				vert[at(i, j, k)] = pos.length / 3;
				pos.push(x, y, z);
				nor.push(a / l, b / l, c / l);
			}
		}
	}
	const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
		if (a < 0 || b < 0 || c < 0 || d < 0) {
			return;
		}
		if (flip) {
			idx.push(a, c, b, a, d, c);
		} else {
			idx.push(a, b, c, a, c, d);
		}
	};
	for (let k = 1; k + 1 < nz; k++) {
		for (let j = 1; j + 1 < ny; j++) {
			for (let i = 1; i + 1 < nx; i++) {
				const s = g[at(i, j, k)] < 0;
				const v = (a: number, b: number, c: number) => vert[at(a, b, c)];
				if (s !== g[at(i + 1, j, k)] < 0) {
					quad(
						v(i, j - 1, k - 1),
						v(i, j, k - 1),
						v(i, j, k),
						v(i, j - 1, k),
						!s,
					);
				}
				if (s !== g[at(i, j + 1, k)] < 0) {
					quad(
						v(i - 1, j, k - 1),
						v(i - 1, j, k),
						v(i, j, k),
						v(i, j, k - 1),
						!s,
					);
				}
				if (s !== g[at(i, j, k + 1)] < 0) {
					quad(
						v(i - 1, j - 1, k),
						v(i, j - 1, k),
						v(i, j, k),
						v(i - 1, j, k),
						!s,
					);
				}
			}
		}
	}
	const o = new THREE.BufferGeometry();
	o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	o.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
	o.setIndex(idx);
	return hard ? cut(o) : o;
}
