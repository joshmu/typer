// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The ground as solids feel it. The country works out its height with a long
 * sum, so heights are kept in a ring of cells and asked for again only where
 * the land has changed. What gives way under the giants (`sunk`), and what feet
 * and slabs have dug, come on top and are never kept.
 */
import type { Ground as Floor } from "./solver";

const N = 128;
const M = 64;
const D = 0.7;
export class Ground implements Floor {
	private h = new Float32Array(N * M);
	private cx = new Int32Array(N * M).fill(1 << 30);
	private cz = new Int32Array(N * M).fill(1 << 30);
	/** Sums done, for measuring. */
	asked = 0;
	constructor(
		private land: (x: number, z: number) => number,
		private sunk: (x: number, z: number) => number = () => 0,
	) {}
	private cell(i: number, j: number) {
		const k = (j & (M - 1)) * N + (i & (N - 1));
		if (this.cx[k] !== i || this.cz[k] !== j) {
			this.cx[k] = i;
			this.cz[k] = j;
			this.h[k] = this.land(i * D, j * D);
			this.asked++;
		}
		return this.h[k];
	}
	/** The land between two x has changed. */
	stale(x0: number, x1: number) {
		const a = Math.floor(x0 / D) - 1;
		const b = Math.ceil(x1 / D) + 1;
		for (let k = 0; k < N * M; k++) {
			if (this.cx[k] >= a && this.cx[k] <= b) {
				this.cx[k] = 1 << 30;
			}
		}
	}
	clear() {
		this.cx.fill(1 << 30);
	}
	bare(x: number, z: number) {
		const i = Math.floor(x / D);
		const j = Math.floor(z / D);
		const u = x / D - i;
		const v = z / D - j;
		const a = this.cell(i, j);
		const b = this.cell(i + 1, j);
		const c = this.cell(i, j + 1);
		const d = this.cell(i + 1, j + 1);
		return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
	}
	height(x: number, z: number) {
		return this.bare(x, z) - this.sunk(x, z);
	}
	normal(x: number, z: number, o: Float64Array) {
		const e = 0.22;
		const a = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e);
		const b = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
		const l = 1 / Math.sqrt(a * a + 1 + b * b);
		o[0] = -a * l;
		o[1] = l;
		o[2] = -b * l;
	}
}
