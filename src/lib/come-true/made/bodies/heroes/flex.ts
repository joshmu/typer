// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Whatever on a hero bends and is late: tails, arms, feathers, cloth, ink. The
 * points are moved by `physics/cloth.ts`, the same solver the coats and cables
 * use; this only says where the muscles would like them to be, and hands them
 * to the joints of the one skinned mesh. Lengths are the body's own metres,
 * directions are the world's, so a bend in the road is felt by everything that
 * hangs.
 */
import * as THREE from "three";
import type { Air } from "../../physics/air";
import { type Limb, Points } from "../../physics/cloth";
import { Drape, type Grid, nameOf } from "../cloth";
import type { Puppet } from "../sculpt";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const A = V();
const B = V();
const C = V();
const T0 = V();
const T1 = V();
const Q = new THREE.Quaternion();
const QR = new THREE.Quaternion();
const QI = new THREE.Quaternion();
export interface Make {
	/**
	 * How strongly each point goes where it is wanted: turns a second at the root
	 * and at the tip. 0 is limp.
	 */
	hz?: [number, number];
	/** 1 stops dead, 0.3 swings on. */
	damp?: number;
	/** How easily it lengthens. 0 is thread. */
	give?: number;
	/** How easily it folds. */
	bend?: number;
	drag?: number;
	loss?: number;
	sub?: number;
	thick?: number;
	/** Has to stay over the ground. */
	floor?: boolean;
	/** Kept off these limbs. */
	limbs?: Limb[];
	/** Gets thinner as it gets longer, by this much. */
	full?: number;
	/** Points at the root that the skeleton holds. */
	held?: number;
}
/** One chain or one sheet of a body. */
export class Flex {
	readonly pts: Points;
	readonly n: number;
	readonly cols: number;
	readonly rows: number;
	/**
	 * Where each point is wanted, in the body's space. Written each frame by its
	 * owner.
	 */
	readonly want: THREE.Vector3[];
	/** The same for how hard, 0 to 1 of what it was made with. */
	readonly pull: Float32Array;
	/** Each point as it is, in the body's space. */
	readonly at: THREE.Vector3[];
	/** How much longer each piece is than it was made: 1 is itself. */
	readonly long: Float32Array;
	/** Most a piece was ever stretched beyond what it may, for the numbers. */
	readonly rest: THREE.Vector3[];
	readonly hz: [number, number];
	damp: number;
	private aim: Float64Array;
	private was: Float64Array;
	private bones: THREE.Bone[];
	private rq: THREE.Vector3[];
	private len: Float32Array;
	private pin: THREE.Matrix4[];
	private off: THREE.Vector3[];
	private drape: Drape | null;
	private fresh = true;
	private limbs: Limb[];
	full: number;
	readonly held: number;
	readonly q: THREE.Quaternion[];
	/** Shown thinner or fatter than it was made, from outside. */
	readonly fat: Float32Array;
	constructor(
		readonly g: Grid,
		p: Puppet,
		mats: Map<string, THREE.Matrix4>,
		o: Make = {},
	) {
		const n = (this.n = g.cols * g.rows);
		this.cols = g.cols;
		this.rows = g.rows;
		this.hz = o.hz ?? [0, 0];
		this.damp = o.damp ?? 0.7;
		this.limbs = o.limbs ?? [];
		this.full = o.full ?? 0;
		this.held = o.held ?? 1;
		const id = (c: number, r: number) => r * g.cols + c;
		const at = (i: number) =>
			p.at(nameOf(g, i % g.cols, Math.floor(i / g.cols)));
		this.rest = Array.from({ length: n }, (_, i) => at(i).clone());
		this.want = this.rest.map((r) => r.clone());
		this.at = this.rest.map((r) => r.clone());
		this.pull = new Float32Array(n).fill(1);
		this.long = new Float32Array(n).fill(1);
		this.fat = new Float32Array(n).fill(1);
		this.aim = new Float64Array(n * 3);
		this.was = new Float64Array(n * 3);
		this.q = Array.from({ length: n }, () => new THREE.Quaternion());
		const s = (this.pts = new Points(n, n * 6));
		s.sub = o.sub ?? 6;
		s.drag = o.drag ?? g.drag;
		s.damp = o.loss ?? 0.8;
		s.thick = o.thick ?? g.thick;
		this.rest.forEach((r, i) => {
			r.toArray(s.p, i * 3);
			r.toArray(s.hold, i * 3);
		});
		for (let r = 0; r < this.held; r++) {
			for (let c = 0; c < g.cols; c++) {
				s.pin(id(c, r));
			}
		}
		const give = o.give ?? 0;
		const bend = o.bend ?? 4e-5;
		for (let r = 0; r < g.rows; r++) {
			for (let c = 0; c < g.cols; c++) {
				const right = c + 1 < g.cols ? c + 1 : g.closed ? 0 : -1;
				if (r + 1 < g.rows) {
					s.link(id(c, r), id(c, r + 1), give);
				}
				if (right >= 0) {
					s.link(id(c, r), id(right, r), give);
				}
				if (r + 1 < g.rows && right >= 0) {
					s.link(id(c, r), id(right, r + 1), 2e-6);
					s.link(id(right, r), id(c, r + 1), 2e-6);
					s.face(id(c, r), id(right, r), id(right, r + 1));
					s.face(id(c, r), id(right, r + 1), id(c, r + 1));
				}
				if (r + 2 < g.rows) {
					s.link(id(c, r), id(c, r + 2), bend);
				}
			}
		}
		if (!give) {
			for (let c = 0; c < g.cols; c++) {
				let l = 0;
				for (let r = this.held; r < g.rows; r++) {
					l += this.rest[id(c, r)].distanceTo(this.rest[id(c, r - 1)]);
					s.tether(id(c, r), id(c, this.held - 1), l);
				}
			}
		}
		this.len = new Float32Array(n);
		for (let i = g.cols; i < n; i++) {
			this.len[i] = this.rest[i].distanceTo(this.rest[i - g.cols]);
		}
		this.bones = Array.from({ length: n }, (_, i) =>
			p.b(nameOf(g, i % g.cols, Math.floor(i / g.cols))),
		);
		this.rq = Array.from({ length: n }, (_, i) => this.way(i, this.rest, V()));
		const pin = (c: number) =>
			typeof g.pin === "string"
				? g.pin
				: g.pin(c / (g.closed ? g.cols : Math.max(1, g.cols - 1)));
		this.pin = Array.from(
			{ length: g.cols },
			(_, c) => mats.get(pin(c)) as THREE.Matrix4,
		);
		this.off = Array.from({ length: n }, (_, i) =>
			this.rest[i].clone().sub(p.at(pin(i % g.cols))),
		);
		this.drape = g.cols > 1 ? new Drape(g, p, mats, []) : null;
	}
	private way(i: number, l: THREE.Vector3[], out: THREE.Vector3) {
		const c = this.cols;
		const a = i - c < 0 ? i : i - c;
		const b = i + c >= this.n ? i : i + c;
		return out.subVectors(l[b], l[a]).normalize();
	}
	/**
	 * Where it would be if it were stiff: as it was made, on the joint it hangs
	 * from.
	 */
	still(i: number, out: THREE.Vector3) {
		return out.copy(this.off[i]).applyMatrix4(this.pin[i % this.cols]);
	}
	/** Ask for the shape it was made in. */
	relax() {
		for (let i = 0; i < this.n; i++) {
			this.still(i, this.want[i]);
		}
	}
	/** Hold the end of it somewhere, or let go. */
	grip(i: number, on: boolean) {
		this.pts.w[i] = on ? 0 : 1;
	}
	/**
	 * One fixed step. `rot` turns the body into the world; (x, y, z) is the
	 * body's origin there.
	 */
	step(
		h: number,
		rot: THREE.Quaternion,
		x: number,
		y: number,
		z: number,
		vx: number,
		vy: number,
		vz: number,
		air: Air | null,
	) {
		const s = this.pts;
		const { p, v, w, hold } = s;
		for (let i = 0; i < this.n; i++) {
			const o = i * 3;
			A.copy(this.want[i]).applyQuaternion(rot);
			if (this.fresh) {
				A.toArray(p, o);
				A.toArray(this.was, o);
				v[o] = vx;
				v[o + 1] = vy;
				v[o + 2] = vz;
				A.toArray(hold, o);
			}
			if (i < this.held * this.cols) {
				this.still(i, B).applyQuaternion(rot).toArray(hold, o);
				if (this.held > 1) {
					A.toArray(hold, o);
				}
			} else if (w[i]) {
				hold[o] = p[o];
				hold[o + 1] = p[o + 1];
				hold[o + 2] = p[o + 2];
				const r = Math.floor(i / this.cols) / Math.max(1, this.rows - 1);
				const k =
					(this.hz[0] + (this.hz[1] - this.hz[0]) * r) *
					6.283 *
					Math.sqrt(this.pull[i]);
				if (k > 0) {
					const d = 2 * this.damp * k;
					const den = 1 / (1 + d * h + k * k * h * h);
					const aim = [A.x, A.y, A.z];
					const base = [vx, vy, vz];
					for (let q = 0; q < 3; q++) {
						const tv =
							base[q] +
							Math.max(-30, Math.min(30, (aim[q] - this.was[o + q]) / h));
						v[o + q] =
							(v[o + q] +
								h * k * k * (aim[q] - p[o + q]) +
								d * h * tv +
								(q === 1 ? 8.83 * h * Math.min(1, this.pull[i]) : 0)) *
							den;
					}
				}
			}
			A.toArray(this.was, o);
		}
		if (this.fresh) {
			s.reset();
			this.fresh = false;
		}
		s.step(h, x, y, z, air, this.limbs);
	}
	/**
	 * Give the joints where the points are. `inv` turns the world into the body.
	 */
	lay(inv: THREE.Quaternion, gone = false, hide?: THREE.Vector3) {
		const { p } = this.pts;
		for (let i = 0; i < this.n; i++) {
			this.at[i].fromArray(p, i * 3).applyQuaternion(inv);
		}
		for (let i = 0; i < this.held * this.cols; i++) {
			if (this.held === 1) {
				this.still(i, this.at[i]);
			}
		}
		for (let i = this.cols; i < this.n; i++) {
			this.long[i] =
				this.at[i].distanceTo(this.at[i - this.cols]) / this.len[i];
		}
		for (let i = 0; i < this.cols; i++) {
			this.long[i] = this.long[i + this.cols];
		}
		if (this.drape) {
			const N = this.drape.now;
			for (let i = 0; i < this.n; i++) {
				this.at[i].toArray(N, i * 3);
			}
			this.drape.lay(gone, hide);
			return;
		}
		// a chain is carried along its own length without twisting: each piece
		// turns only as much as it bends
		QR.setFromRotationMatrix(this.pin[0]);
		for (let i = 0; i < this.n; i++) {
			const b = this.bones[i];
			T0.copy(this.rq[i]).applyQuaternion(QR);
			this.way(i, this.at, T1);
			Q.setFromUnitVectors(T0, T1);
			QR.premultiply(Q).normalize();
			this.q[i].copy(QR);
			if (gone && this.g.hat && hide) {
				b.scale.setScalar(0.0001);
				b.position.copy(hide);
				continue;
			}
			b.position.copy(this.at[i]);
			b.quaternion.copy(QR);
			let f = this.fat[i];
			if (this.full) {
				f *= Math.pow(
					Math.max(0.35, Math.min(2.6, this.long[i])),
					-0.5 * this.full,
				);
			}
			b.scale.setScalar(f);
		}
		void C;
		void QI;
	}
	get stretch() {
		return this.pts.stretch;
	}
	get deep() {
		return this.pts.deep;
	}
	reset() {
		this.fresh = true;
	}
}
/** A chain of points as a grid one wide. */
export const chain = (
	name: string,
	pin: string,
	pts: readonly (readonly [number, number, number])[],
	o: Partial<Grid> = {},
): Grid => {
	const c = new THREE.CatmullRomCurve3(
		pts.map((p) => V(...p)),
		false,
		"centripetal",
	);
	const rows = o.rows ?? pts.length;
	const l = c.getSpacedPoints(rows - 1);
	return {
		name,
		cols: 1,
		rows,
		pin,
		mass: 1,
		thick: 0.02,
		stiff: 0,
		drag: 1,
		...o,
		at: (_u, v) => l[Math.round(v * (rows - 1))].clone(),
	};
};
