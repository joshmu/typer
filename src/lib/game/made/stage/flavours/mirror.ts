// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The mirror. The picture twice, and not quite the same: what a word lights
 * above the water in its own colour, the water shows a moment later in the
 * colour of the opposite word.
 */
import * as THREE from "three";
import { LOOK } from "../look";
import { ease, type Flavour, lerp } from "./types";

const at = { at: new THREE.Vector3(), size: 14, behind: 30 };
const C = new THREE.Color();
const mirror: Flavour = {
	id: "mirror",
	views: ["half and half", "from high above the water"],
	fuel: (f) => ({
		takes: f.takes ? 0.0 : undefined,
		size: Math.min(1.25, f.size),
		rag: f.rag * 0.5,
	}),
	frame(w, m) {
		const { word: q, calm } = w;
		const t = q.t;
		const on = q.live;
		m.took = 0;
		m.low = 0.25;
		m.red = 0.95;
		m.patch = 0.4;
		m.sun = on ? 0.8 : 0.72;
		m.fill = on ? 0.75 : 0.9;
		const dim = on
			? (calm ? ease(0, 1, t) : ease(0, 0.2, t)) * (1 - 0.5 * ease(4, 8, t))
			: 0;
		m.sky = lerp(0.84, 0.76, dim);
		m.mist = lerp(0.84, 0.78, dim);
		/*
		 * the sky above goes to the word, the sky below to its opposite, and the
		 * line between them stays where it is
		 */
		m.skyK = on
			? 0.22 *
				(calm ? ease(0.1, 1.8, t) : ease(0.18, 0.5, t)) *
				(1 - 0.75 * ease(3.6, 7, t))
			: 0;
		m.body = 0.5;
		if (on) {
			at.at.copy(w.me).addScaledVector(w.n, 58).addScaledVector(w.r, 21);
			at.size = Math.max(19, Math.min(30, w.size * 3.0));
			at.at.y = w.floor + at.size * 0.22;
			/*
			 * half of it stands out of the water and the other half is the water's:
			 * one burst, twice
			 */
			at.behind = 30;
			w.bankAt = at;
		}
		m.bank = on ? (calm ? ease(0.1, 1.6, t) : ease(0.18, 0.34, t)) : 0.2;
		const o = LOOK.fuel[`${q.axis}${-q.dir}`] ?? LOOK.fuel.idle;
		C.setHex(o.hue, THREE.LinearSRGBColorSpace);
		m.twinR = C.r;
		m.twinG = C.g;
		m.twinB = C.b;
		m.twin = on ? (calm ? ease(0.8, 2.6, t) : ease(0.62, 0.78, t)) : 0.2;
		if (!on) {
			m.twinR = 0.98;
			m.twinG = 0.8;
			m.twinB = 0.74;
		}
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
				low: -0.1,
				safe: [s.safe[0], s.safe[1], -0.8, 0.86],
			};
		}
		return {
			...s,
			elev: s.elev - 0.06,
			fov: Math.max(s.fov, 42),
			lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, 42)),
			low: 0.06,
			safe: [s.safe[0], s.safe[1], -0.62, s.safe[3]],
		};
	},
};
export default mirror;
