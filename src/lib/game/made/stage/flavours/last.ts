// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The last page. The full stop has put out the sun, and there is only what gets
 * round it. A word cannot light anything here: it goes to the end, and the ring
 * takes its colour. Things are black with one bright edge, on the side of the
 * stop.
 */
import * as THREE from "three";
import { ease, type Flavour, flash, lerp } from "./types";

const V = new THREE.Vector3();
const BONE = [0.97, 0.94, 0.87] as const;
const last: Flavour = {
	id: "last",
	views: ["facing the stop", "along the edge"],
	fuel: () => ({ takes: undefined }),
	frame(w, m) {
		const { word: q, calm } = w;
		const t = q.t;
		const on = q.live;
		const c = w.clock; /* the word has to get there first */
		const arrive = on ? (calm ? ease(0.4, 2.2, t) : ease(0.55, 0.72, t)) : 0;
		const burst = on
			? calm
				? 0.5 * ease(0.4, 2.2, t) * (1 - ease(2.6, 6, t))
				: ease(0.55, 0.75, t) * (1 - ease(1.0, 4.5, t))
			: 0;
		m.corona = 0.2 + 0.03 * Math.sin(c * 0.9) + 0.95 * burst + 0.25 * arrive;
		m.coronaR = lerp(BONE[0], q.hue.r, arrive);
		m.coronaG = lerp(BONE[1], q.hue.g, arrive);
		m.coronaB = lerp(BONE[2], q.hue.b, arrive);
		m.bank = 0;
		m.took = 0;
		m.low = 0;
		m.patch = 0.5;
		m.red = 0.8;
		m.sky = 0.55;
		m.mist = 0.5 + 0.5 * burst;
		m.fill = 0.16 + 0.1 * arrive;
		m.sun = 0.55 + 1.6 * burst + 0.2 * arrive;
		m.tintK = 1;
		m.tintR = lerp(1, q.hue.r ** 2 * 1.2, arrive * 0.9);
		m.tintG = lerp(0.93, q.hue.g ** 2 * 1.2, arrive * 0.9);
		m.tintB = lerp(0.8, q.hue.b ** 2 * 1.2, arrive * 0.9);
		void flash;
		{
			/* the page is clear again: nothing is in the way of the light any more */
			const f = w.stage.finale;
			if (f) {
				const l = f.light;
				m.sky = lerp(m.sky, 1, l);
				m.mist = lerp(m.mist, 1, l);
				m.fill = lerp(m.fill, 0.9, l);
				m.sun = lerp(m.sun, 1.3, l);
				m.corona *= 1 - ease(0.5, 0.95, l);
			}
		}
		V.copy(w.stage.country.stopAt).sub(w.me);
		V.y = Math.max(V.y, V.length() * 0.16);
		w.sunFrom = V.normalize();
	},
	camera(s, w, view) {
		if (s.id === "lost" || s.id === "won") {
			return s;
		}
		void w;
		if (view === 1) {
			return {
				...s,
				elev: s.elev + 0.24,
				fov: Math.max(s.fov, 38),
				lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, 36)),
				low: -0.05,
				safe: [s.safe[0], s.safe[1], -0.8, 0.86],
			};
		}
		return {
			...s,
			elev: s.elev - 0.05,
			fov: Math.max(s.fov, 40),
			lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, 40)),
			low: -0.6,
			safe: [s.safe[0], s.safe[1], -0.86, s.safe[3]],
		};
	},
};
export default last;
