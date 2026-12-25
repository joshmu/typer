// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The road as something that carries weight. Every letter is a slab hung
 * between its neighbours, with a pier under one in eleven. A weight on one
 * pulls the next ones down with it; a blow runs along it both ways and dies.
 * Slabs are laid by being dropped: they fall, land with what speed they have,
 * and the road takes the knock. Where the road has been bitten off, the end
 * hangs, more the longer the piece is.
 */
import { G } from "./solver";
export interface Plank {
	/** How far it is below or above where it belongs, and how fast. */
	y: number;
	vy: number;
	/** Lean to the side, radians, and how fast. */
	r: number;
	vr: number;
	/**
	 * Weight on it now, as a share of its own. Set each frame, forgotten after.
	 */
	load: number;
	twist: number;
	/**
	 * Seconds until it is let go; and whether it is still in the air. Until then
	 * it is not there at all, if it is `fresh`.
	 */
	wait: number;
	fresh: boolean;
	up: boolean;
	/**
	 * On its way up out of the ground, shouldered by a back that is rising under
	 * it.
	 */
	rise?: boolean;
	pier: boolean;
	half: number;
	/**
	 * Where it belongs, and how fast that is moving: a road on a rising back is
	 * thrown by it.
	 */
	base: number;
	vb: number;
}
export const plank = (
	o: {
		pier?: boolean;
		from?: number;
		wait?: number;
		half?: number;
		v?: number;
	} = {},
): Plank => ({
	y: o.from ?? 0,
	vy: -(o.v ?? 0),
	fresh: true,
	r: 0,
	vr: 0,
	load: 0,
	twist: 0,
	wait: o.wait ?? 0,
	up: (o.from ?? 0) > 0,
	pier: !!o.pier,
	half: o.half ?? 0.3,
	base: Number.NaN,
	vb: 0,
});
/**
 * What it lies on has moved. When that stops short, the slab goes on: it is
 * thrown, a little, and comes down again. The bars in it keep it from going
 * far.
 */
export function carried(p: Plank, base: number, dt: number) {
	if (!(Math.abs(base - p.base) < 1.6) || dt <= 0) {
		p.base = base;
		p.vb = 0;
		return;
	}
	const v = (base - p.base) / dt;
	const dv = v - p.vb;
	p.base = base;
	p.vb = v;
	if (p.wait > 0) {
		return;
	}
	if (p.up) {
		p.vy = Math.min(4, p.vy - dv * 0.2);
		return;
	}
	if (dv < -0.25) {
		p.vy = Math.min(3, p.vy - dv * 0.2);
		if (p.vy > 0.8 && p.y > -0.05) {
			p.up = true;
			p.fresh = false;
		}
	} else if (dv > 0.1) {
		p.vy -= dv * 0.05;
	}
}
/**
 * Instead of being dropped it comes up from below, a hand above its place, and
 * settles.
 */
export function shoulder(p: Plank, wait: number) {
	p.rise = true;
	p.up = true;
	p.y = -1.7;
	p.vy = Math.sqrt(2 * G * 2.0);
	p.wait = wait;
}
const SUB = 4;
const JOIN = 2300;
const BED = 74;
const PIER = 1500;
const JOIN_R = 1500;
const BED_R = 150;
export class Deck {
	/** The slabs in order, first the one nearest the end. */
	row: Plank[] = [];
	/**
	 * Slabs that stand by themselves: the rows of a choice. They fall and land
	 * and nothing more.
	 */
	aside: Plank[] = [];
	/** Whether something has been bitten off in front of the first one. */
	torn = false;
	/** Told when a slab lands: which, and how fast. */
	landed: (i: number, v: number) => void = () => {};
	/** How far the road is from still, for skipping it. */
	stir = 0;
	deepest = 0;
	step(dt: number) {
		for (const p of this.aside) {
			if (p.wait > 0) {
				p.wait -= dt;
				continue;
			}
			if (p.up || p.y || p.vy) {
				for (let s = 0; s < SUB; s++) {
					const h = dt / SUB;
					if (p.up) {
						p.vy -= G * h;
						p.y += p.vy * h;
						if (p.y <= 0) {
							p.y = 0;
							p.up = false;
							p.vy *= 0.1;
						}
					} else {
						p.vy = (p.vy - 420 * p.y * h) * Math.exp(-9 * h);
						p.y += p.vy * h;
						if (Math.abs(p.y) + Math.abs(p.vy) < 1e-3) {
							p.y = p.vy = 0;
						}
					}
				}
			}
		}
		const { row } = this;
		const n = row.length;
		if (!n) {
			return;
		}
		const h = dt / SUB;
		let first = 0;
		while (first < n && !row[first].pier) {
			first++;
		}
		const hang = this.torn ? Math.min(first, 9) : 0;
		let stir = 0;
		for (let s = 0; s < SUB; s++) {
			const drag = Math.exp(-3.4 * h);
			const dragR = Math.exp(-5 * h);
			for (let i = 0; i < n; i++) {
				const p = row[i];
				if (p.up) {
					if (p.wait > 0) {
						p.wait -= h;
						continue;
					}
					p.vy -= G * h;
					p.y += p.vy * h;
					if (p.rise) {
						if (p.y >= 0) {
							p.rise = false;
						} else {
							if (p.vy < 1) {
								p.vy = 1;
							}
							continue;
						}
					}
					if (p.y <= 0) {
						const v = -p.vy;
						p.up = false;
						p.y = 0;
						/*
						 * one stiff knock: most of it goes into the road, a little comes
						 * back
						 */
						p.vy = -v * 0.13;
						p.vr += (i % 2 ? 0.05 : -0.05) * v;
						if (row[i - 1] && !row[i - 1].up) {
							row[i - 1].vy -= v * 0.05;
						}
						if (row[i + 1] && !row[i + 1].up) {
							row[i + 1].vy -= v * 0.05;
						}
						this.landed(i, v);
					}
					continue;
				}
				const a = row[i - 1];
				const b = row[i + 1];
				const ya = a && !a.up ? a.y : p.y;
				const yb = b && !b.up ? b.y : p.y;
				const loose = i < hang;
				let f =
					JOIN * (ya + yb - 2 * p.y) -
					(p.pier ? PIER : loose ? BED * 0.25 : BED) * p.y -
					p.load * G;
				if (loose) {
					f -= G * (0.55 + 0.22 * (hang - i));
				}
				if (p.y > 0) {
					f -= 260 * p.y;
				}
				p.vy = (p.vy + f * h) * drag;
				const ra = a && !a.up ? a.r : p.r;
				const rb = b && !b.up ? b.r : p.r;
				p.vr =
					(p.vr +
						(JOIN_R * (ra + rb - 2 * p.r) -
							(p.pier ? BED_R * 6 : loose ? BED_R * 0.35 : BED_R) * p.r +
							p.twist * G) *
							h) *
					dragR;
			}
			for (let i = 0; i < n; i++) {
				const p = row[i];
				if (p.up) {
					continue;
				}
				p.y += p.vy * h;
				p.r += p.vr * h;
				if (p.y < -1.1) {
					p.y = -1.1;
					p.vy *= -0.2;
				}
			}
		}
		for (let i = 0; i < n; i++) {
			const p = row[i];
			p.load = p.twist = 0;
			stir = Math.max(stir, Math.abs(p.vy), p.up ? 1 : 0, Math.abs(p.vr));
			if (!p.up) {
				this.deepest = Math.min(this.deepest, p.y);
			}
		}
		this.stir = stir;
	}
	/**
	 * Something comes down on slab i with this much push (speed, for a slab's own
	 * weight), `off` to the side of its middle.
	 */
	knock(i: number, v: number, off = 0) {
		for (let k = -2; k <= 2; k++) {
			const p = this.row[i + k];
			if (!p || p.up) {
				continue;
			}
			const w = k === 0 ? 1 : Math.abs(k) === 1 ? 0.6 : 0.25;
			p.vy -= v * w;
			p.vr += off * v * w;
		}
	}
	/** A weight resting there, in slabs' worth, shared by three. */
	weigh(i: number, w: number, off = 0) {
		for (let k = -1; k <= 1; k++) {
			const p = this.row[i + k];
			if (!p) {
				continue;
			}
			const q = k ? 0.27 : 0.46;
			p.load += w * q;
			p.twist += w * q * off;
		}
	}
}
