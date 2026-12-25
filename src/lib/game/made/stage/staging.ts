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
import { AIR } from "../road/light";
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
	mirror: {
		sky: 0.5,
		mist: 0.5,
		twin: 0.5,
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
		upK: 0.5,
		upR: 1,
		upG: 0.36,
		upB: 0.07,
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
		this.who = null;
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
	/** `said` is whom the last word was about, while it burns. */
	update(
		dt: number,
		said: Thing | "end" | null,
		calm: boolean,
		across: THREE.Vector3 | null,
		cross: State | null = null,
	) {
		const s = this.s;
		let who: Thing | null = null;
		if (across) {
			this.at = across;
			this.who = null;
		} else if (
			!s.over &&
			!s.elsewhere &&
			!/climb|break/.test(s.now?.move ?? "")
		) {
			if (this.fits(said, 17)) {
				who = said;
			} else if (s.gap) {
				for (const t of s.gap.abouts) {
					if (this.fits(t, 14) && t.u < s.track.uAt(s.shownS) + 34) {
						who = t;
						break;
					}
				}
			}
		}
		this.sinceN += dt;
		{
			/* ice, paper and fire are light themselves */
			const w = who as Thing | null;
			const st = w?.state ?? cross;
			const to =
				st &&
				(st.heat <= -1 || st.heat >= 1 || st.body < 0 || w?.noun === "moon")
					? 1
					: 0;
			this.pale += (to - this.pale) * Math.min(1, dt * 5);
		}
		if (who) {
			this.who = who;
			this.at = who;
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
	 * Written after everything else: the shape of the word, and how it is bent
	 * here.
	 */
	write(word: string, live: boolean, place: string, floor: number, dt: number) {
		const [shape, big] = (live && SHAPES[word]) || [0, 1];
		const b = BENDS[place] ?? [0, 0, 0];
		for (let i = 0; i < 3; i++) {
			this.bend[i] += (b[i] * this.k - this.bend[i]) * Math.min(1, dt * 8);
		}
		AIR[61].set(live ? shape : 0, 0, 0, floor);
		AIR[62].set(this.bend[0], this.bend[1], this.bend[2], this.pale);
		return 1 + (big - 1) * this.k;
	}
	/**
	 * What of the place may not stand there now: anything tall this side of the
	 * light, unless it is behind the reader.
	 */
	inTheWay(eye: THREE.Vector3, nx: number, nz: number, behind: number) {
		const w = this.at;
		if (!w || this.k < 0.35) {
			return null;
		}
		const deep =
			(w.x - eye.x) * nx +
			(w.z - eye.z) * nz +
			behind +
			1.5 +
			(/mirror|circus/.test(this.s.view.place) ? 40 : 0);
		return (p: THREE.Vector3) => {
			V.subVectors(p, eye);
			const d = V.x * nx + V.z * nz;
			return d > -2 && d < deep;
		};
	}
}
