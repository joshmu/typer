// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The winter. No source: white from everywhere, and things are only there when
 * they are near. What can be seen is what stands in the way of the light, and
 * the shadow it throws. So a word colours the shadows, and the ice: the
 * lightning that stopped in the air takes it up from the ground, branch after
 * branch, and for a moment the white opens.
 */
import * as THREE from "three";
import { ease, type Flavour, lerp } from "./types";

const V = new THREE.Vector3();
let clear = 0;
const winter: Flavour = {
	id: "winter",
	views: ["from above: the shadows", "level: the white"],
	reset() {
		clear = 0;
	},
	fuel: () => ({ takes: undefined, beams: 0, rings: 0 }),
	frame(w, m, dt) {
		const { word: q, calm } = w;
		const t = q.t;
		const on = q.live;
		const open = on
			? (calm ? ease(0, 1.8, t) : ease(0.22, 0.5, t)) * (1 - ease(3.4, 6.5, t))
			: 0;
		clear += (open - clear) * (1 - Math.exp(-dt * 9));
		m.bank = 0;
		m.took = 0;
		m.low = 0;
		m.patch = 0;
		m.red = 0.92;
		m.sky = 1;
		m.mist = 1;
		m.near = lerp(0.3, 0.95, clear);
		m.far = lerp(0.27, 0.95, clear);
		m.sun = 1.05;
		m.fill = lerp(0.95, 1.25, clear);
		m.body = 0.5;
		m.tintK = 1;
		m.tintR = m.tintG = m.tintB = 1;
		// all the colour there is, is in the shade
		const k = on
			? (calm ? ease(0, 1.4, t) : ease(0.2, 0.36, t)) *
				(1 - 0.35 * ease(4, 7, t))
			: 0;
		m.shadeK = 0.9;
		const h = (v: number) => 0.1 + 1.15 * v ** 1.5;
		m.shadeR = lerp(0.4, h(q.to.r), k);
		m.shadeG = lerp(0.6, h(q.to.g), k);
		m.shadeB = lerp(0.9, h(q.to.b), k);
		m.ansK = on ? 1.0 * k : 0;
		m.ansR = q.hue.r;
		m.ansG = q.hue.g;
		m.ansB = q.hue.b;
		m.ansGo = 3 + 120 * (calm ? ease(0.1, 3, t) : ease(0.22, 1.5, t));
		w.ansAt.copy(w.at).setY(w.me.y - 3);
		w.sunFrom = V.copy(w.n)
			.multiplyScalar(0.8)
			.addScaledVector(w.r, 0.46)
			.setY(0.8);
	},
	camera(s, w, view) {
		if (s.id === "lost" || s.id === "won") {
			return s;
		}
		if (view === 1) {
			return { ...s, elev: s.elev + 0.02 };
		}
		if (w.word.live && w.word.t > 0.1 && w.word.t < 4.2 && !w.calm) {
			return {
				...s,
				elev: s.elev + 0.05,
				fov: Math.max(s.fov, 44),
				lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, 44)),
				low: -0.6,
				safe: [s.safe[0], s.safe[1], -0.86, s.safe[3]],
			};
		}
		/* it looks up when the ice catches */
		return {
			...s,
			elev: s.elev + 0.42,
			fov: Math.max(s.fov, 34),
			lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, 34)),
			low: -0.18,
			safe: [s.safe[0], s.safe[1], -0.78, 0.86],
		};
	},
};
export default winter;
