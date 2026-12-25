// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The whole look, in one place: colours, light, fog, grade, outline and
 * materials. A new look is new values here, and where things stand, what the
 * camera does and what happens when stay as they are. Props and ground are
 * painted where they are shaped (`scenery.ts`, `places.ts`,
 * `../road/places.ts`), but every one of those colours goes through `prop` or
 * `land` on its way in. Bodies are painted in their own files, and `material`
 * is where a new look gets hold of them. The words of the page itself are
 * styled in `index.html`.
 */
import * as THREE from "three";
import { PLAN } from "../places/plan";
import { installLight, type Sky } from "../road/light";
import type { Fuel } from "./lamp";

export interface PlaceLook {
	/** The road and its letters. */
	road: { block: number; ink: number };
	/** The ground close to the road, where bodies stand. */
	floor: number;
	sky: Sky;
	/**
	 * What the light turns into as the place is ridden through: only what
	 * changes.
	 */
	later?: Partial<Sky>[];
	/** The light while its doors are still ahead. */
	before?: Partial<Sky>;
	/**
	 * How light its air is at the ground and overhead, 0 to 1, and how much of
	 * its own colour goes over to blue. Without it, its colours are used just as
	 * they are.
	 */
	dusk?: { mist: number; top: number; cool: number };
}
export type Part = "letters" | "props" | "land" | "cast" | "bits" | "hat";
/**
 * The field is quiet and a little cold, so that the only strong colour in the
 * picture is the one a word has lit.
 */
const cooled = (c: number, k: number) => {
	const r = (c >> 16) & 255;
	const g = (c >> 8) & 255;
	const b = c & 255;
	const l = r * 0.3 + g * 0.55 + b * 0.15;
	const f = (x: number, t: number) =>
		Math.min(255, Math.round(x + (l * t - x) * k));
	return (f(r, 0.9) << 16) | (f(g, 0.98) << 8) | f(b, 1.12);
};
export const LOOK = {
	/** One colour each for: road, choice, help, threat, noun. */
	letters: {
		block: [
			0x20262b, 0xd9dcd8, 0x1f5a74, 0x15181b, 0x20262b, 0x4a5358, 0x323a40,
		],
		ink: [0xffffff, 0x0c0e10, 0xe9fbff, 0xb9c0c4, 0xffffff, 0x97a1a6, 0xd3dadc],
		/** The letter to type next. */
		hot: 0xff6a1a,
		/** A letter got wrong. */
		miss: 0xff2f45,
	},
	/**
	 * What the air burns with, by what a word changed. `idle` is typing with
	 * nothing said: held back, so that a word can hit. Red is the end's and no
	 * word may have it; the rider's coat is the only orange-red that moves.
	 */
	fuel: {
		idle: {
			hue: 0xd0ab86,
			core: 0xecd2a8,
			size: 0.8,
			wide: 2.9,
			rag: 0.62,
			beams: 0.25,
			rings: 0,
			grain: [0.55, 2.2],
			drift: [0.03, 0],
			rise: 1,
			at: 0.45,
		},
		size1: {
			hue: 0xffb02a,
			core: 0xfff0c2,
			size: 1.35,
			wide: 1.6,
			rag: 0.55,
			heap: 1,
			beams: 0.8,
			rings: 0,
			grain: [1.5, 1.7],
			drift: [0.03, 0.06],
			rise: 1.5,
			at: 0.78,
			takes: 1,
		},
		"size-1": {
			hue: 0xc79be8,
			core: 0xfbeaff,
			size: 0.62,
			wide: 1.0,
			rag: 0.1,
			beams: 0,
			rings: 0,
			grain: [1.6, 1.6],
			drift: [0, -0.05],
			rise: 0.6,
			at: 0.6,
		},
		heat1: {
			hue: 0xff6d1f,
			core: 0xffd48c,
			size: 1.1,
			wide: 1.1,
			rag: 0.7,
			heap: 0.6,
			beams: 0,
			rings: 0,
			grain: [2.2, 1.0],
			drift: [0.05, 0.9],
			rise: 0.5,
			at: 0.55,
			takes: 0.8,
		},
		"heat-1": {
			hue: 0xa5d6f2,
			core: 0xf6fcff,
			size: 1.15,
			wide: 1.4,
			rag: 0.55,
			beams: 0.75,
			rings: 0,
			grain: [4.4, 1.1],
			drift: [0, 0],
			rise: 0.35,
			at: 0.55,
			takes: 0.8,
		},
		noise1: {
			hue: 0x4fe0cc,
			core: 0xe2fff7,
			size: 1.1,
			wide: 1.1,
			rag: 0.025,
			beams: 0,
			rings: 1,
			grain: [1.2, 1.2],
			drift: [0.05, 0],
			rise: 0.45,
			at: 0.72,
			takes: 0.9,
		},
		"noise-1": {
			hue: 0x6c66d6,
			core: 0xb9b6ff,
			size: 0.95,
			wide: 2.6,
			rag: 0.3,
			beams: 0,
			rings: 0,
			grain: [0.7, 3.0],
			drift: [0.02, -0.02],
			rise: 2.2,
			at: 0.3,
		},
		heart1: {
			hue: 0xff8fa3,
			core: 0xffe9e2,
			size: 0.95,
			wide: 1.8,
			rag: 0.55,
			beams: 0.35,
			rings: 0,
			grain: [1.1, 1.9],
			drift: [0.03, 0.04],
			rise: 1.1,
			at: 0.5,
		},
		"heart-1": {
			hue: 0xa9c422,
			core: 0xf2ffb8,
			size: 1.0,
			wide: 1.5,
			rag: 0.6,
			beams: 0,
			rings: 0,
			grain: [3.0, 0.7],
			drift: [0, -0.25],
			rise: 0.6,
			at: 0.5,
		},
		body1: {
			hue: 0xb3bdc7,
			core: 0xf7fbff,
			size: 1.0,
			wide: 1.5,
			rag: 0.5,
			beams: 0.3,
			rings: 0,
			grain: [5.5, 0.25],
			drift: [0, 0],
			rise: 0.25,
			at: 0.55,
		},
		"body-1": {
			hue: 0xf0e3c4,
			core: 0xffffff,
			size: 1.1,
			wide: 1.6,
			rag: 0.16,
			beams: 0,
			rings: 0,
			grain: [0.5, 5.0],
			drift: [0.12, 0],
			rise: 0.5,
			at: 0.5,
		},
		water1: {
			hue: 0x2f83cf,
			core: 0xc4e8ff,
			size: 1.05,
			wide: 1.5,
			rag: 0.5,
			beams: 0,
			rings: 0,
			grain: [3.6, 0.5],
			drift: [0, -0.8],
			rise: 0.7,
			at: 0.5,
		},
		"water-1": {
			hue: 0xd2a771,
			core: 0xffefcf,
			size: 1.05,
			wide: 2.2,
			rag: 0.36,
			beams: 0,
			rings: 0,
			grain: [0.5, 4.0],
			drift: [0.35, 0],
			rise: 0.9,
			at: 0.4,
		},
	} as Record<string, Fuel>,
	/** Behind the end, and nowhere else. */
	red: 0xd2203a,
	/**
	 * How hard the light falls on things, on their edges, and on the air in front
	 * of them.
	 */
	sun: 3.4,
	rim: 1.5,
	sheets: 0.06,
	/**
	 * What words and events throw about. `help` is only for help, `slip` and
	 * `struck` only for harm.
	 */
	effects: {
		soot: 0x14171a,
		turf: 0xb7a878,
		ash: 0x4b5054,
		paper: 0xc9cdca,
		dust: 0xb9b4a6,
		spark: 0xfff1cf,
		accent: 0xff5a14,
		gold: 0xd9c283,
		struck: 0xc23048,
		warmth: 0xffc070,
		help: 0x7fc3d4,
		slip: 0xf0466e,
		eaten: 0x8f9696,
		/** By what changed: an axis and its direction, or a link of a chain. */
		change: {
			heat1: 0xf2873d,
			"heat-1": 0xcfe9f0,
			water1: 0x8fc4cf,
			"water-1": 0xd9b987,
			heart1: 0x7fc3d4,
			"body-1": 0xfaf4e2,
			body1: 0x8a8f96,
			steam: 0xf6f2e6,
			melt: 0xffa24a,
			catch: 0xff7a1e,
			chill: 0xcfe9f0,
			ice: 0xcfe9f0,
			ash: 0x3a2f28,
			mush: 0xd8ceb2,
			shatter: 0xbfe2ea,
			eat: 0xf4ead2,
			wake: 0xffd38a,
			calm: 0x7fc3d4,
		} as Record<string, number>,
	},
	/** The nine places are in `../places/plan.ts`. */
	places: PLAN as Record<string, PlaceLook & { surf: number }>,
	/** The light when he gets away, laid over whatever place it is. */
	dawn: {
		mist: 0xf3d3a4,
		top: 0x86a9b8,
		sun: 0xffe9c2,
		sunPower: 3.5,
		above: 0xe6e6e2,
		below: 0x8a6a4c,
		disc: 1.2,
		far: 128,
	} as Partial<Sky>,
	/**
	 * Every colour of every prop passes through here once, as it is built. `top`
	 * is the side that faces the sky.
	 */
	prop: (colour: number, _top: boolean, place: string): number =>
		place === "field" || place === "library" ? cooled(colour, 0.38) : colour,
	/** Every colour of the ground, as it is laid. */
	land: (colour: number, place: string): number =>
		place === "field" || place === "library" ? cooled(colour, 0.45) : colour,
	/**
	 * Fog in `ShaderChunk`, and the grade as three's custom tone mapping. Called
	 * once, before anything is compiled.
	 */
	grade: () => installLight(),
	/** The renderer: tone mapping, exposure, how shadows are drawn. */
	renderer: (r: THREE.WebGLRenderer) => {
		r.shadowMap.enabled = true;
		r.shadowMap.type = THREE.PCFShadowMap;
		r.toneMapping = THREE.CustomToneMapping;
		r.toneMappingExposure = 1;
	},
	/**
	 * Every material once, before it is compiled: the place for steps in the
	 * light, a rim or ink. Chain `onBeforeCompile` and `customProgramCacheKey`,
	 * both are in use.
	 */
	material: (_m: THREE.Material, _part: Part): void => {},
	/**
	 * Every mesh that was just made and is part of the scene: the place to add an
	 * outline, as a second hull or by marking a layer for a pass. There is none
	 * in this look.
	 */
	outline: (_mesh: THREE.Mesh, _part: Part): void => {},
};
/** Tell the look about something new. */
export const dressed = <T extends THREE.Object3D>(o: T, part: Part): T => {
	o.traverse((x) => {
		const m = x as THREE.Mesh;
		if (!m.isMesh) {
			return;
		}
		for (const k of Array.isArray(m.material) ? m.material : [m.material]) {
			LOOK.material(k, part);
		}
		LOOK.outline(m, part);
	});
	return o;
};
/**
 * Every place keeps its own colour, held at one middle value along the ground
 * and another overhead: dark enough for a word to light it, never so dark that
 * a black shape is lost on it. Only the field is lit by blue dusk; the rest are
 * what they are.
 */
for (const [id, p] of Object.entries(LOOK.places)) {
	const d = p.dusk;
	if (!d) {
		continue;
	}
	const hold = (h: number, to: number, cool: number) => {
		const c = new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace);
		const l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
		c.multiplyScalar(to / Math.max(l, 0.02));
		if (cool) {
			c.lerp(new THREE.Color(to * 0.58, to * 1.0, to * 1.46), cool);
		}
		c.r = Math.min(c.r, 1);
		c.g = Math.min(c.g, 1);
		c.b = Math.min(c.b, 1);
		return c.getHex(THREE.LinearSRGBColorSpace);
	};
	for (const s of [p.sky, ...(p.later ?? [])]) {
		if (s.mist !== undefined) {
			s.mist = hold(s.mist, d.mist, d.cool);
		}
		if (s.top !== undefined) {
			s.top = hold(s.top, d.top, Math.min(1, d.cool * 1.17));
		}
		if (id === "field") {
			if (s.above !== undefined) {
				s.above = 0x8fabd0;
			}
			if (s.below !== undefined) {
				s.below = 0x2a2a30;
			}
			if (s.fill !== undefined) {
				s.fill = 1.15;
			}
		}
	}
}
Object.assign(LOOK.dawn, {
	mist: 0xd8b48c,
	top: 0x6b8798,
	above: 0xc6ccd2,
	below: 0x5a4a40,
	disc: 0,
});
