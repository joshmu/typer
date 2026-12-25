// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Staging: one giant, one light, one line. From the moment somebody large has
 * to be read about until he has been passed, the picture is his: the word's
 * light stands exactly behind him and nowhere else, whatever the place has
 * standing round him is gone, the camera is the plain one of `shots.ts`, and a
 * place may only bend the light and keep its own colours. Between two of these
 * the place has the picture back. `k` is how far that is so, 0 to 1. What is
 * light in it goes into the air through `Flavours.apply`, what stands in the
 * way is taken out by `Country.quiet`.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import { flat } from "../../scene/cast";
import { AIR, AIR_DATA } from "../road/light";
import { type Mood, REST } from "./flavours/types";
import type { Stage, Thing } from "./stage";

/**
 * Every word burns in a shape of its own: number, and how large beside whoever
 * stands before it. The shapes are drawn in `blazeShape`, `../road/light.ts`.
 */
const SHAPES: Record<string, readonly [shape: number, big: number]> = {
	size1: [0, 1],
	noise1: [0, 1],
	"size-1": [1, 1.5],
	heat1: [2, 1.25],
	"heat-1": [3, 1.3],
	"noise-1": [4, 1.35],
	"heart-1": [5, 1.25],
	body1: [6, 1.15],
	"body-1": [7, 1.2],
	water1: [8, 1.15],
	"water-1": [9, 1.2],
	heart1: [10, 1.2],
};
/**
 * What a place keeps of its own while somebody stands in its light: the rest is
 * as in the field.
 */
const KEEP: Record<string, Partial<Mood>> = {
	winter: { sky: 0.48, mist: 0.52, fill: 0.6, sun: 0.8 },
	library: { sky: 0.7, mist: 0.62, fill: 0.7 },
	valley: { sky: 0.46, mist: 0.5, near: 0.6, far: 0.6 },
	harbour: { sky: 0.62, mist: 0.6, near: 0.35, far: 0.42, fill: 0.7 },
	mirror: {
		sky: 0.92,
		mist: 0.8,
		twin: 0.72,
		sun: 0.6,
		fill: 0.36,
		shadeK: 0.8,
		shadeR: 0.2,
		shadeG: 0.14,
		shadeB: 0.24,
	},
	nursery: {
		sky: 0.34,
		mist: 0.3,
		fill: 0.42,
		sun: 0.7,
		lampK: 0.4,
		dark: 0.6,
	},
	circus: {
		sky: 0.42,
		mist: 0.46,
		fill: 0.55,
		sun: 0.9,
		upK: 0.4,
		upR: 1,
		upG: 0.15,
		upB: 0.06,
		upTo: 7,
	},
};
/**
 * How a place bends it: split by water, hung from a lamp, burning up from
 * below.
 */
const BENDS: Record<string, readonly [number, number, number]> = {
	mirror: [1, 0, 0],
	nursery: [0, 1, 0],
	circus: [0, 0, 1],
};
const V = new THREE.Vector3();
const BOX = new THREE.Vector3();
export class Staging {
	k = 0;
	/** Whose picture it is. */
	who: Thing | null = null;
	/** Where he stands. */
	private at: { x: number; z: number } | null = null;
	private sinceN = 0;
	private bend = [0, 0, 0];
	private pale = 0;
	constructor(private s: Stage) {}
	reset() {
		this.k = 0;
		this.who = this.large = null;
		this.bend = [0, 0, 0];
	}
	/** Large enough to have the picture to himself, and still in it. */
	private fits(t: Thing | "end" | null | undefined, behind = 7): t is Thing {
		const s = this.s;
		if (
			!t ||
			t === "end" ||
			t.gone ||
			t.far ||
			t.swell ||
			t.rides ||
			flat(t.noun) ||
			t.h < 1.5 ||
			!s.things.includes(t)
		) {
			return false;
		}
		const u = s.track.uAt(s.shownS);
		return t.u + Math.min(t.back, 6) > u - behind && t.u - t.front < u + 40;
	}
	private seen(t: Thing) {
		const c = this.s.camera;
		const p = t.body.root.position;
		V.set(p.x, p.y + t.h * 0.5, p.z).applyMatrix4(c.matrixWorldInverse);
		const d = -V.z;
		if (d < 1) {
			return false;
		}
		const w = Math.tan((c.fov * Math.PI) / 360) * c.aspect * d;
		return Math.abs(V.x) < w + Math.max(t.front, t.back) * 0.3;
	}
	/**
	 * Whoever is by far the largest thing in the picture, whether he is still to
	 * come or has been passed: for as long as that is so there is light behind
	 * him, or he is only something dark.
	 */
	private large: Thing | null = null;
	big(): Thing | null {
		const s = this.s;
		const c = s.camera;
		const tv = Math.tan((c.fov * Math.PI) / 360);
		let best: Thing | null = null;
		let top = 0;
		for (const t of s.things) {
			if (t.gone || t.far || t.swell || t.rides || flat(t.noun) || t.h < 1.5) {
				continue;
			}
			const p = t.body.root.position;
			V.set(p.x, p.y + t.h * 0.5, p.z).applyMatrix4(c.matrixWorldInverse);
			const d = -V.z;
			if (d < 2) {
				continue;
			}
			const w = (Math.max(t.front, t.back) * 0.8) / (d * tv * c.aspect);
			const h = t.h / (2 * d * tv);
			const x = Math.abs(V.x / (d * tv * c.aspect));
			const y = Math.abs(V.y / (d * tv));
			if (x > 1 + w * 0.4 || y > 1 + h * 0.5) {
				continue;
			}
			const k = h * (t === this.large ? 1.35 : 1);
			if (k > top) {
				top = k;
				best = t;
			}
		}
		this.large = top > 0.34 ? best : null;
		return this.large;
	}
	/** `said` is whom the last word was about, while it burns. */
	update(
		dt: number,
		said: Thing | "end" | null,
		calm: boolean,
		across: THREE.Vector3 | null,
		cross: State | null = null,
	) {
		const s = this.s;
		const f = s.framing;
		let who: Thing | null = null;
		if (f.box && !s.over) {
			who = f.star?.thing ?? null;
			if (who) {
				across = null;
			} else {
				this.at = BOX.set(f.box.x, f.box.y, f.box.z);
				this.who = null;
				across = this.at as THREE.Vector3;
			}
		} else if (across) {
			this.at = across;
			this.who = null;
		} else if (!s.over && !s.elsewhere && !/break/.test(s.now?.move ?? "")) {
			/*
			 * whoever was just spoken of, until it has been seen what that did; then
			 * whoever is to be spoken of next; and nobody who is out of the picture
			 */
			const was = this.fits(said, 17) && this.seen(said) ? said : null;
			const showing = !!s.shown && s.clock < s.shown.until;
			if (was && showing) {
				who = was;
			} else if (s.gap) {
				for (const t of s.gap.abouts) {
					if (this.fits(t, 14) && t.u < s.track.uAt(s.shownS) + 34) {
						who = t;
						break;
					}
				}
			}
			if (!who) {
				who = was ?? this.big();
			}
		}
		void cross;
		this.sinceN += dt;
		{
			/* ice, paper and fire are light themselves */
			const w = who as Thing | null;
			const st = w?.state ?? cross;
			void st;
			const to = 0;
			/*
			 * whatever has been said of him he is dark, and what he burns with is
			 * behind him (`bodies/heavy.ts`)
			 */
			this.pale += (to - this.pale) * Math.min(1, dt * 5);
		}
		if (who && f.box) {
			this.who = who;
			this.at = f.box;
		}
		const to = who || across ? 1 : 0;
		this.k += (to - this.k) * (1 - Math.exp(-dt * (to ? (calm ? 2 : 6) : 1.4)));
		if (this.k < 0.002) {
			this.k = 0;
			this.who = this.at = null;
		}
	}
	/** Whether the camera is his too. */
	get on() {
		return this.k > 0.4 && !!this.at;
	}
	/** The place gives way. */
	mood(m: Mood, place: string) {
		const { k } = this;
		if (!k) {
			return;
		}
		const keep = KEEP[place] ?? {};
		for (const q of Object.keys(REST) as (keyof Mood)[]) {
			m[q] += ((keep[q] ?? REST[q]) - m[q]) * k;
		}
	}
	/**
	 * How far a word has broken out of the plain round light that stood there
	 * before it, 0 to 1: it comes up as that, and tears into its own shape on the
	 * way.
	 */
	private broke = { word: "", t: 9 };
	private left = 0;
	private breaks(word: string, dt: number) {
		const b = this.broke;
		if (word !== b.word) {
			b.word = word;
			b.t = word ? 0 : 9;
		}
		b.t += dt;
		const calm = this.s.director.swing < 1;
		/* and the plain light goes out, it is not switched off */
		this.left = word
			? this.left * Math.exp(-dt * (calm ? 1.1 : 9))
			: this.at
				? this.k
				: 0;
		if (word && this.left > 0.01) {
			AIR_DATA[61] = Math.max(AIR_DATA[61], this.left);
		}
		const [from, long] = calm ? [0.4, 2.4] : [0.3, 0.85];
		const k = Math.max(0, Math.min(1, (b.t - from) / long));
		return k * k * (3 - 2 * k);
	}
	/**
	 * Written after everything else: the shape of the word, and how it is bent
	 * here.
	 */
	write(word: string, live: boolean, place: string, floor: number, dt: number) {
		const [shape, big] = (live && SHAPES[word]) || [0, 1];
		const b = BENDS[place] ?? [0, 0, 0];
		for (let i = 0; i < 3; i++) {
			this.bend[i] += (b[i] * this.k - this.bend[i]) * Math.min(1, dt * 8);
		}
		AIR[61].set(
			live ? shape : 0,
			this.k,
			this.breaks(live ? word : "", dt),
			floor,
		);
		if (!live && this.at) {
			/*
			 * before anything has been said of him he stands before the plain light
			 * of the place: one pale round, with an edge
			 */
			const { low } = this.s.country.light;
			const k = this.k;
			const D = AIR_DATA;
			const c = [low.r, low.g, low.b];
			const top = Math.max(...c, 0.01);
			for (let i = 0; i < 3; i++) {
				D[24 + i] += (Math.min(1, (c[i] / top) * 0.96) - D[24 + i]) * k;
				D[36 + i] += (Math.min(1, 0.35 + (c[i] / top) * 0.75) - D[36 + i]) * k;
			}
			D[27] += (1.0 - D[27]) * k;
			D[40] += (1.05 - D[40]) * k;
			D[61] = Math.max(D[61], k);
		}
		AIR[62].set(this.bend[0], this.bend[1], this.bend[2], this.pale);
		return (1 + (big - 1) * this.k) * (1 + 0.45 * this.pale * this.k);
	}
	/**
	 * What of the place may not stand there now: anything tall this side of the
	 * light, unless it is behind the reader.
	 */
	inTheWay(eye: THREE.Vector3, nx: number, nz: number, behind: number) {
		const { boss } = this.s.framing;
		const w = boss ? boss.body.root.position : this.at;
		if (!w || (!boss && this.k < 0.35)) {
			return null;
		}
		const deep =
			(boss ? 60 : 0) +
			(w.x - eye.x) * nx +
			(w.z - eye.z) * nz +
			behind +
			1.5 +
			(/winter/.test(this.s.country.lit)
				? 110
				: /nursery/.test(this.s.country.lit)
					? 70
					: /mirror|circus|library/.test(this.s.country.lit)
						? 40
						: 0);
		/*
		 * and no arch stands across the light, and no tooth hangs in it: beside it
		 * they may
		 */
		const wx = (w.x - eye.x) * nz - (w.z - eye.z) * nx;
		const wd = Math.max(1, (w.x - eye.x) * nx + (w.z - eye.z) * nz);
		const open = /valley|circus|nursery|harbour/.test(this.s.country.lit);
		const wide = /harbour/.test(this.s.country.lit) ? 0.8 : 0.42;
		return (p: THREE.Vector3) => {
			V.subVectors(p, eye);
			const d = V.x * nx + V.z * nz;
			if (d <= -2) {
				return false;
			}
			if (d < deep) {
				return true;
			}
			return open && Math.abs((V.x * nz - V.z * nx) / d - wx / wd) < wide;
		};
	}
}
