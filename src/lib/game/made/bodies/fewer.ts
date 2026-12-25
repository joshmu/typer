// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The same shape with fewer triangles. Edges are taken out one by one, the
 * least missed first: how far the outline would move, and beside that how much
 * a colour, a crease or the hold of a joint would. No point is ever moved or
 * made up, so everything a point knows (stuff, flow, which bones hold it) stays
 * exactly as it was laid down. Hair, feathers and rivets, which are a handful
 * of faces each, are left alone. Runs in a worker with the rest of the shaping
 * (`scene/shapes/workshop.ts`).
 */
import * as THREE from "three";

const MISS = -1;
const BINS = 2048;
/**
 * `want` triangles, or as few as can be had without moving the outline by more
 * than about `most` metres. `dear` says how much closer a place is looked at: a
 * face is worth more than a sole.
 */
export function fewer(
	g: THREE.BufferGeometry,
	want: number,
	dear: (bone: number) => number = () => 1,
	most = 0.02,
): THREE.BufferGeometry {
	const P = g.getAttribute("position").array as Float32Array;
	const NO = g.getAttribute("normal").array as Float32Array;
	const H = g.getAttribute("hue").array as Float32Array;
	const SU = g.getAttribute("surf").array as Float32Array;
	const SI = g.getAttribute("skinIndex").array as Uint16Array;
	const SW = g.getAttribute("skinWeight").array as Float32Array;
	const n = P.length / 3;
	let I = new Uint32Array((g.index as THREE.BufferAttribute).array);
	let T = I.length / 3;
	if (T <= want) {
		return g;
	}
	// points in one place are one corner, whatever they look like from each side
	const rep = new Int32Array(n);
	const ring = new Int32Array(n);
	{
		const size = 1 << Math.ceil(Math.log2(n * 2));
		const table = new Int32Array(size).fill(MISS);
		const F = new Float32Array(3);
		const U = new Uint32Array(F.buffer);
		for (let i = 0; i < n; i++) {
			F[0] = Math.round(P[i * 3] * 2e4);
			F[1] = Math.round(P[i * 3 + 1] * 2e4);
			F[2] = Math.round(P[i * 3 + 2] * 2e4);
			let h =
				(Math.imul(U[0], 73856093) ^
					Math.imul(U[1], 19349663) ^
					Math.imul(U[2], 83492791)) >>>
				0;
			h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
			let q = h & (size - 1);
			for (;;) {
				const j = table[q];
				if (j === MISS) {
					table[q] = rep[i] = i;
					ring[i] = i;
					break;
				}
				if (
					Math.abs(P[j * 3] - P[i * 3]) < 5e-5 &&
					Math.abs(P[j * 3 + 1] - P[i * 3 + 1]) < 5e-5 &&
					Math.abs(P[j * 3 + 2] - P[i * 3 + 2]) < 5e-5
				) {
					rep[i] = j;
					ring[i] = ring[j];
					ring[j] = i;
					break;
				}
				q = (q + 1) & (size - 1);
			}
		}
	}
	const up = new Int32Array(n);
	for (let i = 0; i < n; i++) {
		up[i] = i;
	}
	const root = (x: number) => {
		while (up[x] !== x) {
			x = up[x] = up[up[x]];
		}
		return x;
	};
	for (let t = 0; t < I.length; t += 3) {
		const a = root(rep[I[t]]);
		const b = root(rep[I[t + 1]]);
		up[a] = b;
		up[root(b)] = root(rep[I[t + 2]]);
	}
	const many = new Int32Array(n);
	for (let t = 0; t < I.length; t += 3) {
		many[root(rep[I[t]])]++;
	}
	const small = new Uint8Array(n);
	for (let i = 0; i < n; i++) {
		small[i] = many[root(rep[i])] <= 16 ? 1 : 0;
	}
	const loose: number[] = [];
	{
		let m = 0;
		for (let t = 0; t < I.length; t += 3) {
			const a = I[t];
			const b = I[t + 1];
			const c = I[t + 2];
			if (small[a]) {
				loose.push(a, b, c);
				continue;
			}
			if (rep[a] === rep[b] || rep[b] === rep[c] || rep[a] === rep[c]) {
				continue;
			}
			I[m] = a;
			I[m + 1] = b;
			I[m + 2] = c;
			m += 3;
		}
		I = I.slice(0, m);
		T = m / 3;
	}
	const goal = Math.max(200, want - loose.length / 3);
	// what each corner would miss
	const Q = new Float64Array(n * 10);
	const W = new Float64Array(n);
	const plane = (
		v: number,
		x: number,
		y: number,
		z: number,
		d: number,
		w: number,
	) => {
		const o = v * 10;
		Q[o] += w * x * x;
		Q[o + 1] += w * x * y;
		Q[o + 2] += w * x * z;
		Q[o + 3] += w * x * d;
		Q[o + 4] += w * y * y;
		Q[o + 5] += w * y * z;
		Q[o + 6] += w * y * d;
		Q[o + 7] += w * z * z;
		Q[o + 8] += w * z * d;
		Q[o + 9] += w * d * d;
	};
	const miss = (q: number, at: number) => {
		const o = q * 10;
		const x = P[at * 3];
		const y = P[at * 3 + 1];
		const z = P[at * 3 + 2];
		return Math.max(
			0,
			Q[o] * x * x +
				2 * Q[o + 1] * x * y +
				2 * Q[o + 2] * x * z +
				2 * Q[o + 3] * x +
				Q[o + 4] * y * y +
				2 * Q[o + 5] * y * z +
				2 * Q[o + 6] * y +
				Q[o + 7] * z * z +
				2 * Q[o + 8] * z +
				Q[o + 9],
		);
	};
	const start = new Int32Array(n + 1);
	let list = new Int32Array(I.length);
	const around = () => {
		start.fill(0);
		for (let i = 0; i < T * 3; i++) {
			start[rep[I[i]] + 1]++;
		}
		for (let i = 0; i < n; i++) {
			start[i + 1] += start[i];
		}
		const at = start.slice(0, n);
		if (list.length < T * 3) {
			list = new Int32Array(T * 3);
		}
		for (let i = 0; i < T * 3; i++) {
			list[at[rep[I[i]]]++] = (i / 3) | 0;
		}
	};
	around();
	/** How many faces share this edge. */
	const share = (a: number, b: number) => {
		let c = 0;
		for (let k = start[a]; k < start[a + 1]; k++) {
			const t = list[k] * 3;
			if (rep[I[t]] === b || rep[I[t + 1]] === b || rep[I[t + 2]] === b) {
				c++;
			}
		}
		return c;
	};
	const rim = new Uint8Array(n);
	for (let t = 0; t < T; t++) {
		const v = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]].map((x) => rep[x]);
		const [a, b, c] = v.map((x) => x * 3);
		let x =
			(P[b + 1] - P[a + 1]) * (P[c + 2] - P[a + 2]) -
			(P[b + 2] - P[a + 2]) * (P[c + 1] - P[a + 1]);
		let y =
			(P[b + 2] - P[a + 2]) * (P[c] - P[a]) -
			(P[b] - P[a]) * (P[c + 2] - P[a + 2]);
		let z =
			(P[b] - P[a]) * (P[c + 1] - P[a + 1]) -
			(P[b + 1] - P[a + 1]) * (P[c] - P[a]);
		const l = Math.sqrt(x * x + y * y + z * z);
		if (l < 1e-14) {
			continue;
		}
		x /= l;
		y /= l;
		z /= l;
		const d = -(x * P[a] + y * P[a + 1] + z * P[a + 2]);
		for (const q of v) {
			plane(q, x, y, z, d, l);
			W[q] += l;
		}
		for (let k = 0; k < 3; k++) {
			const p = v[k];
			const q = v[(k + 1) % 3];
			if (share(p, q) !== 1) {
				continue;
			}
			rim[p] = rim[q] = 1;
			const ex = P[q * 3] - P[p * 3];
			const ey = P[q * 3 + 1] - P[p * 3 + 1];
			const ez = P[q * 3 + 2] - P[p * 3 + 2];
			let u = ey * z - ez * y;
			let w = ez * x - ex * z;
			let s = ex * y - ey * x;
			const m = Math.sqrt(u * u + w * w + s * s) || 1;
			u /= m;
			w /= m;
			s /= m;
			const e = -(u * P[p * 3] + w * P[p * 3 + 1] + s * P[p * 3 + 2]);
			const k2 = (ex * ex + ey * ey + ez * ez) * 6;
			plane(p, u, w, s, e, k2);
			plane(q, u, w, s, e, k2);
		}
	}
	const worth = new Float32Array(n);
	for (let i = 0; i < n; i++) {
		worth[i] = dear(SI[i * 4]);
	}
	/**
	 * Which of the faces of corner b carries on the one that `a` is: they must
	 * have shared a triangle.
	 */
	const carry = (a: number, b: number) => {
		for (let k = start[rep[a]]; k < start[rep[a] + 1]; k++) {
			const t = list[k] * 3;
			let has = MISS;
			let to = MISS;
			for (let j = 0; j < 3; j++) {
				const v = I[t + j];
				if (v === a) {
					has = v;
				} else if (rep[v] === b) {
					to = v;
				}
			}
			if (has !== MISS && to !== MISS) {
				return to;
			}
		}
		return MISS;
	};
	const used = new Uint8Array(n);
	const cost = (a: number, b: number): number => {
		if (rim[a] && !(rim[b] && share(a, b) === 1)) {
			return 1e9;
		}
		let more = 0;
		const x = P[a * 3] - P[b * 3];
		const y = P[a * 3 + 1] - P[b * 3 + 1];
		const z = P[a * 3 + 2] - P[b * 3 + 2];
		const l2 = x * x + y * y + z * z;
		let i = a;
		do {
			if (used[i]) {
				const j = carry(i, b);
				if (j === MISS) {
					return 1e9;
				}
				if (SU[i * 2] !== SU[j * 2]) {
					return 1e9;
				}
				const nd =
					1 -
					(NO[i * 3] * NO[j * 3] +
						NO[i * 3 + 1] * NO[j * 3 + 1] +
						NO[i * 3 + 2] * NO[j * 3 + 2]);
				const r = H[i * 3] - H[j * 3];
				const gg = H[i * 3 + 1] - H[j * 3 + 1];
				const bb = H[i * 3 + 2] - H[j * 3 + 2];
				const op = SU[i * 2 + 1] - SU[j * 2 + 1];
				let held = 0;
				for (let k = 0; k < 4; k++) {
					const w = SW[i * 4 + k];
					if (w <= 0) {
						continue;
					}
					let o = 0;
					for (let m = 0; m < 4; m++) {
						if (SI[j * 4 + m] === SI[i * 4 + k]) {
							o += SW[j * 4 + m];
						}
					}
					held += Math.max(0, w - o);
				}
				more = Math.max(
					more,
					0.1 * nd +
						1.6 * (r * r + gg * gg + bb * bb) +
						0.1 * op * op +
						0.1 * held * held,
				);
			}
			i = ring[i];
		} while (i !== a);
		const w = worth[a];
		return (miss(a, b) / (W[a] || 1) + l2 * more * 0.25) * w * w;
	};
	const locked = new Uint8Array(n);
	const to = new Int32Array(n);
	let from = new Int32Array(0);
	let into = new Int32Array(0);
	let price = new Float32Array(0);
	let next = new Int32Array(0);
	const limit = most * most;
	const head = new Int32Array(BINS);
	for (let pass = 0; pass < 60 && T > goal; pass++) {
		if (pass) {
			around();
		}
		used.fill(0);
		for (let i = 0; i < T * 3; i++) {
			used[I[i]] = 1;
		}
		if (from.length < T * 3) {
			from = new Int32Array(T * 3);
			into = new Int32Array(T * 3);
			price = new Float32Array(T * 3);
			next = new Int32Array(T * 3);
		}
		let m = 0;
		head.fill(MISS);
		const bins = new Int32Array(BINS);
		for (let t = 0; t < T * 3; t += 3) {
			for (let k = 0; k < 3; k++) {
				const a = rep[I[t + k]];
				const b = rep[I[t + ((k + 1) % 3)]];
				if (a > b && !rim[a]) {
					continue;
				}
				const x = cost(a, b);
				const y = cost(b, a);
				const c = Math.min(x, y);
				if (c > limit) {
					continue;
				}
				from[m] = x <= y ? a : b;
				into[m] = x <= y ? b : a;
				price[m] = c;
				const bin = Math.min(
					BINS - 1,
					Math.max(0, Math.floor((Math.log2(c + 1e-14) + 47) * 48)),
				);
				next[m] = head[bin];
				head[bin] = m;
				bins[bin]++;
				m++;
			}
		}
		if (!m) {
			break;
		}
		const need = (T - goal) / 2;
		let sum = 0;
		let last = 0;
		for (; last < BINS && sum < need * 2.2; last++) {
			sum += bins[last];
		}
		locked.fill(0);
		for (let i = 0; i < n; i++) {
			to[i] = i;
		}
		let done = 0;
		for (let bin = 0; bin < last && done < need; bin++) {
			for (let e = head[bin]; e !== MISS && done < need; e = next[e]) {
				const a = from[e];
				const b = into[e];
				if (locked[a] || locked[b]) {
					continue;
				}
				let bad = false;
				for (let k = start[a]; k < start[a + 1] && !bad; k++) {
					const t = list[k] * 3;
					const p = rep[I[t]];
					const q = rep[I[t + 1]];
					const r = rep[I[t + 2]];
					if (p === b || q === b || r === b) {
						continue;
					}
					const nrm = (A: number, B: number, C: number, o: number[]) => {
						const ux = P[B * 3] - P[A * 3];
						const uy = P[B * 3 + 1] - P[A * 3 + 1];
						const uz = P[B * 3 + 2] - P[A * 3 + 2];
						const vx = P[C * 3] - P[A * 3];
						const vy = P[C * 3 + 1] - P[A * 3 + 1];
						const vz = P[C * 3 + 2] - P[A * 3 + 2];
						o[0] = uy * vz - uz * vy;
						o[1] = uz * vx - ux * vz;
						o[2] = ux * vy - uy * vx;
					};
					nrm(p, q, r, N0);
					nrm(p === a ? b : p, q === a ? b : q, r === a ? b : r, N1);
					const l0 = N0[0] * N0[0] + N0[1] * N0[1] + N0[2] * N0[2];
					const l1 = N1[0] * N1[0] + N1[1] * N1[1] + N1[2] * N1[2];
					const d = N0[0] * N1[0] + N0[1] * N1[1] + N0[2] * N1[2];
					if (d < 0.35 * Math.sqrt(l0 * l1) || l1 < l0 * 1e-3) {
						bad = true;
					}
				}
				if (bad) {
					continue;
				}
				let i = a;
				do {
					if (used[i]) {
						const j = carry(i, b);
						to[i] = j === MISS ? b : j;
					}
					i = ring[i];
				} while (i !== a);
				for (let k = 0; k < 10; k++) {
					Q[b * 10 + k] += Q[a * 10 + k];
				}
				W[b] += W[a];
				for (let k = start[a]; k < start[a + 1]; k++) {
					const t = list[k] * 3;
					locked[rep[I[t]]] = locked[rep[I[t + 1]]] = locked[rep[I[t + 2]]] = 1;
				}
				locked[b] = 1;
				done++;
			}
		}
		if (!done) {
			break;
		}
		let k = 0;
		for (let t = 0; t < T * 3; t += 3) {
			const a = to[I[t]];
			const b = to[I[t + 1]];
			const c = to[I[t + 2]];
			if (rep[a] === rep[b] || rep[b] === rep[c] || rep[a] === rep[c]) {
				continue;
			}
			I[k] = a;
			I[k + 1] = b;
			I[k + 2] = c;
			k += 3;
		}
		const was = T;
		T = k / 3;
		if (was - T < was * 0.002) {
			break;
		}
	}
	// only the points that are still asked for
	const all = new Uint32Array(T * 3 + loose.length);
	all.set(I.subarray(0, T * 3));
	all.set(loose, T * 3);
	const place = new Int32Array(n).fill(MISS);
	let m = 0;
	const keep: number[] = [];
	for (let i = 0; i < all.length; i++) {
		const v = all[i];
		if (place[v] === MISS) {
			place[v] = m++;
			keep.push(v);
		}
		all[i] = place[v];
	}
	const out = new THREE.BufferGeometry();
	for (const [name, a] of Object.entries(g.attributes)) {
		const s = a.itemSize;
		const from_ = a.array;
		const d = new (from_.constructor as Float32ArrayConstructor)(m * s);
		for (let i = 0; i < m; i++) {
			for (let c = 0; c < s; c++) {
				d[i * s + c] = from_[keep[i] * s + c];
			}
		}
		out.setAttribute(
			name,
			new THREE.BufferAttribute(d, s, (a as THREE.BufferAttribute).normalized),
		);
	}
	out.setIndex(new THREE.BufferAttribute(all, 1));
	out.userData = { ...g.userData, parts: [] };
	return out;
}
const N0 = [0, 0, 0];
const N1 = [0, 0, 0];
/**
 * Whoever is ridden: under forty thousand, most of them where he is looked at.
 */
export const lighter = (
	g: THREE.BufferGeometry,
	joints: { name: string }[],
	want = 38000,
) => {
	const NEAR = /^(head|jaw|lid|ear|hand|fing|thumb|hat|bare|neck|m1)/;
	const near = joints.map((j) => (NEAR.test(j.name) ? 2.2 : 1));
	return fewer(g, want, (b) => near[b] ?? 1);
};
