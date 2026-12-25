// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the six spirits share: a coarser body for when they are far off, limbs
 * and flames with their own way of being laid down, hands that go to a place
 * instead of being turned, and a clock that jumps.
 */
import * as THREE from "three";
import { Giant } from "./giant";
import { V } from "./lay";
import { clamp, type Joint, type Sculpt, smooth } from "./sculpt";
import type { Weights } from "./states";

export type Hold = [number, number][];
/**
 * Held by the joints of a chain one after another: 0 is all the first, 1 all
 * the last.
 */
export const chain = (s: Sculpt, names: string[], soft = 1) => {
	const b = names.map((n) => s.bone(n));
	return (t: number): Hold => {
		const x = clamp(t) * (b.length - 1);
		const i = Math.min(b.length - 2, Math.floor(x));
		if (b.length < 2) {
			return [[b[0], 1]];
		}
		const k = clamp((x - i - 0.5) / soft + 0.5);
		return [
			[b[i], 1 - k + 1e-4],
			[b[i + 1], k + 1e-4],
		];
	};
};
/**
 * A tube whose surface has a measure along and round it, for print and bandages
 * (`flow` is where on the page), or a gradient from root to tip (`grow.y`), for
 * flame. `flat` squashes it across `side`.
 */
export function limb(
	s: Sculpt,
	w: Hold | ((t: number) => Hold),
	line: THREE.Vector3[],
	r: (t: number) => number,
	n: number,
	seg: number,
	o: {
		mat: number;
		hue: (t: number, a: number) => THREE.Color;
		uv?: boolean;
		grow?: boolean;
		flat?: number;
		side?: THREE.Vector3;
		open?: (t: number, a: number) => number;
		bump?: (t: number, a: number) => number;
		t0?: number;
		pow?: number;
	},
) {
	const c = new THREE.CatmullRomCurve3(line);
	let up = (o.side ?? V(0, 0, 1)).clone();
	let A: number[] = [];
	const flow = V();
	let len = 0;
	let last = c.getPoint(0);
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const p = c.getPoint(t);
		const d = c.getTangent(t);
		len += p.distanceTo(last);
		last = p;
		const u = up.clone().addScaledVector(d, -up.dot(d)).normalize();
		up = u;
		const v = V().crossVectors(d, u);
		const R = r(t);
		const R1 = r(Math.min(1, t + 0.02));
		const R0 = r(Math.max(0, t - 0.02));
		const sl = (R0 - R1) / (0.04 * Math.max(0.01, c.getLength()));
		const l: number[] = [];
		for (let k = 0; k <= seg; k++) {
			const a = (k / seg) * Math.PI * 2;
			const f = o.flat ?? 1;
			const q = (o.bump?.(t, a) ?? 1) * R;
			const dir = V()
				.addScaledVector(u, Math.cos(a))
				.addScaledVector(v, Math.sin(a) * f);
			const nn = V()
				.addScaledVector(u, Math.cos(a) * f)
				.addScaledVector(v, Math.sin(a))
				.normalize()
				.addScaledVector(d, sl)
				.normalize();
			if (o.uv) {
				flow.set(len + a * 0.02, a * R, 0);
			} else {
				flow.copy(d);
			}
			l.push(
				s.point(
					p.clone().addScaledVector(dir, q),
					nn,
					o.hue(t, a),
					o.mat,
					o.open?.(t, a) ?? 1,
					flow,
					typeof w === "function" ? w(t) : w,
					o.grow ? (o.t0 ?? 0) + t ** (o.pow ?? 1) * (1 - (o.t0 ?? 0)) : 0,
					0,
				),
			);
		}
		if (i) {
			for (let k = 0; k < seg; k++) {
				s.tri(A[k], A[k + 1], l[k + 1]).tri(A[k], l[k + 1], l[k]);
			}
		}
		A = l;
	}
	return s;
}
/**
 * A strip seen from both sides (the material is), along a line, `wide` across
 * `side`, bent by `sag` so that it isn't a board.
 */
export function strip(
	s: Sculpt,
	w: Hold | ((t: number) => Hold),
	line: THREE.Vector3[],
	wide: (t: number) => number,
	side: THREE.Vector3,
	n: number,
	o: {
		mat: number;
		hue: (t: number) => THREE.Color;
		across?: number;
		sag?: number;
		uv?: boolean;
		open?: (t: number, u: number) => number;
		tear?: (t: number, u: number) => number;
	},
) {
	const c = new THREE.CatmullRomCurve3(line);
	const X = o.across ?? 2;
	let A: number[] = [];
	let len = 0;
	let last = c.getPoint(0);
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		const p = c.getPoint(t);
		const d = c.getTangent(t);
		len += p.distanceTo(last);
		last = p;
		const z = side.clone().addScaledVector(d, -side.dot(d)).normalize();
		const m = V().crossVectors(d, z);
		const l: number[] = [];
		for (let k = 0; k <= X; k++) {
			const u = (k / X) * 2 - 1;
			const q = p
				.clone()
				.addScaledVector(z, u * wide(t) * 0.5)
				.addScaledVector(m, (1 - u * u) * (o.sag ?? 0) * wide(t))
				.addScaledVector(d, o.tear?.(t, u) ?? 0);
			l.push(
				s.point(
					q,
					m
						.clone()
						.addScaledVector(z, u * (o.sag ?? 0) * 2)
						.normalize(),
					o.hue(t),
					o.mat,
					o.open?.(t, u) ?? 1,
					o.uv ? V(u * wide(t) * 0.5, -len, 0) : d,
					typeof w === "function" ? w(t) : w,
				),
			);
		}
		if (i) {
			for (let k = 0; k < X; k++) {
				s.tri(A[k], A[k + 1], l[k + 1]).tri(A[k], l[k + 1], l[k]);
			}
		}
		A = l;
	}
	return s;
}

/** A point that goes where it is told, late and a little past it. */
export class Late3 {
	readonly at = V();
	private v = V();
	private fresh = true;
	constructor(
		private stiff: number,
		private damp: number,
	) {}
	go(x: number, y: number, z: number, dt: number) {
		if (this.fresh || dt === 0) {
			this.at.set(x, y, z);
			this.v.set(0, 0, 0);
			this.fresh = false;
			return this.at;
		}
		const n = Math.max(1, Math.ceil(dt / 0.009));
		const h = dt / n;
		const c = 2 * Math.sqrt(this.stiff) * this.damp;
		for (let i = 0; i < n; i++) {
			this.v.x += ((x - this.at.x) * this.stiff - this.v.x * c) * h;
			this.v.y += ((y - this.at.y) * this.stiff - this.v.y * c) * h;
			this.v.z += ((z - this.at.z) * this.stiff - this.v.z * c) * h;
			this.at.addScaledVector(this.v, h);
		}
		return this.at;
	}
}

/**
 * All weights as plain 0 to 1, and the cry it gives when it notices somebody or
 * is changed.
 */
export interface Say {
	ice: number;
	wet: number;
	burn: number;
	paper: number;
	iron: number;
	deep: number;
	loud: number;
	kind: number;
	hungry: number;
	huge: number;
	tiny: number;
	cry: number;
}

const FAR = 150;
/**
 * A giant of the small kind. The model is made twice, fine and coarse:
 * `model(1)` and `model(0.45)`. Which one is drawn goes by how many points of
 * the picture it is high.
 */
export abstract class Spirit extends Giant {
	private near_ = true;
	private fine: THREE.BufferGeometry | null = null;
	private rough: THREE.BufferGeometry | null = null;
	private roughGel: THREE.BufferGeometry | null = null;
	private fineGel: THREE.BufferGeometry | null = null;
	private want = true;
	constructor(
		joints: Joint[],
		private model: (q: number) => THREE.BufferGeometry,
		...a: [
			ConstructorParameters<typeof Giant>[2],
			number[],
			number,
			{ width: number; height: number; depth: number },
		]
	) {
		super(joints, model(1), ...a);
	}
	protected ready() {
		super.ready();
		this.wear.whole = true;
		const m = this.p.mesh;
		const far = this.model(0.45);
		const from = far.userData.gel as number | undefined;
		this.fine = m.geometry;
		this.rough = far;
		if (from !== undefined && this.wear.extra.gel) {
			const cut = (a: number, b: number) => {
				const g = new THREE.BufferGeometry();
				for (const [n, x] of Object.entries(far.attributes)) {
					g.setAttribute(n, x);
				}
				g.setIndex(
					new THREE.BufferAttribute(
						(far.index as THREE.BufferAttribute).array.slice(a, b),
						1,
					),
				);
				return g;
			};
			this.rough = cut(0, from);
			this.roughGel = cut(from, (far.index as THREE.BufferAttribute).count);
			this.fineGel = this.wear.extra.gel.geometry;
		}
		const at = V();
		const size = new THREE.Vector2();
		m.onBeforeRender = (r, _s, c) => {
			r.getSize(size);
			const cam = c as THREE.PerspectiveCamera;
			const d = at
				.setFromMatrixPosition(m.matrixWorld)
				.distanceTo(cam.position);
			const px =
				(this.drawn *
					this.tall *
					cam.projectionMatrix.elements[5] *
					size.y *
					0.5) /
				Math.max(0.1, d);
			this.want = px > (this.near_ ? FAR * 0.92 : FAR * 1.08);
		};
	}
	/** How it is being drawn: for measuring. */
	get coarse() {
		return !this.near_;
	}
	update(dt: number) {
		super.update(dt);
		if (!this.fine) {
			return;
		}
		this.near_ = this.want;
		const m = this.p.mesh;
		if (!this.near_ && m.geometry === this.fine) {
			m.geometry = this.rough as THREE.BufferGeometry;
			const f = m.children.find((o) => o.name === "first") as THREE.SkinnedMesh;
			f.geometry = m.geometry;
		} else if (this.near_ && m.geometry === this.fine) {
			const f = m.children.find((o) => o.name === "first") as THREE.SkinnedMesh;
			f.geometry = m.geometry;
		}
		const g = this.wear.extra.gel;
		if (g && this.fineGel) {
			g.geometry = this.near_
				? this.fineGel
				: (this.roughGel as THREE.BufferGeometry);
		}
	}
	/** What has been said of it, in short. */
	protected say(w: Weights): Say {
		const c = clamp;
		const deep = c(w.asleep);
		const cry =
			this.act_ === "notice" || this.act_ === "become" || this.act_ === "strain"
				? smooth(0, 0.16, this.at) *
					(1 - smooth(0.5, 1.3, this.at)) *
					(1 - deep)
				: 0;
		return {
			ice: c(w.ice),
			wet: c(w.wet),
			burn: c(w.burn),
			paper: c(w.paper),
			iron: c(w.iron),
			deep,
			loud: c(w.loud) * (1 - deep),
			kind: c(w.kind) * (1 - deep),
			hungry: c(w.hungry) * (1 - deep),
			huge: c(w.huge * 1.5),
			tiny: c(w.tiny),
			cry,
		};
	}
	/** True once, on the frame when `s` seconds have gone since this was said. */
	protected once(
		a: "noise" | "heart" | "heat" | "body" | "water",
		s: number,
		dt: number,
	) {
		const t = this.since[a];
		return t !== undefined && t >= s && t - dt < s && dt > 0;
	}
}
