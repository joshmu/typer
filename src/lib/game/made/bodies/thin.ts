// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Fewer triangles in the same shape. Everything that was laid down as one
 * surface (skins, tubes, cloth, vanes) is folded together where it says least:
 * an edge goes when neither the outline, the shading, the colour, the dark in
 * the creases nor the way it bends would show it. A point is never moved and
 * never made up, so near and far are two lists of triangles over the same
 * points. See LEAN.md.
 */
const LAMP = 33;
const MASK = 39;
const D = 8;
const S = (D * (D + 1)) / 2;
const F = S + D + 1;
export interface Points {
	/** How many points. */
	n: number;
	pos: ArrayLike<number>;
	nor: ArrayLike<number>;
	col: ArrayLike<number>;
	surf: ArrayLike<number>;
	si: ArrayLike<number>;
	sw: ArrayLike<number>;
	gro: ArrayLike<number>;
	idx: number[];
}
export interface Thinned {
	/**
	 * For each number of triangles asked for: the list, and which triangle of the
	 * first list each came from.
	 */
	index: number[][];
	from: number[][];
	/**
	 * The dearest fold in each, as a share of its height: 0.001 is a hair on a
	 * man.
	 */
	off: number[];
}
/**
 * @param want how many triangles in all, the most first @param tall its height,
 * which says what small is @param stop don't go on once a fold would show by
 * more than this, however many are left
 */
export function thinned(
	s: Points,
	want: number[],
	tall: number,
	stop: number[] = [],
): Thinned {
	const nv = s.n;
	const nt = s.idx.length / 3;
	const T = Int32Array.from(s.idx);
	const P = s.pos;
	const N = s.nor;
	// points in one place that look alike are one point
	const size = 1 << Math.ceil(Math.log2(nv * 2 + 2));
	const slot = new Int32Array(size).fill(-1);
	const same = new Int32Array(nv);
	const q = 1e5 / Math.max(1, tall);
	for (let i = 0; i < nv; i++) {
		const x = Math.round(P[i * 3] * q);
		const y = Math.round(P[i * 3 + 1] * q);
		const z = Math.round(P[i * 3 + 2] * q);
		let h =
			(Math.imul(x, 73856093) ^
				Math.imul(y, 19349663) ^
				Math.imul(z, 83492791)) &
			(size - 1);
		for (;;) {
			const o = slot[h];
			if (o < 0) {
				slot[h] = i;
				same[i] = i;
				break;
			}
			if (
				Math.abs(P[o * 3] - P[i * 3]) * q < 1 &&
				Math.abs(P[o * 3 + 1] - P[i * 3 + 1]) * q < 1 &&
				Math.abs(P[o * 3 + 2] - P[i * 3 + 2]) * q < 1 &&
				N[o * 3] * N[i * 3] +
					N[o * 3 + 1] * N[i * 3 + 1] +
					N[o * 3 + 2] * N[i * 3 + 2] >
					0.999 &&
				s.surf[o * 2] === s.surf[i * 2] &&
				Math.abs(s.surf[o * 2 + 1] - s.surf[i * 2 + 1]) < 0.02 &&
				Math.abs(s.col[o * 3] - s.col[i * 3]) < 0.01 &&
				s.gro[o * 4] === s.gro[i * 4] &&
				s.gro[o * 4 + 1] === s.gro[i * 4 + 1] &&
				s.si[o * 4] === s.si[i * 4]
			) {
				same[i] = o;
				break;
			}
			h = (h + 1) & (size - 1);
		}
	}
	for (let i = 0; i < T.length; i++) {
		T[i] = same[T[i]];
	}
	// what hangs together
	const boss = new Int32Array(nv);
	for (let i = 0; i < nv; i++) {
		boss[i] = i;
	}
	const find = (a: number) => {
		while (boss[a] !== a) {
			a = boss[a] = boss[boss[a]];
		}
		return a;
	};
	for (let t = 0; t < nt; t++) {
		const a = find(T[t * 3]);
		boss[find(T[t * 3 + 1])] = a;
		boss[find(T[t * 3 + 2])] = a;
	}
	const herd = new Int32Array(nv);
	for (let t = 0; t < nt; t++) {
		herd[find(T[t * 3])]++;
	}
	// a small thing of narrow faces, the rim of a pair of glasses: any fold that
	// is allowed at all is wider than it is, and it would be gone
	const thin = new Float64Array(nv);
	const round = new Float64Array(nv);
	const gap = (a: number, b: number) =>
		Math.sqrt(
			(P[a * 3] - P[b * 3]) ** 2 +
				(P[a * 3 + 1] - P[b * 3 + 1]) ** 2 +
				(P[a * 3 + 2] - P[b * 3 + 2]) ** 2,
		);
	for (let t = 0; t < nt; t++) {
		const h = find(T[t * 3]);
		if (herd[h] >= 64) {
			continue;
		}
		const x = gap(T[t * 3], T[t * 3 + 1]);
		const y = gap(T[t * 3 + 1], T[t * 3 + 2]);
		const z = gap(T[t * 3 + 2], T[t * 3]);
		const k = (x + y + z) / 2;
		thin[h] += Math.sqrt(Math.max(0, k * (k - x) * (k - y) * (k - z)));
		round[h] += k * 2;
	}
	const frail = (h: number) =>
		herd[h] < 64 && thin[h] < round[h] * 0.0009 * tall;
	const free = new Uint8Array(nt);
	let live = nt;
	for (let t = 0; t < nt; t++) {
		const h = find(T[t * 3]);
		if (herd[h] >= 8 && s.surf[T[t * 3] * 2] !== LAMP && !frail(h)) {
			free[t] = 1;
		}
	} /* what is lit is looked at */
	// where every point is, how it is lit, how bright and which joints have it:
	// eight numbers, and how far a point is off in all of them at once
	const X = new Float64Array(nv * D);
	const kn = 0.01 * tall;
	const kl = 0.03 * tall;
	const ko = 0.012 * tall;
	const kw = 0.03 * tall;
	for (let i = 0; i < nv; i++) {
		const o = i * D;
		X[o] = P[i * 3];
		X[o + 1] = P[i * 3 + 1];
		X[o + 2] = P[i * 3 + 2];
		X[o + 3] = N[i * 3] * kn;
		X[o + 4] = N[i * 3 + 1] * kn;
		X[o + 5] = N[i * 3 + 2] * kn;
		X[o + 6] =
			Math.sqrt(
				Math.max(
					0,
					s.col[i * 3] * 0.3 + s.col[i * 3 + 1] * 0.6 + s.col[i * 3 + 2] * 0.1,
				),
			) *
				kl +
			s.surf[i * 2 + 1] * ko;
		let w = 0;
		for (let k = 0; k < 4; k++) {
			w += s.sw[i * 4 + k] * ((s.si[i * 4 + k] * 0.618034) % 1);
		}
		X[o + 7] = w * kw;
	}
	// a small thing is as much a thing as a large one: what would be nothing on a
	// back is half of a horn
	const area = new Float64Array(nv);
	for (let t = 0; t < nt; t++) {
		const a = T[t * 3] * 3;
		const b = T[t * 3 + 1] * 3;
		const c = T[t * 3 + 2] * 3;
		const ux = P[b] - P[a];
		const uy = P[b + 1] - P[a + 1];
		const uz = P[b + 2] - P[a + 2];
		const vx = P[c] - P[a];
		const vy = P[c + 1] - P[a + 1];
		const vz = P[c + 2] - P[a + 2];
		area[find(T[t * 3])] +=
			Math.sqrt(
				(uy * vz - uz * vy) ** 2 +
					(uz * vx - ux * vz) ** 2 +
					(ux * vy - uy * vx) ** 2,
			) / 2;
	} /* a face is looked at */
	const care = (v: number) =>
		Math.min(
			12,
			Math.max(1, Math.sqrt((0.25 * tall * tall) / (area[find(v)] || 1))),
		) * (s.surf[v * 2] === MASK ? 6 : 1);
	const Q = new Float64Array(nv * F);
	const e1 = new Float64Array(D);
	const e2 = new Float64Array(D);
	const b = new Float64Array(D);
	const next = new Int32Array(nt * 3).fill(-1);
	const head = new Int32Array(nv).fill(-1);
	const tail = new Int32Array(nv).fill(-1);
	for (let t = 0; t < nt; t++) {
		if (!free[t]) {
			continue;
		}
		const a = T[t * 3];
		const v = T[t * 3 + 1];
		const c = T[t * 3 + 2];
		if (a === v || v === c || a === c) {
			free[t] = 0;
			T[t * 3 + 1] = T[t * 3 + 2] = T[t * 3] = -1;
			live--;
			continue;
		}
		for (let k = 0; k < 3; k++) {
			const p = T[t * 3 + k];
			const e = t * 3 + k;
			if (head[p] < 0) {
				head[p] = e;
			} else {
				next[tail[p]] = e;
			}
			tail[p] = e;
		}
		let l = 0;
		let d = 0;
		for (let k = 0; k < D; k++) {
			e1[k] = X[v * D + k] - X[a * D + k];
			l += e1[k] * e1[k];
		}
		const l1 = Math.sqrt(l) || 1e-12;
		for (let k = 0; k < D; k++) {
			e1[k] /= l1;
			e2[k] = X[c * D + k] - X[a * D + k];
			d += e1[k] * e2[k];
		}
		l = 0;
		for (let k = 0; k < D; k++) {
			e2[k] -= d * e1[k];
			l += e2[k] * e2[k];
		}
		const l2 = Math.sqrt(l) || 1e-12;
		for (let k = 0; k < D; k++) {
			e2[k] /= l2;
		}
		const area = l1 * l2 * 0.5 * care(a);
		let pa = 0;
		let pb = 0;
		let pp = 0;
		for (let k = 0; k < D; k++) {
			const x = X[a * D + k];
			pa += x * e1[k];
			pb += x * e2[k];
			pp += x * x;
		}
		for (let k = 0; k < D; k++) {
			b[k] = pa * e1[k] + pb * e2[k] - X[a * D + k];
		}
		const cc = pp - pa * pa - pb * pb;
		for (const p of [a, v, c]) {
			const o = p * F;
			let z = o;
			for (let i = 0; i < D; i++) {
				for (let j = i; j < D; j++) {
					Q[z++] += area * ((i === j ? 1 : 0) - e1[i] * e1[j] - e2[i] * e2[j]);
				}
			}
			for (let k = 0; k < D; k++) {
				Q[z++] += area * b[k];
			}
			Q[z] += area * cc;
		}
	}
	// an open edge is an outline: it may only be shortened along itself
	const rim = new Uint8Array(nv);
	for (let t = 0; t < nt; t++) {
		if (!free[t]) {
			continue;
		}
		for (let k = 0; k < 3; k++) {
			const p = T[t * 3 + k];
			const r = T[t * 3 + ((k + 1) % 3)];
			const u = T[t * 3 + ((k + 2) % 3)];
			let z = 0;
			for (let e = head[p]; e >= 0; e = next[e]) {
				const q = e - (e % 3);
				if (T[q] === r || T[q + 1] === r || T[q + 2] === r) {
					z++;
				}
			}
			if (z === 2) {
				continue;
			}
			rim[p] = rim[r] = 1;
			const ex = P[r * 3] - P[p * 3];
			const ey = P[r * 3 + 1] - P[p * 3 + 1];
			const ez = P[r * 3 + 2] - P[p * 3 + 2];
			const ll = ex * ex + ey * ey + ez * ez || 1e-12;
			let mx = P[u * 3] - P[p * 3];
			let my = P[u * 3 + 1] - P[p * 3 + 1];
			let mz = P[u * 3 + 2] - P[p * 3 + 2];
			const f = (mx * ex + my * ey + mz * ez) / ll;
			mx -= f * ex;
			my -= f * ey;
			mz -= f * ez;
			const ml = Math.sqrt(mx * mx + my * my + mz * mz) || 1e-12;
			mx /= ml;
			my /= ml;
			mz /= ml;
			const dd = -(mx * P[p * 3] + my * P[p * 3 + 1] + mz * P[p * 3 + 2]);
			const w = ll * 2 * care(p);
			const m = [mx, my, mz];
			for (const g of [p, r]) {
				const o = g * F;
				for (let i = 0; i < 3; i++) {
					for (let j = i; j < 3; j++) {
						Q[o + i * D - (i * (i - 1)) / 2 + j - i] += w * m[i] * m[j];
					}
				}
				for (let i = 0; i < 3; i++) {
					Q[o + S + i] += w * dd * m[i];
				}
				Q[o + F - 1] += w * dd * dd;
			}
		}
	}
	/**
	 * How far off, squared and spread over what it stands for, `u` would be at
	 * the place of `v`.
	 */
	const cost = (u: number, v: number) => {
		const x = v * D;
		let z = u * F;
		let e = 0;
		for (let i = 0; i < D; i++) {
			const xi = X[x + i];
			let row = Q[z++] * xi * 0.5 + Q[u * F + S + i];
			for (let j = x + i + 1; j < x + D; j++) {
				row += Q[z++] * X[j];
			}
			e += row * xi;
		}
		e = 2 * e + Q[u * F + F - 1];
		return e > 0 ? e : 0;
	};
	const own = new Float64Array(nv);
	const best = new Float64Array(nv);
	const to = new Int32Array(nv).fill(-1);
	const stale = new Uint8Array(nv).fill(1);
	const gone = new Uint8Array(nv);
	const mark = new Int32Array(nv).fill(-1);
	let turn = 0;
	const ok = (u: number, v: number) => {
		turn++;
		let both = 0;
		let common = 0;
		for (let e = head[v]; e >= 0; e = next[e]) {
			const t = (e / 3) | 0;
			if (T[t * 3] < 0) {
				continue;
			}
			for (let k = 0; k < 3; k++) {
				mark[T[t * 3 + k]] = turn;
			}
		}
		turn++;
		for (let e = head[u]; e >= 0; e = next[e]) {
			const t = (e / 3) | 0;
			if (T[t * 3] < 0) {
				continue;
			}
			const i = e % 3;
			const a = T[t * 3 + ((i + 1) % 3)];
			const c = T[t * 3 + ((i + 2) % 3)];
			for (const w of [a, c]) {
				if (mark[w] === turn - 1) {
					common++;
					mark[w] = turn;
				}
			}
			if (a === v || c === v) {
				both++;
				continue;
			}
			const ax = P[a * 3];
			const ay = P[a * 3 + 1];
			const az = P[a * 3 + 2];
			const e0 = P[c * 3] - ax;
			const e1y = P[c * 3 + 1] - ay;
			const e2z = P[c * 3 + 2] - az;
			const px = P[u * 3] - ax;
			const py = P[u * 3 + 1] - ay;
			const pz = P[u * 3 + 2] - az;
			const rx = P[v * 3] - ax;
			const ry = P[v * 3 + 1] - ay;
			const rz = P[v * 3 + 2] - az;
			const ox = e1y * pz - e2z * py;
			const oy = e2z * px - e0 * pz;
			const oz = e0 * py - e1y * px;
			const nx = e1y * rz - e2z * ry;
			const ny = e2z * rx - e0 * rz;
			const nz = e0 * ry - e1y * rx;
			const lo = Math.sqrt(ox * ox + oy * oy + oz * oz);
			const ln = Math.sqrt(nx * nx + ny * ny + nz * nz);
			if (ln < 1e-9 || ox * nx + oy * ny + oz * nz < 0.3 * lo * ln) {
				return false;
			}
			const el = e0 * e0 + e1y * e1y + e2z * e2z;
			const rl = rx * rx + ry * ry + rz * rz;
			if (ln < 0.04 * Math.max(el, rl)) {
				return false;
			}
		}
		/* `v` itself is counted among the common ones, once */
		return both > 0 && common - 1 <= both;
	};
	const out: Thinned = { index: [], from: [], off: [] };
	let off = 0;
	const seen = new Int32Array(nv).fill(-1);
	let look = 0;
	/** Who it had best be folded into. */
	const choose = (u: number) => {
		stale[u] = 0;
		look++;
		let b = 1e30;
		let w = -1;
		for (let e = head[u]; e >= 0; e = next[e]) {
			const t = e - (e % 3);
			if (T[t] < 0) {
				continue;
			}
			for (let k = 0; k < 3; k++) {
				const c = T[t + k];
				if (c === u || seen[c] === look) {
					continue;
				}
				seen[c] = look;
				if (rim[u] && !rim[c]) {
					continue;
				}
				const q = cost(u, c) + own[c];
				if (q < b) {
					b = q;
					w = c;
				}
			}
		}
		best[u] = b;
		to[u] = w;
	};
	const all: number[] = [];
	for (let u = 0; u < nv; u++) {
		if (head[u] >= 0) {
			choose(u);
			if (best[u] < 1e29 && !(u & 7)) {
				all.push(best[u]);
			}
		}
	}
	all.sort((a, b) => a - b);
	let bar = (all[all.length >> 2] ?? 0) * 0.05 + 1e-18;
	// in rounds, each allowing a little more than the last: what is cheap goes
	// first, and nobody has to keep a list in order
	want.forEach((w, stage) => {
		const limit = ((stop[stage] ?? 9) * 0.02 * tall * tall) ** 2;
		while (live > w) {
			bar = Math.min(bar, limit);
			for (let u = 0; u < nv && live > w; u++) {
				if (gone[u] || head[u] < 0) {
					continue;
				}
				if (stale[u]) {
					choose(u);
				}
				if (best[u] > bar) {
					continue;
				}
				const v = to[u];
				if (!ok(u, v)) {
					best[u] *= 6;
					continue;
				}
				if (best[u] > off) {
					off = best[u];
				}
				gone[u] = 1;
				for (let i = 0; i < F; i++) {
					Q[v * F + i] += Q[u * F + i];
				}
				for (let e = head[u]; e >= 0; e = next[e]) {
					const t = e - (e % 3);
					if (T[t] < 0) {
						continue;
					}
					if (T[t] === v || T[t + 1] === v || T[t + 2] === v) {
						T[t] = T[t + 1] = T[t + 2] = -1;
						live--;
					} else {
						T[e] = v;
					}
				}
				next[tail[v]] = head[u];
				tail[v] = tail[u];
				own[v] = cost(v, v);
				{
					let e = head[v];
					let p = -1;
					while (e >= 0) {
						const t = e - (e % 3);
						if (T[t] < 0) {
							const x = next[e];
							if (p < 0) {
								head[v] = x;
							} else {
								next[p] = x;
							}
							e = x;
							continue;
						}
						stale[T[t]] = stale[T[t + 1]] = stale[T[t + 2]] = 1;
						p = e;
						e = next[e];
					}
					tail[v] = p;
					if (p < 0) {
						gone[v] = 1;
					}
				}
			}
			if (bar >= limit || bar > 1e6) {
				break;
			}
			bar *= 3;
		}
		// from far off half of the hair will do
		if (stage && live > w) {
			for (let t = 0; t + 1 < nt && live > w; t += 1) {
				if (T[t * 3] < 0 || s.gro[T[t * 3] * 4] !== 1) {
					continue;
				}
				let z = t + 1;
				while (
					z < nt &&
					T[z * 3] >= 0 &&
					s.gro[T[z * 3] * 4] === 1 &&
					T[z * 3] !== T[t * 3] &&
					s.gro[T[z * 3] * 4 + 3] === s.gro[T[t * 3] * 4 + 3] &&
					Math.abs(P[T[z * 3] * 3] - P[T[t * 3] * 3]) +
						Math.abs(P[T[z * 3] * 3 + 1] - P[T[t * 3] * 3 + 1]) <
						1e-5
				) {
					z++;
				}
				if ((s.gro[T[t * 3] * 4 + 3] * 7.31) % 1 < 0.5) {
					for (let q = t; q < z; q++) {
						T[q * 3] = T[q * 3 + 1] = T[q * 3 + 2] = -1;
						live--;
					}
				}
				t = z - 1;
			}
		}
		const index: number[] = [];
		const from: number[] = [];
		for (let t = 0; t < nt; t++) {
			if (T[t * 3] >= 0) {
				index.push(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]);
				from.push(t);
			}
		}
		out.index.push(index);
		out.from.push(from);
		out.off.push(Math.sqrt(off) / (0.02 * tall * tall));
	});
	return out;
}
