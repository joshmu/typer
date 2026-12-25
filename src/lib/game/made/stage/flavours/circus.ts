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

/** Lime burning in gas: pale, and a little green against so much red. */
const alone = { k: 0, r: 4.4, at: new THREE.Vector3() };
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
const FIRE = [1, 0.36, 0.07] as const;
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
		m.sun = 0.85 * lick * gulp * flare;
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
		 * the limelight: one hard round of it from the high seats, laid on the
		 * smoke behind whoever this is about. It is the brightest thing there is
		 * here and the only pale one, so whoever stands before it is a clean black
		 * shape. A word gives it its colour at the rim, never in the middle
		 */
		const D = AIR_DATA;
		const tint = on ? 0.34 * catches : 0;
		for (let i = 0; i < 3; i++) {
			const pale = LIME[i];
			const own = i === 0 ? q.hue.r : i === 1 ? q.hue.g : q.hue.b;
			D[24 + i] = lerp(pale, own, tint);
			D[36 + i] = lerp(1, pale, 0.62);
		}
		D[27] = 0.96 * (on && !calm ? (t < 0.2 ? 0.2 : ease(0.2, 0.26, t)) : 1);
		D[40] = 1;
		D[41] = 0.02;
		D[42] = 0;
		D[43] = 0;
		D[60] = 0;
		m.bank = 1;
		D[3] = Math.max(D[3] * 1.15, 6.5);
		{
			/* and when there is nobody to show, it finds him */
			const big = w.stage.strips.find(
				(x) => x.giant && x.giant.until === 0,
			)?.giant;
			const none =
				!!big || !(w.stage.lamp as unknown as { matter(): unknown }).matter();
			if (big) {
				big.g.getWorldPosition(V);
			}
			alone.k += ((none ? 1 : 0) - alone.k) * (1 - Math.exp(-dt * 1.6));
			const k = ease(0, 1, alone.k);
			if (k > 0.002) {
				const p = (w.stage as unknown as { hero: THREE.Object3D }).hero
					.position;
				const h = big ? big.loom : 0;
				if (!big) {
					V.set(p.x + w.n.x * 2.2, p.y + 1.5, p.z + w.n.z * 2.2);
				} else {
					V.y += h * 0.55;
				}
				if (alone.at.distanceToSquared(V) > 900 || alone.k < 0.05) {
					alone.at.copy(V);
					alone.r = big ? h * 0.7 : 4.4;
				}
				const e = 1 - Math.exp(-dt * 3);
				alone.at.lerp(V, e);
				alone.r += ((big ? Math.min(11, h * 0.7) : 4.4) - alone.r) * e;
				D[0] = lerp(D[0], alone.at.x, k);
				D[1] = lerp(D[1], alone.at.y, k);
				D[2] = lerp(D[2], alone.at.z, k);
				D[3] = lerp(D[3], alone.r, k);
				D[14] = lerp(D[14], big ? 4 : 1.4, k);
			}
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
