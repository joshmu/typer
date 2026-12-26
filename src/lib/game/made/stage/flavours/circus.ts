// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The circus. Footlights: the only light is fire, low down on the reader's side
 * and in the pit, and it throws whoever stands before it up on to the far
 * seats, sixty metres high. A word does not change the light, it changes the
 * fuel: the fires go over to its colour one ring after the other, from the pit
 * up. The jaw shuts on a beat.
 */
import * as THREE from "three";
import { AIR_DATA } from "../../road/light";
import { clamp, ease, type Flavour, lerp } from "./types";

/** Fire on smoke. */
const EMBER = [0.5, 0.14, 0.09];
const LIME = [0.93, 0.91, 0.74] as const;

const V = new THREE.Vector3();
const shade = {
	at: new THREE.Vector3(),
	to: new THREE.Vector3(),
	fov: 104,
	far: 190,
};
/** Seconds between two bites. */
const BEAT = 3.4;
/* red, because orange is the rider's and the next letter's */
const FIRE = [1, 0.17, 0.07] as const;
export const biteAt = (clock: number) => {
	const q = (clock % BEAT) / BEAT;
	return q < 0.7
		? 0.1 * ease(0.45, 0.7, q) * (1 - ease(0.66, 0.7, q)) - 0.0
		: ease(0.7, 0.76, q) * (1 - ease(0.8, 1, q));
};
const circus: Flavour = {
	id: "circus",
	views: ["from the pit side, up at the jaw", "from the high seats"],
	fuel: (f) => ({
		takes: undefined,
		size: f.size * 1.3,
		wide: Math.max(2.2, f.wide),
		beams: 0,
	}),
	frame(w, m, dt) {
		const { word: q, calm } = w;
		const t = q.t;
		const on = q.live;
		const c = w.clock;
		const lick =
			0.86 + 0.09 * Math.sin(c * 7.1) + 0.05 * Math.sin(c * 17.3 + 1);
		w.bite = calm ? 0 : biteAt(c);
		const catches = on ? (calm ? ease(0, 1.4, t) : ease(0.22, 0.34, t)) : 1;
		const gulp = on && !calm && t < 0.22 ? 0.25 : 1;
		const flare = on
			? 1 + (calm ? 0.2 : 0.9) * ease(0.22, 0.32, t) * (1 - ease(0.5, 2.2, t))
			: 1;
		shade.at
			.copy(w.me)
			.addScaledVector(w.n, -3.4)
			.addScaledVector(w.r, 0.4 + 0.5 * Math.sin(c * 1.7));
		shade.at.y = w.me.y + 0.1 + 0.1 * lick;
		shade.to.copy(shade.at).addScaledVector(w.n, 40).addScaledVector(w.r, 9);
		shade.to.y += 17;
		w.shade = shade;
		w.sunFrom = null;
		m.sun = 0.62 * lick * gulp * flare;
		m.fill = 0.34 * gulp;
		m.took = 0;
		m.low = 0.1;
		m.sky = 0.6;
		m.mist = 0.62 * gulp * (1 + 0.25 * (flare - 1));
		m.red = 0.9;
		m.bank = on ? 0.55 * catches : 0.5;
		m.keep = 0;
		m.patch = 0.75;
		m.body = 0.22;
		m.ansGo = on ? 4 + 108 * (calm ? ease(0, 2.4, t) : ease(0.22, 0.95, t)) : 0;
		m.ansK = on ? 1.1 * catches * (0.9 + 0.1 * lick) : 0;
		m.ansR = q.hue.r;
		m.ansG = q.hue.g;
		m.ansB = q.hue.b;
		w.ansAt
			.copy(w.at)
			.addScaledVector(w.n, 18)
			.setY(w.me.y - 14);
		m.tintK = on ? 0.95 : 0.7;
		const h = on ? [q.hue.r ** 2, q.hue.g ** 2, q.hue.b ** 2] : FIRE;
		const k = on ? catches : 1;
		m.tintR = lerp(FIRE[0], h[0], k);
		m.tintG = lerp(FIRE[1], h[1], k);
		m.tintB = lerp(FIRE[2], h[2], k);
		m.upK = 0.9 * lick * gulp * flare;
		m.upR = m.tintR;
		m.upG = m.tintG;
		m.upB = m.tintB;
		m.upTo = 9;
		w.floor = w.me.y - 4;
		void V;
		void clamp;
		/*
		 * what is behind whoever this is about is only the smoke of the pit, lit
		 * from under: low, torn and warm, so that they stand dark against it, and a
		 * pale edge of light picks them out
		 */
		const D = AIR_DATA;
		const c0 = on ? [q.hue.r, q.hue.g, q.hue.b] : EMBER;
		const kk = on ? catches : 1;
		for (let i = 0; i < 3; i++) {
			const v = lerp(EMBER[i], c0[i] * 0.8, kk);
			D[24 + i] = v;
			D[36 + i] = Math.min(1, v * 1.22 + 0.04);
			D[52 + i] = LIME[i];
		}
		D[55] = 1.7;
		D[1] -= D[3] * 0.42;
		D[3] = Math.max(D[3], 5) * 1.1;
		D[27] = 0.8 * (on ? 0.4 + 0.6 * catches : 0.85);
		D[40] = 2.5;
		D[41] = 0.62;
		D[42] = 0;
		D[43] = 0;
		D[60] = 0.25;
		D[61] = 0;
		m.bank = 1;
		/*
		 * and the place itself is hauled about behind him like the flats of a
		 * stage: the mouth; the pit, open to a cold night; the stands, close
		 */
		w.stage.country.set(
			calm ? 0 : Math.floor(Math.max(0, w.stage.sinceHere - 9) / 13.5) % 3,
		);
	},
	camera(s, _w, view) {
		if (s.id === "lost" || s.id === "won") {
			return s;
		}
		if (view === 1) {
			return {
				...s,
				elev: s.elev + 0.34,
				fov: Math.max(s.fov, 38),
				lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, 36)),
				low: 0.0,
				safe: [s.safe[0], s.safe[1], -0.8, 0.86],
			};
		}
		return {
			...s,
			elev: s.elev - 0.17,
			fov: Math.max(s.fov, 46),
			lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, 46)),
			low: -0.64,
			safe: [s.safe[0], s.safe[1], -0.88, s.safe[3]],
		};
	},
};
export default circus;
