// Written by scripts/game/port. The next run writes over any change made here.
/**
 * A body again, in few flat faces: what it was built from, as it stands,
 * without its hair and its small things, folded down to as many faces as are
 * asked for, always giving up the edge that matters least. Paper is folded from
 * it and iron is cut from it, so both keep the shape of whoever they are: a
 * wing stays a wing and a horn a horn.
 */
import * as THREE from "three";
import { K } from "./sculpt";
import type { Posed } from "./statekit";

export interface Few {
	p: THREE.Vector3[];
	t: [number, number, number][];
}
/** Points all over its faces, no hair. */
export function dots(src: Posed, gap: number) {
	const P = src.pos;
	const ix = src.few;
	const out: number[] = [];
	for (let t = 0; t < ix.length; t += 3) {
		const a = ix[t];
		const b = ix[t + 1];
		const c = ix[t + 2];
		if (
			src.kind[a] % 10 === K.hair ||
			src.kind[b] % 10 === K.hair ||
			src.kind[c] % 10 === K.hair
		) {
			continue;
		}
		const ax = P[a * 3];
		const ay = P[a * 3 + 1];
		const az = P[a * 3 + 2];
		const bx = P[b * 3] - ax;
		const by = P[b * 3 + 1] - ay;
		const bz = P[b * 3 + 2] - az;
		const cx = P[c * 3] - ax;
		const cy = P[c * 3 + 1] - ay;
		const cz = P[c * 3 + 2] - az;
		const dx = bx - cx;
		const dy = by - cy;
		const dz = bz - cz;
		const l = Math.sqrt(
			Math.max(
				bx * bx + by * by + bz * bz,
				cx * cx + cy * cy + cz * cz,
				dx * dx + dy * dy + dz * dz,
			),
		);
		const n = Math.min(60, Math.ceil(l / gap));
		if (n <= 1) {
			out.push(ax + (bx + cx) / 3, ay + (by + cy) / 3, az + (bz + cz) / 3);
			continue;
		}
		for (let i = 0; i <= n; i++) {
			for (let j = 0; i + j <= n; j++) {
				const u = i / n;
				const v = j / n;
				out.push(
					ax + bx * u + cx * v,
					ay + by * u + cy * v,
					az + bz * u + cz * v,
				);
			}
		}
	}
	return out;
}
/**
 * Its faces as they stand, points in one place made one, and whatever is
 * smaller than `least` in every direction left out.
 */
export function gathered(
	src: Posed,
	least: number,
	bare: readonly string[] = [],
): { P: Float64Array; T: Int32Array } {
	const ix = src.few;
	const S = src.pos;
	const q = 4000 / Math.max(src.H, 0.1);
	const at = new Map<number, number>();
	const id = new Int32Array(src.n).fill(-1);
	const P: number[] = [];
	const T: number[] = [];
	const of = (v: number) => {
		let i = id[v];
		if (i >= 0) {
			return i;
		}
		const x = S[v * 3];
		const y = S[v * 3 + 1];
		const z = S[v * 3 + 2];
		const k =
			((Math.round(x * q) + 32768) * 65536 + Math.round(y * q) + 32768) *
				65536 +
			Math.round(z * q) +
			32768;
		const o = at.get(k);
		if (o === undefined) {
			i = P.length / 3;
			P.push(x, y, z);
			at.set(k, i);
		} else {
			i = o;
		}
		id[v] = i;
		return i;
	};
	const not = new Set(bare.map((n) => src.bone(n)));
	for (let t = 0; t < ix.length; t += 3) {
		if (
			src.kind[ix[t]] % 10 === K.hair ||
			(not.size && not.has(src.main(ix[t])))
		) {
			continue;
		}
		const a = of(ix[t]);
		const b = of(ix[t + 1]);
		const c = of(ix[t + 2]);
		if (a !== b && b !== c && a !== c) {
			T.push(a, b, c);
		}
	}
	const n = P.length / 3;
	const boss = Int32Array.from({ length: n }, (_, i) => i);
	const find = (a: number) => {
		while (boss[a] !== a) {
			a = boss[a] = boss[boss[a]];
		}
		return a;
	};
	for (let t = 0; t < T.length; t += 3) {
		const a = find(T[t]);
		boss[find(T[t + 1])] = a;
		boss[find(T[t + 2])] = a;
	}
	const box = new Float64Array(n * 6);
	for (let i = 0; i < n; i++) {
		for (let k = 0; k < 3; k++) {
			box[i * 6 + k] = 1e9;
			box[i * 6 + k + 3] = -1e9;
		}
	}
	for (let i = 0; i < n; i++) {
		const b = find(i);
		for (let k = 0; k < 3; k++) {
			const v = P[i * 3 + k];
			if (v < box[b * 6 + k]) {
				box[b * 6 + k] = v;
			}
			if (v > box[b * 6 + k + 3]) {
				box[b * 6 + k + 3] = v;
			}
		}
	}
	const big = (a: number) => {
		const b = find(a) * 6;
		const d = [
			box[b + 3] - box[b],
			box[b + 4] - box[b + 1],
			box[b + 5] - box[b + 2],
		].sort((x, y) => y - x);
		return d[0] > least * 1.6 && d[1] > least * 0.55;
	};
	const out: number[] = [];
	for (let t = 0; t < T.length; t += 3) {
		if (big(T[t])) {
			out.push(T[t], T[t + 1], T[t + 2]);
		}
	}
	return { P: Float64Array.from(P), T: Int32Array.from(out) };
}
/**
 * Fold it down to about `want` faces. Every piece of it gets its share, by the
 * root of how large it is: else a head would go before a back has lost a
 * crease.
 */
export function fewer(
	m: { P: Float64Array; T: Int32Array },
	want: number,
): Few {
	const P = m.P.slice();
	const T = m.T.slice();
	const n = P.length / 3;
	const nt = T.length / 3;
	let live = nt;
	const Q = new Float64Array(n * 10);
	const N = new Float64Array(nt * 3);
	const next = new Int32Array(nt * 3).fill(-1);
	const head = new Int32Array(n).fill(-1);
	const tail = new Int32Array(n).fill(-1);
	const gone = new Uint8Array(n);
	const age = new Int32Array(n);
	let nx = 0;
	let ny = 0;
	let nz = 0;
	let bx = 0;
	let by = 0;
	let bz = 0;
	const normal = (a: number, b: number, c: number) => {
		a *= 3;
		b *= 3;
		c *= 3;
		const ux = P[b] - P[a];
		const uy = P[b + 1] - P[a + 1];
		const uz = P[b + 2] - P[a + 2];
		const vx = P[c] - P[a];
		const vy = P[c + 1] - P[a + 1];
		const vz = P[c + 2] - P[a + 2];
		nx = uy * vz - uz * vy;
		ny = uz * vx - ux * vz;
		nz = ux * vy - uy * vx;
		const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
		if (l > 1e-12) {
			nx /= l;
			ny /= l;
			nz /= l;
		}
		return l;
	};
	const plane = (
		v: number,
		x: number,
		y: number,
		z: number,
		d: number,
		w: number,
	) => {
		const o = v * 10;
		Q[o] += x * x * w;
		Q[o + 1] += x * y * w;
		Q[o + 2] += x * z * w;
		Q[o + 3] += x * d * w;
		Q[o + 4] += y * y * w;
		Q[o + 5] += y * z * w;
		Q[o + 6] += y * d * w;
		Q[o + 7] += z * z * w;
		Q[o + 8] += z * d * w;
		Q[o + 9] += d * d * w;
	};
	const edges = new Map<number, number>();
	for (let t = 0; t < nt; t++) {
		const a = T[t * 3];
		const b = T[t * 3 + 1];
		const c = T[t * 3 + 2];
		const area = normal(a, b, c);
		N[t * 3] = nx;
		N[t * 3 + 1] = ny;
		N[t * 3 + 2] = nz;
		const d = -(nx * P[a * 3] + ny * P[a * 3 + 1] + nz * P[a * 3 + 2]);
		for (let k = 0; k < 3; k++) {
			const v = T[t * 3 + k];
			const e = t * 3 + k;
			plane(v, nx, ny, nz, d, area);
			if (head[v] < 0) {
				head[v] = e;
			} else {
				next[tail[v]] = e;
			}
			tail[v] = e;
			const r = T[t * 3 + ((k + 1) % 3)];
			const id = v < r ? v * n + r : r * n + v;
			edges.set(id, (edges.get(id) ?? 0) + 1);
		}
	}
	for (let t = 0; t < nt; t++) {
		for (let k = 0; k < 3; k++) {
			const p = T[t * 3 + k];
			const r = T[t * 3 + ((k + 1) % 3)];
			if (edges.get(p < r ? p * n + r : r * n + p) !== 1) {
				continue;
			}
			const ex = P[r * 3] - P[p * 3];
			const ey = P[r * 3 + 1] - P[p * 3 + 1];
			const ez = P[r * 3 + 2] - P[p * 3 + 2];
			let x = ey * N[t * 3 + 2] - ez * N[t * 3 + 1];
			let y = ez * N[t * 3] - ex * N[t * 3 + 2];
			let z = ex * N[t * 3 + 1] - ey * N[t * 3];
			const l = Math.sqrt(x * x + y * y + z * z) || 1;
			x /= l;
			y /= l;
			z /= l;
			const d = -(x * P[p * 3] + y * P[p * 3 + 1] + z * P[p * 3 + 2]);
			plane(p, x, y, z, d, l * l * 2);
			plane(r, x, y, z, d, l * l * 2);
		}
	}
	const q = new Float64Array(10);
	const err = (x: number, y: number, z: number) =>
		q[0] * x * x +
		2 * q[1] * x * y +
		2 * q[2] * x * z +
		2 * q[3] * x +
		q[4] * y * y +
		2 * q[5] * y * z +
		2 * q[6] * y +
		q[7] * z * z +
		2 * q[8] * z +
		q[9];
	const cost = (a: number, b: number) => {
		for (let i = 0; i < 10; i++) {
			q[i] = Q[a * 10 + i] + Q[b * 10 + i];
		}
		const A = a * 3;
		const B = b * 3;
		const det =
			q[0] * (q[4] * q[7] - q[5] * q[5]) -
			q[1] * (q[1] * q[7] - q[5] * q[2]) +
			q[2] * (q[1] * q[5] - q[4] * q[2]);
		const tr = q[0] + q[4] + q[7];
		const dx = P[A] - P[B];
		const dy = P[A + 1] - P[B + 1];
		const dz = P[A + 2] - P[B + 2];
		const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
		const mx = (P[A] + P[B]) / 2;
		const my = (P[A + 1] + P[B + 1]) / 2;
		const mz = (P[A + 2] + P[B + 2]) / 2;
		if (Math.abs(det) > 1e-5 * tr * tr * tr) {
			const ux = -q[3];
			const uy = -q[6];
			const uz = -q[8];
			const x =
				(ux * (q[4] * q[7] - q[5] * q[5]) -
					q[1] * (uy * q[7] - q[5] * uz) +
					q[2] * (uy * q[5] - q[4] * uz)) /
				det;
			const y =
				(q[0] * (uy * q[7] - q[5] * uz) -
					ux * (q[1] * q[7] - q[5] * q[2]) +
					q[2] * (q[1] * uz - uy * q[2])) /
				det;
			const z =
				(q[0] * (q[4] * uz - uy * q[5]) -
					q[1] * (q[1] * uz - uy * q[2]) +
					ux * (q[1] * q[5] - q[4] * q[2])) /
				det;
			if ((x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2 < len * len * 2.5) {
				bx = x;
				by = y;
				bz = z;
				return Math.max(0, err(x, y, z)) + len * len * 1e-7;
			}
		}
		let e = err(mx, my, mz);
		bx = mx;
		by = my;
		bz = mz;
		for (const o of [A, B]) {
			const k = err(P[o], P[o + 1], P[o + 2]);
			if (k < e) {
				e = k;
				bx = P[o];
				by = P[o + 1];
				bz = P[o + 2];
			}
		}
		return Math.max(0, e) + len * len * 1e-7;
	};
	// a heap of edges, cheapest on top; an old one is thrown away when it comes
	// up
	let cap = 1 << 15;
	let h = 0;
	let key = new Float64Array(cap);
	let hu = new Int32Array(cap);
	let hv = new Int32Array(cap);
	let hs = new Int32Array(cap);
	const add = (a: number, b: number) => {
		const k = cost(a, b);
		if (h === cap) {
			cap *= 2;
			const g = <A extends Float64Array | Int32Array>(x: A, y: A) => {
				y.set(x as never);
				return y;
			};
			key = g(key, new Float64Array(cap));
			hu = g(hu, new Int32Array(cap));
			hv = g(hv, new Int32Array(cap));
			hs = g(hs, new Int32Array(cap));
		}
		let i = h++;
		while (i) {
			const p = (i - 1) >> 1;
			if (key[p] <= k) {
				break;
			}
			key[i] = key[p];
			hu[i] = hu[p];
			hv[i] = hv[p];
			hs[i] = hs[p];
			i = p;
		}
		key[i] = k;
		hu[i] = a;
		hv[i] = b;
		hs[i] = age[a] + age[b];
	};
	const pop = () => {
		h--;
		const k = key[h];
		const u = hu[h];
		const v = hv[h];
		const st = hs[h];
		let i = 0;
		for (;;) {
			let c = i * 2 + 1;
			if (c >= h) {
				break;
			}
			if (c + 1 < h && key[c + 1] < key[c]) {
				c++;
			}
			if (key[c] >= k) {
				break;
			}
			key[i] = key[c];
			hu[i] = hu[c];
			hv[i] = hv[c];
			hs[i] = hs[c];
			i = c;
		}
		key[i] = k;
		hu[i] = u;
		hv[i] = v;
		hs[i] = st;
	};
	for (const id of edges.keys()) {
		add(Math.floor(id / n), id % n);
	}
	const flips = (v: number, w: number) => {
		for (let e = head[v]; e >= 0; e = next[e]) {
			const t = (e / 3) | 0;
			if (T[t * 3] < 0) {
				continue;
			}
			const i = e % 3;
			const a = T[t * 3 + ((i + 1) % 3)];
			const b = T[t * 3 + ((i + 2) % 3)];
			if (a === w || b === w) {
				continue;
			}
			const ux = P[a * 3] - bx;
			const uy = P[a * 3 + 1] - by;
			const uz = P[a * 3 + 2] - bz;
			const vx = P[b * 3] - bx;
			const vy = P[b * 3 + 1] - by;
			const vz = P[b * 3 + 2] - bz;
			const x = uy * vz - uz * vy;
			const y = uz * vx - ux * vz;
			const z = ux * vy - uy * vx;
			const l = Math.sqrt(x * x + y * y + z * z);
			const lu = ux * ux + uy * uy + uz * uz;
			const lv = vx * vx + vy * vy + vz * vz;
			if (
				l * l < 0.01 * lu * lv ||
				x * N[t * 3] + y * N[t * 3 + 1] + z * N[t * 3 + 2] < 0.15 * l
			) {
				return true;
			}
		}
		return false;
	};
	const boss = Int32Array.from({ length: n }, (_, i) => i);
	const find = (a: number) => {
		while (boss[a] !== a) {
			a = boss[a] = boss[boss[a]];
		}
		return a;
	};
	const has = new Int32Array(n);
	const area = new Float64Array(n);
	for (let t = 0; t < nt; t++) {
		const a = find(T[t * 3]);
		boss[find(T[t * 3 + 1])] = a;
		boss[find(T[t * 3 + 2])] = a;
	}
	for (let t = 0; t < nt; t++) {
		const b = find(T[t * 3]);
		has[b]++;
		area[b] += normal(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]);
	}
	let all = 0;
	for (let i = 0; i < n; i++) {
		if (has[i]) {
			all += Math.sqrt(area[i]);
		}
	}
	const least = new Int32Array(n);
	for (let i = 0; i < n; i++) {
		if (has[i]) {
			least[i] = Math.max(6, Math.round((want * Math.sqrt(area[i])) / all));
		}
	}
	const seen = new Int32Array(n).fill(-1);
	let look = 0;
	while (live > want && h) {
		const a = hu[0];
		const b = hv[0];
		const st = hs[0];
		pop();
		if (gone[a] || gone[b] || age[a] + age[b] !== st) {
			continue;
		}
		const piece = find(a);
		if (has[piece] <= least[piece]) {
			continue;
		}
		cost(a, b);
		const X = bx;
		const Y = by;
		const Z = bz;
		if (flips(a, b) || flips(b, a)) {
			continue;
		}
		P[a * 3] = X;
		P[a * 3 + 1] = Y;
		P[a * 3 + 2] = Z;
		for (let i = 0; i < 10; i++) {
			Q[a * 10 + i] += Q[b * 10 + i];
		}
		gone[b] = 1;
		for (let e = head[b]; e >= 0; e = next[e]) {
			const t = (e / 3) | 0;
			if (T[t * 3] < 0) {
				continue;
			}
			if (T[t * 3] === a || T[t * 3 + 1] === a || T[t * 3 + 2] === a) {
				T[t * 3] = T[t * 3 + 1] = T[t * 3 + 2] = -1;
				live--;
				has[piece]--;
			} else {
				T[e] = a;
			}
		}
		if (head[b] >= 0) {
			if (head[a] < 0) {
				head[a] = head[b];
			} else {
				next[tail[a]] = head[b];
			}
			tail[a] = tail[b];
		}
		age[a]++;
		look++;
		let p = -1;
		for (let e = head[a]; e >= 0; ) {
			const t = (e / 3) | 0;
			if (T[t * 3] < 0) {
				const x = next[e];
				if (p < 0) {
					head[a] = x;
				} else {
					next[p] = x;
				}
				e = x;
				continue;
			}
			normal(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]);
			N[t * 3] = nx;
			N[t * 3 + 1] = ny;
			N[t * 3 + 2] = nz;
			for (let k = 0; k < 3; k++) {
				const c = T[t * 3 + k];
				if (c !== a && seen[c] !== look) {
					seen[c] = look;
					add(a, c);
				}
			}
			p = e;
			e = next[e];
		}
		tail[a] = p;
		if (p < 0) {
			gone[a] = 1;
		}
	}
	const to = new Int32Array(n).fill(-1);
	const out: Few = { p: [], t: [] };
	for (let t = 0; t < nt; t++) {
		if (T[t * 3] < 0) {
			continue;
		}
		const c = [0, 1, 2].map((k) => {
			const v = T[t * 3 + k];
			if (to[v] < 0) {
				to[v] = out.p.length;
				out.p.push(new THREE.Vector3(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]));
			}
			return to[v];
		});
		out.t.push(c as [number, number, number]);
	}
	return out;
}
