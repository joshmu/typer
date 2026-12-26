// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The valley. The light is at the bottom, under the road, and comes up.
 * Whatever a word lights is seen three times, each later, further off and
 * fainter: that is what an echo looks like.
 */
import * as THREE from "three";
import { ease, type Flavour, lerp } from "./types";

const at = { at: new THREE.Vector3(), size: 16, behind: 10 };
const V = new THREE.Vector3();
const WAIT = 0.55;
const valley: Flavour = {
	id: "valley",
	views: ["from under the road, up at the arches", "from above, into the drop"],
	fuel: (f) => ({
		takes: undefined,
		size: Math.min(1.15, f.size),
		beams: Math.max(0.35, f.beams),
	}),
	frame(w, m) {
		const { word: q, calm } = w;
		const t = q.t;
		const on = q.live;
		const rise = (d: number) =>
			on ? (calm ? ease(d, d + 1.8, t) : ease(d + 0.2, d + 0.42, t)) : 0;
		m.took = 0;
		m.low = 0;
		m.sun = on ? 0.34 : 0.3;
		m.fill = on ? 0.55 : 0.7;
		const down = on ? (calm ? ease(0, 1, t) : t < 0.2 ? 0.7 : 1) : 0;
		m.sky = lerp(0.62, 0.45, down);
		m.mist = lerp(0.9, 0.74, down);
		m.red = 0.95;
		// the bank lies in the deep, between the first arch and the second; it is
		// said again behind the second, and again behind the third
		/*
		 * and always beyond the first arch, wherever the road has wandered to, in
		 * the opening of the one that is looked at
		 */
		const deep = w.n.z < 0 ? -54 : 54;
		const far =
			Math.min(1.1, Math.abs(w.n.x / Math.max(0.3, Math.abs(w.n.z)))) *
			Math.sign(w.n.x) *
			Math.abs(deep - w.me.z);
		const x = Math.round((w.me.x + far + 12 * w.r.x) / 55) * 55;
		at.at.set(x, w.me.y + 11, deep);
		at.size = Math.max(15, Math.min(19, w.size * 1.9));
		at.behind = 3;
		w.bankAt = on ? at : null;
		m.bank = on ? rise(0) : 0;
		m.echo1 = on ? 0.8 * rise(WAIT) : 0;
		m.echo2 = on ? 0.58 * rise(WAIT * 2) : 0;
		m.echoGap = 21;
		m.echoSide = 31;
		m.keep = on ? 0.55 : 0;
		const k = on ? lerp(0.35, 1, rise(0)) : 1;
		m.upK = on ? 1.1 * k : 0.95;
		m.upTo = 26;
		const c = V.set(0.62, 0.78, 0.22);
		if (on) {
			m.upR = q.hue.r ** 2;
			m.upG = q.hue.g ** 2;
			m.upB = q.hue.b ** 2;
		} else {
			m.upR = c.x;
			m.upG = c.y;
			m.upB = c.z;
		}
		w.floor = w.me.y - 14;
		m.body = 0.3;
		m.airK = 0;
		m.airR = q.hue.r;
		m.airG = q.hue.g;
		m.airB = q.hue.b;
		w.sunFrom = V.copy(w.n)
			.multiplyScalar(0.6)
			.addScaledVector(w.r, 0.3)
			.setY(0.74)
			.clone();
	},
	camera(s, _w, view) {
		if (s.id === "lost" || s.id === "won") {
			return s;
		}
		if (view === 0) {
			return {
				...s,
				elev: s.elev - 0.15,
				fov: Math.max(s.fov, 42),
				lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, 42)),
				low: -0.5,
				safe: [s.safe[0], s.safe[1], -0.86, 0.9],
			};
		}
		return {
			...s,
			elev: s.elev + 0.26,
			fov: Math.max(s.fov, 40),
			lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, 38)),
			low: 0.12,
			safe: [s.safe[0], s.safe[1], -0.78, 0.86],
		};
	},
};
export default valley;
