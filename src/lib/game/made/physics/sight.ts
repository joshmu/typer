// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What is loose never comes between the lens and the rider, or the letters that
 * are next.
 * The view of them is walled in: a slab may go behind them, stay behind him, or
 * fall away under the words, and the walls go along with the lens. It is held
 * for every piece there is, whatever threw it.
 */
import * as THREE from "three";

/**
 * How far off the edge of what has to be seen the walls stand, in the world.
 */
const ROOM = 0.3;
/**
 * The nearest to the lens a piece may be, against how far off he is: nearer
 * than this it fills the picture.
 */
const NEAREST = 0.6;
/** A wall moves nothing further than this in a frame. */
const MOST = 0.45;
const P = new THREE.Vector3();
const N = new THREE.Vector3();

export class Sight {
	/** Half the picture for a unit of distance, and a little over. */
	private half = 1;
	/**
	 * Of the picture, for a unit of distance: how far to the left and right it is
	 * kept clear, and a line under it all.
	 */
	private xl = 0;
	private xr = 0;
	private a = 0;
	private b = 0;
	/** How far off they are, along the picture. */
	private d0 = 1;
	private k = 0;
	private on = false;
	private view = new THREE.Matrix4();
	private back = new THREE.Matrix3();
	private seen: [number, number, number][] = [];
	/**
	 * Begin a frame: the picture is this lens's, and nothing has to be seen yet.
	 */
	look(camera: THREE.PerspectiveCamera) {
		this.half = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * 1.1;
		this.view.copy(camera.matrixWorldInverse);
		this.back.setFromMatrix4(camera.matrixWorld);
		this.seen.length = 0;
		this.on = false;
	}
	/** This has to be seen, and so much round it. */
	keep(p: THREE.Vector3, r: number) {
		P.copy(p).applyMatrix4(this.view);
		const d = -P.z;
		if (d > 1) {
			this.seen.push(
				[P.x / d, P.y / d, d],
				[(P.x - r) / d, (P.y - r) / d, d],
				[(P.x + r) / d, (P.y - r) / d, d],
			);
		}
	}
	/** Build the walls. */
	wall() {
		const s = this.seen;
		if (s.length < 3) {
			return;
		}
		let l = s[0];
		let r = s[0];
		for (const q of s) {
			if (q[0] < l[0]) {
				l = q;
			}
			if (q[0] > r[0]) {
				r = q;
			}
		}
		const wide = r[0] - l[0];
		this.xl = l[0] - ROOM / l[2];
		this.xr = r[0] + ROOM / r[2];
		this.k = wide > 0.05 ? (r[2] - l[2]) / wide : 0;
		this.d0 = 1e9;
		for (const q of s) {
			this.d0 = Math.min(this.d0, q[2] - this.k * q[0]);
		}
		/* the line as the words run, let down until all is over it */
		this.b =
			wide > 0.05 ? Math.max(-0.6, Math.min(0.6, (r[1] - l[1]) / wide)) : 0;
		this.a = 1e9;
		for (const q of s) {
			this.a = Math.min(this.a, q[1] - this.b * q[0] - ROOM / q[2]);
		}
		this.on = true;
	}
	/**
	 * Which way out of the view is the shortest for these corners, and how far.
	 * The way is in `out`, in the world. 0: it is not in it.
	 */
	shut(v: ArrayLike<number>, n: number, out: THREE.Vector3): number {
		if (!this.on) {
			return 0;
		}
		const { xl, xr, a, b, d0, k } = this;
		const gl = Math.hypot(1, xl);
		const gb = Math.hypot(1, a, b);
		let left = -1e9;
		let right = -1e9;
		let down = -1e9;
		let back = -1e9;
		let near = 1e9;
		let mid = 0;
		let side = 1e9;
		for (let i = 0; i < n; i++) {
			P.set(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]).applyMatrix4(this.view);
			const { x, y } = P;
			const d = -P.z;
			mid += d / n;
			near = Math.min(near, d);
			side = Math.min(side, Math.abs(x) - this.half * d);
			left = Math.max(left, (x - xl * d) / gl);
			right = Math.max(right, xr * d - x);
			down = Math.max(down, (y - a * d - b * x) / gb);
			back = Math.max(
				back,
				d0 + k * Math.max(xl, Math.min(xr, x / Math.max(d, 0.1))) - d,
			);
		}
		if (mid < 0.1 || down <= 0 || side > 0) {
			return 0;
		}
		const before = left > 0 && right > 0 && back > 0;
		/* and nowhere in the picture may it come so near that it fills it */
		const close = NEAREST * (d0 + k * xl) - near;
		if (!before && close <= 0) {
			return 0;
		}
		let by = down;
		N.set(b, -1, -a);
		if (before) {
			if (left < by) {
				by = left;
				N.set(-1, 0, -xl);
			}
			if (back < by) {
				by = back;
				N.set(0, 0, -1);
			}
		} else if (close < by) {
			by = close;
			N.set(0, 0, -1);
		}
		out.copy(N.normalize()).applyMatrix3(this.back);
		return Math.min(by, MOST);
	}
}
