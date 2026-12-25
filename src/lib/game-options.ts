/**
 * What a player can change about Come True. Kept with the site's preferences,
 * and handed whole to the game whenever anything in it changes.
 */
export interface Options {
	/** Loudness is 0 to 1 by ear: 0.5 is half as loud. */
	sound: {
		all: number;
		music: number;
		/** The typed letters. */
		keys: number;
		/** Creatures and blows. */
		world: number;
		/** The place itself. */
		air: number;
		/** What a typed letter sounds like. */
		hand: "road" | "iron" | "soft";
		/** Less between quiet and loud. */
		night: boolean;
		/** Both ears the same. */
		mono: boolean;
		/** Goes on when the tab is not in front. */
		away: boolean;
	};
	picture: {
		quality: "auto" | "low" | "medium" | "high";
		/** 0 to 1: the camera, and blows. */
		shake: number;
		flashes: "full" | "soft";
		calm: "system" | "on" | "off";
		speedLines: boolean;
	};
	words: {
		size: 1 | 1.15 | 1.3;
		/** What the letters are made of. */
		blocks: "road" | "stone" | "iron";
		/** Their shape: "clear" is wide and open, and keeps i, l and 1 apart. */
		face: "game" | "clear";
		/** The next letter, and the rider's own cloth. */
		mark: "orange" | "blue" | "white";
		/** Letters without wear. */
		plain: boolean;
		/** What is new is explained. */
		hints: boolean;
	};
	play: {
		/** How fast the end comes: the only one here that changes who wins. */
		pressure: "gentle" | "even" | "fierce";
		/** "fewer": never more than one lane beside mine. */
		lanes: "all" | "fewer";
		/** Words a minute and accuracy, in a corner. */
		wpm: boolean;
		/** Waits when the tab is not in front. */
		pauseAway: boolean;
	};
}

export const DEFAULT_OPTIONS: Options = {
	sound: {
		all: 1,
		music: 0.8,
		keys: 0.8,
		world: 1,
		air: 0.8,
		hand: "road",
		night: false,
		mono: false,
		away: false,
	},
	picture: {
		quality: "auto",
		shake: 1,
		flashes: "full",
		calm: "system",
		speedLines: true,
	},
	words: {
		size: 1,
		blocks: "road",
		face: "game",
		mark: "orange",
		plain: false,
		hints: true,
	},
	play: { pressure: "even", lanes: "all", wpm: false, pauseAway: true },
};

/** What a choice can be. Whatever isn't here is a level from 0 to 1, or on and
 * off. */
export const CHOICES = {
	quality: ["auto", "low", "medium", "high"],
	flashes: ["full", "soft"],
	calm: ["system", "on", "off"],
	size: [1, 1.15, 1.3],
	hand: ["road", "iron", "soft"],
	blocks: ["road", "stone", "iron"],
	face: ["game", "clear"],
	mark: ["orange", "blue", "white"],
	pressure: ["gentle", "even", "fierce"],
	lanes: ["all", "fewer"],
} as const;

/** Whether `value` can stand where `usual` does. */
function fits(key: string, value: unknown, usual: unknown): boolean {
	if (key in CHOICES) {
		const all: readonly unknown[] = CHOICES[key as keyof typeof CHOICES];
		return all.includes(value);
	}
	if (typeof usual === "number") {
		return typeof value === "number" && value >= 0 && value <= 1;
	}
	return typeof value === typeof usual;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null;

/** What was kept, with the default for whatever is missing or makes no sense. */
export function optionsFrom(kept: unknown): Options {
	const groups = Object.entries(DEFAULT_OPTIONS).map(([group, usual]) => {
		const own = isRecord(kept) ? kept[group] : undefined;
		const values = Object.entries(usual).map(([key, value]) => {
			const now = isRecord(own) ? own[key] : undefined;
			return [key, fits(key, now, value) ? now : value];
		});
		return [group, Object.fromEntries(values)];
	});
	return Object.fromEntries(groups) as Options;
}
