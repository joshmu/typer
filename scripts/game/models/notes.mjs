/**
 * What `bake.mjs` has to be told about each body, because its model does not say.
 * Lengths are in Blender units, seen from three.js: forward is -X, up is +Y, the reader's side is +Z.
 *
 * scale      how big one unit is in the world, at size 0
 * turn       how far it is turned from the road towards the reader, in radians
 * loops      which clips go round; every other clip is an act
 * mouth      where it shouts from, and `mouthBone`, the bone that place rides on
 * maw        where it dribbles, with `mawBone`, if that is not where it shouts
 * flames     how many flames can stand on it, and `blaze`, how big they are
 * drips      how many drops can hang from it
 * pool       how big its puddle is
 * flame      how much a flame wants to stand at a point of its skin; 0 is not at all
 * drip       how much a drop wants to hang there
 *
 * `flame` and `drip` are asked about every point of the skin: `x` and `y` are where it is, `up` is how far it faces upwards
 * (1 straight up, -1 straight down), and `bone` is the bone that moves it most.
 */
const MOODS = ["idle", "hungry", "asleep", "kind", "loud", "frozen", "wet"];

/** What holds for a body unless it says otherwise. */
const USUAL = {
	loops: MOODS,
	blaze: 1,
	pool: 1,
	flames: 30,
	drips: 8,
	flame: ({ up }) => (up > 0.25 ? 0.6 + up * 0.6 : 0),
	drip: ({ y, up }) => (up < -0.4 && y > 0.3 ? 1 : 0),
};

const NOTES = {
	wolf: {
		scale: 1.55,
		turn: 0.42,
		mouth: [-1.72, 1.36, 0],
		mouthBone: "head",
		flame: ({ x, y, up, bone }) =>
			up > 0.2 && y > 0.95 && x > -1.25 && !bone.startsWith("ear")
				? (x < -0.8 ? 0.55 : 1) * (0.7 + 0.3 * up)
				: 0,
	},
	church: {
		scale: 1.28,
		turn: 0.86,
		mouth: [-1.0, 2.0, 0],
		mouthBone: "tower",
		/** It shouts from its belfry and dribbles from its door. */
		maw: [-1.08, 0.78, 0],
		mawBone: "teeth",
		flames: 34,
		blaze: 0.72,
		pool: 1.65,
		flame: ({ y, up }) =>
			up > 0.3 && y > 0.95 ? 0.75 + 0.25 * up : y > 1.5 && up > 0 ? 0.5 : 0,
		drip: ({ y, up }) => (up < -0.2 && y > 0.8 ? 1 : 0),
	},
	whale: {
		scale: 1.15,
		turn: 0.34,
		mouth: [-1.75, 0.72, 0],
		mouthBone: "head",
		flames: 32,
		blaze: 1.55,
		pool: 1.75,
		flame: ({ x, y, up }) =>
			up > 0.62 && y > 0.7 && !(x < -0.8 && y < 1.3) ? 0.7 + 0.3 * up : 0,
		drip: ({ y, up }) => (up < -0.3 && y > 0.35 ? 1 : 0),
	},
	goose: {
		scale: 1.42,
		turn: 0.44,
		mouth: [-1.34, 2.34, 0],
		mouthBone: "head",
		flames: 32,
		blaze: 0.74,
		pool: 1.05,
		flame: ({ y, up, bone }) =>
			up > 0.15 && y > 0.95 && !bone.startsWith("head")
				? (bone.startsWith("neck") ? 0.4 : 1) * (0.7 + 0.3 * up)
				: 0,
	},
	bear: {
		scale: 1.5,
		turn: 0.42,
		mouth: [-1.78, 1.05, 0],
		mouthBone: "head",
		flames: 32,
		blaze: 1.0,
		flame: ({ x, y, up, bone }) =>
			up > 0.3 && y > 1.0 && x > -1.25 && !bone.startsWith("ear")
				? (x < -0.8 ? 0.55 : 1) * (0.7 + 0.3 * up)
				: 0,
	},
	moose: {
		scale: 1.32,
		turn: 0.5,
		mouth: [-1.86, 1.2, 0],
		mouthBone: "head",
		flames: 32,
		blaze: 0.72,
		pool: 0.95,
		flame: ({ x, y, up, bone }) =>
			up > 0.15 && y > 1.35 && !bone.startsWith("ear")
				? (x < -0.9 && y < 2.2 ? 0 : y > 2.2 ? 0.7 : 1) * (0.7 + 0.3 * up)
				: 0,
	},
	snail: {
		scale: 1.62,
		turn: 0.3,
		mouth: [-1.58, 0.36, 0],
		mouthBone: "head",
		flames: 30,
		blaze: 0.8,
		pool: 1.5,
		flame: ({ x, up, bone }) =>
			up > 0.15 && (bone === "shell" || x > 0.7)
				? 0.7 + 0.3 * up
				: bone.startsWith("stalk") && up > 0
					? 0.35
					: 0,
	},
	bee: {
		scale: 1.5,
		turn: 0.46,
		mouth: [-1.18, 1.16, 0],
		mouthBone: "head",
		flames: 30,
		blaze: 0.72,
		pool: 0.95,
		flame: ({ up, bone }) =>
			up > 0.1 && /^(chest|ab|sting)/.test(bone) ? 0.7 + 0.3 * up : 0,
	},
	perch: {
		scale: 1.42,
		turn: 0.36,
		mouth: [-1.42, 0.62, 0],
		mouthBone: "jaw",
		flames: 30,
		blaze: 0.8,
		pool: 1.25,
		drips: 10,
		flame: ({ x, y, up, bone }) =>
			up > 0.1 &&
			y > 0.75 &&
			x > -0.7 &&
			!bone.startsWith("gill") &&
			!bone.startsWith("head")
				? bone === "sail"
					? 0.5
					: 0.7 + 0.3 * up
				: 0,
		/** Its mouth waters, always. */
		drip: ({ y, up, bone }) =>
			bone === "jaw" && up < 0.2 ? 1 : up < -0.4 && y > 0.3 ? 0.5 : 0,
	},
	piano: {
		scale: 1.42,
		turn: 0.56,
		mouth: [-1.5, 0.95, 0],
		mouthBone: "head",
		flames: 34,
		blaze: 1.25,
		pool: 1.25,
		flame: ({ y, up }) => (up > 0.45 && y > 0.95 ? 0.7 + 0.3 * up : 0),
		drip: ({ y, up }) => (up < -0.3 && y > 0.4 ? 1 : 0),
	},
	kettle: {
		scale: 1.9,
		turn: 0.42,
		mouth: [-1.44, 1.6, 0],
		mouthBone: "sp2",
		flames: 26,
		blaze: 1.0,
		pool: 1.1,
		flame: ({ x, y, up, bone }) =>
			bone === "body" && up > 0.1 && y > 0.7 && x > -0.1
				? 0.8 + 0.2 * up
				: y < 0.55 && bone === "body" && up < 0.1
					? 0.6
					: 0,
		drip: ({ y, up }) => (up < -0.2 && y > 0.4 ? 1 : 0),
	},
	chair: {
		scale: 1.42,
		turn: 0.55,
		mouth: [-0.55, 1.45, 0],
		mouthBone: "back",
		flames: 30,
		blaze: 0.85,
		pool: 1.35,
		flame: ({ y, up }) =>
			y > 0.8 && up > -0.2
				? (y > 1.4 ? 0.9 : 0.6) + 0.2 * up
				: y > 0.3 && y < 0.7
					? 0.3
					: 0,
		drip: ({ y, up }) => (up < -0.2 && y > 0.5 ? 1 : 0),
	},
	candle: {
		scale: 2.45,
		turn: 0.58,
		mouth: [-0.42, 1.34, 0],
		mouthBone: "head",
		flames: 24,
		blaze: 0.8,
		pool: 1.5,
		flame: ({ y, up }) =>
			y > 0.55 ? 0.75 + 0.25 * up : up > 0.3 && y > 0.12 ? 0.5 : 0,
		drip: ({ y, up }) => (up < 0.1 && y > 0.6 ? 1 : 0),
	},
	toast: {
		scale: 1.75,
		turn: 0.74,
		mouth: [-0.4, 1.0, 0],
		mouthBone: "b1",
		flames: 26,
		blaze: 0.85,
		pool: 3.0,
		flame: ({ y, up }) =>
			up > 0.3 && y > 1.1 ? 1 : y > 0.5 && up > -0.2 ? 0.45 : 0,
		drip: ({ y, up }) => (up < 0.1 && y > 0.4 ? 1 : 0),
	},
	train: {
		scale: 1.18,
		turn: 0.5,
		mouth: [-1.6, 1.05, 0],
		mouthBone: "head",
		flames: 26,
		blaze: 0.98,
		pool: 1.45,
		flame: ({ y, up, bone }) =>
			bone === "root"
				? 0
				: up > 0.45 && y > 1.0
					? 0.7 + 0.3 * up
					: y > 1.5 && up > 0.1
						? 0.5
						: 0,
		drip: ({ y, up }) => (up < -0.2 && y > 0.6 ? 1 : 0),
	},
	volcano: {
		scale: 1.16,
		turn: 0.62,
		mouth: [-1.75, 0.95, 0],
		mouthBone: "head",
		flames: 26,
		blaze: 1.28,
		pool: 1.5,
		flame: ({ x, y, up }) =>
			up > 0.25 && y > 0.5 && !(x < -0.7 && y < 1.75) ? 0.6 + 0.4 * up : 0,
		drip: ({ y, up }) => (up < -0.2 && y > 0.5 ? 1 : 0),
	},
	crane: {
		scale: 1.24,
		turn: 0.3,
		mouth: [-0.95, 1.6, 0],
		mouthBone: "head",
		flames: 30,
		blaze: 0.7,
		pool: 1.0,
		flame: ({ y, up }) =>
			up > 0.3 && y > 1.1 ? 0.7 + 0.3 * up : y > 1.7 && up > 0 ? 0.5 : 0,
		drip: ({ y, up }) => (up < -0.2 && y > 0.9 ? 1 : 0),
	},
	moon: {
		scale: 1.16,
		turn: 0.1,
		mouth: [-0.25, 1.05, 0],
		mouthBone: "head",
		flames: 30,
		blaze: 0.85,
		pool: 1.2,
		flame: ({ x, y, up }) =>
			up > 0.1 && y > 0.9 && x > 0.1
				? 0.6 + 0.4 * up
				: up > 0.4 && y > 2
					? 0.7
					: 0,
		drip: ({ y, up }) => (up < -0.2 && y > 0.6 ? 1 : 0),
	},
	balloon: {
		scale: 1.12,
		turn: 0.55,
		mouth: [-1.2, 1.4, 0],
		mouthBone: "lip",
		flames: 28,
		blaze: 0.8,
		pool: 0.95,
		flame: ({ x, y, up }) =>
			y > 1.6 && up > -0.1 && x > -0.75 ? 0.6 + 0.4 * up : 0,
		drip: ({ y, up }) => (up < -0.3 && y > 0.9 ? 1 : 0),
	},
	me: {
		scale: 0.66,
		loops: [
			...MOODS,
			"walk",
			"run",
			"sprint",
			"tiptoe",
			"climb",
			"swim",
			"ride",
			"slide",
			"march",
			"skip",
			"sleepwalk",
			"trudge",
			"prowl",
			"panic",
			"clank",
			"skate",
			"float",
		],
		turn: Math.PI - 0.5,
		mouth: [-0.36, 1.32, 0],
		mouthBone: "head",
		flames: 26,
		blaze: 0.44,
		pool: 1.15,
		flame: ({ x, y, up, bone }) =>
			up > 0.15 &&
			y > 0.55 &&
			(x > -0.05 || y > 1.7) &&
			!bone.startsWith("fore")
				? 0.55 + 0.45 * up
				: 0,
		drip: ({ y, up }) => (up < -0.3 && y > 0.4 ? 1 : 0),
	},
	end: {
		scale: 1.32,
		loops: [...MOODS, "crawl", "loom", "pull", "listen"],
		turn: Math.PI - 0.5,
		mouth: [-0.95, 0.8, 0],
		mouthBone: "crown",
		flames: 32,
		blaze: 1.05,
		pool: 1.0,
		flame: ({ y, up, bone }) =>
			up > 0.35 && y > 1.1 && !bone.startsWith("f") ? 0.6 + 0.4 * up : 0,
		drip: ({ y, up }) => (up < -0.2 && y > 0.5 ? 1 : 0),
	},
	ghost: {
		scale: 1.55,
		turn: 0.5,
		mouth: [-0.42, 1.34, 0],
		mouthBone: "head",
		flames: 30,
		blaze: 0.75,
		pool: 1.3,
		flame: ({ x, y, up }) =>
			up > 0.1 && y > 0.7 && x > -0.35 ? 0.6 + 0.4 * up : 0,
		drip: ({ y, up }) => (up < 0 && y > 0.25 ? 1 : 0),
	},
	snowman: {
		scale: 1.45,
		turn: 0.55,
		mouth: [-0.45, 1.53, 0],
		mouthBone: "head",
		flames: 30,
		blaze: 0.8,
		pool: 1.25,
		flame: ({ x, y, up, bone }) =>
			up > 0.1 &&
			y > 0.7 &&
			x > -0.35 &&
			!bone.startsWith("arm") &&
			!bone.startsWith("fore")
				? 0.6 + 0.4 * up
				: 0,
		drip: ({ y, up }) => (up < 0 && y > 0.5 ? 1 : 0),
	},
	editor: {
		scale: 1.62,
		turn: 0.5,
		mouth: [-0.25, 1.72, 0],
		mouthBone: "head",
		flames: 32,
		blaze: 0.7,
		pool: 0.95,
		flame: ({ y, up, bone }) =>
			y > 0.55 && !bone.startsWith("foot") ? 0.6 + 0.4 * Math.max(0, up) : 0,
		drip: ({ y }) => (y > 0.35 && y < 1.5 ? 1 : 0),
	},
	river: {
		scale: 1.2,
		turn: 0.1,
		mouth: [-0.2, 0.72, -1.25],
		mouthBone: "head",
		flames: 32,
		blaze: 0.95,
		pool: 0.01,
		flame: ({ y, up }) =>
			up > 0.2 ? (y > 0.5 ? 1 : y > 0.15 && up > 0.7 ? 0.62 : 0) : 0,
		drip: ({ y, up }) => (up < -0.3 && y > 0.9 ? 1 : 0),
	},
	tree: {
		scale: 1.42,
		turn: 0.3,
		mouth: [-0.42, 0.75, 0.28],
		mouthBone: "head",
		flames: 32,
		blaze: 0.95,
		pool: 1.25,
		flame: ({ y, up }) =>
			y > 1.6 && up > 0.1 ? 0.75 + 0.25 * up : up > 0.3 && y > 0.3 ? 0.4 : 0,
		drip: ({ y, up }) => (up < -0.1 && y > 1.3 ? 1 : 0),
	},
	nettle: {
		scale: 1.75,
		turn: 0.42,
		mouth: [-0.6, 1.72, 0],
		mouthBone: "head",
		flames: 30,
		blaze: 0.8,
		pool: 1.2,
		flame: ({ y, up }) => (y > 0.12 && up > 0.1 ? 0.6 + 0.4 * up : 0),
		drip: ({ y, up }) => (up < -0.3 && y > 0.4 ? 1 : 0),
	},
	bridge: {
		scale: 1.2,
		turn: 0,
		mouth: [-0.1, 0.62, 0.95],
		mouthBone: "d3",
		flames: 34,
		blaze: 1.25,
		pool: 0.85,
		flame: ({ y, up }) => (up > 0.5 && y > 0.3 ? 0.7 + 0.3 * up : 0),
		drip: ({ y, up }) => (up < -0.5 && y > 0.45 ? 1 : 0),
	},
	hill: {
		scale: 2,
		turn: 0,
		mouth: [-3.35, 0.95, 0.27],
		mouthBone: "head",
		flames: 32,
		blaze: 1.3,
		pool: 1.05,
		flame: ({ y, up }) => (up > 0.5 && y > 0.3 ? 0.7 + 0.3 * up : 0),
		drip: ({ y, up }) => (up < 0.3 && y > 0.4 && y < 0.7 ? 1 : 0),
	},
};

export function notesFor(name) {
	const own = NOTES[name];
	if (!own) {
		throw new Error(`notes.mjs says nothing about "${name}"`);
	}
	return { ...USUAL, ...own };
}
