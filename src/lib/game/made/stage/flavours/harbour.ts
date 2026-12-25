// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The harbour. The sea stands up beside the road and what day there is comes
 * through it. A word puts the day out; then one stroke of lightning behind the
 * wall shows everything for an instant, the thing that lives in there too; and
 * what is left is the wall itself, lit from inside in the word's colour.
 */
import * as THREE from "three";
import { clamp, ease, type Flavour, flash, lerp } from "./types";

const HIT = 0.24;
const AGAIN = 0.8;
const V = new THREE.Vector3();
let tall = 1;
let own = 0;
let idleAt = 6;
const harbour: Flavour = {
	id: "harbour",
	views: ["from the mud, up the wall", "level, from further back"],
	reset() {
		tall = 1;
		own = 0;
		idleAt = 6;
	},
	/* the light is in the water, not in the air */
	fuel: (f) => ({
		takes: undefined,
		beams: 0,
		size: f.size * 1.2,
		wide: f.wide * 1.3,
	}),
	frame(w, m, dt) {
		const { word: q, calm } = w;
		const t = q.t;
		const on = q.live && t < 9;
		const out = on
			? (calm ? ease(0, 0.8, t) : ease(0, 0.1, t)) * (1 - ease(4.2, 7.5, t))
			: 0;
		// somewhere out there it goes on by itself
		if (w.clock > idleAt) {
			own = w.clock;
			idleAt = w.clock + 9 + ((w.clock * 7.3) % 5);
		}
		const far =
			q.live && t < 6 ? 0 : flash(w.clock - own, 0.01, 0.3, calm) * 0.42;
		const f = on
			? flash(t, HIT, 0.16, calm) +
				(calm ? 0 : 0.55 * flash(t, AGAIN, 0.22, calm))
			: 0;
		const strike = f + far;
		m.sun = lerp(0.42, 0.1, out) + 3.2 * strike;
		m.fill = lerp(0.62, 0.3, out) + 2.4 * strike;
		m.mist = lerp(0.72, 0.34, out) + 1.35 * strike;
		m.sky = lerp(0.74, 0.22, out) + 1.7 * strike;
		m.body = 0.5;
		m.took = 0;
		m.low = lerp(0.35, 0, out);
		m.red = lerp(0.9, 1, out);
		m.bank = on ? 0.3 : 0.25;
		m.keep = 1;
		m.patch = 0.9;
		m.tintK = clamp(strike);
		m.tintR = 0.82;
		m.tintG = 1;
		m.tintB = 0.98;
		// the wall answers from where the giant stands, and the light runs along
		// inside it
		w.ansAt.copy(w.at).addScaledVector(w.n, 46).setY(6);
		const go = calm ? ease(0.2, 2.2, t) : ease(HIT, HIT + 1.1, t);
		m.ansK = on
			? 1.15 *
				ease(calm ? 0.2 : HIT, calm ? 1.6 : HIT + 0.12, t) *
				(1 - ease(4.5, 7.5, t)) *
				(0.9 + 0.1 * Math.sin(w.clock * 2.1))
			: 0;
		m.ansGo = 14 + 105 * go;
		m.ansR = q.hue.r;
		m.ansG = q.hue.g;
		m.ansB = q.hue.b;
		m.airK = m.ansK * 0.4;
		m.airR = q.hue.r;
		m.airG = q.hue.g;
		m.airB = q.hue.b;
		w.sunFrom = V.copy(w.n)
			.multiplyScalar(0.86)
			.addScaledVector(w.r, 0.22)
			.setY(0.46);
		// it stands as high as you are fast
		tall +=
			(0.86 + 0.34 * clamp((w.pace - 3) / 5) - tall) *
			(1 - Math.exp(-dt * 0.8));
		w.tall = tall;
	},
	camera(s, w, view) {
		if (s.id === "lost" || s.id === "won") {
			return s;
		}
		if (view === 1) {
			return { ...s, elev: s.elev + 0.06 };
		}
		const up =
			s.id === "ride" ||
			s.id === "choice" ||
			s.id === "seen" ||
			s.id === "event";
		return {
			...s,
			elev: s.elev - 0.13,
			fov: Math.max(s.fov, 44),
			lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, up ? 44 : 40)),
			low: -0.62,
			safe: [s.safe[0], s.safe[1], -0.86, s.safe[3]],
		};
	},
};
export default harbour;
