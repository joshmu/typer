/** Plays a recording and writes down what the picture and the bodies do. */
import { ask } from "./browser.mjs";
import { install } from "./in-page.mjs";
import { FLASH, LIMITS, STANDS } from "./limits.mjs";
import { FRAMES_A_SECOND, openReplay, stepTo } from "./replay.mjs";

/** Letters and outlines are looked at this often. Flashes and bodies always. */
const LOOKS_A_SECOND = 4;

/** One second of the ride, looked at from inside the page. */
function lookAtSecond([frames, every, whole]) {
	const rows = {
		flips: [],
		looks: [],
		bodies: [],
		laid: [],
		hidden: [],
		loose: [],
	};
	for (let i = 0; i < frames; i++) {
		__step();
		const frame = window.__frame;
		__comeTrue.draw();
		__look.read();
		const cells = __look.changes();
		if (cells.length) rows.flips.push([frame, cells]);
		if (!whole) continue;
		rows.bodies.push([frame, __comeTrue.bodies()]);
		const { phase, view, text } = __comeTrue.inspect();
		if (phase !== "riding" || view.over) continue;
		const { next, space, options, ahead } = __comeTrue.sample();
		const { coming, came, blind, hidden } = __look.follow(
			next,
			text[0] !== " ",
		);
		for (const letter of came) rows.laid.push({ frame, ...letter });
		for (const letter of hidden) rows.hidden.push({ frame, ...letter });
		const loose = __comeTrue.inTheWay();
		if (loose.length) rows.loose.push([frame, loose]);
		if (blind) rows.laid.push({ frame, ...blind, isBlind: true });
		if (frame % every) continue;
		const outlines = {};
		// drawn again first, so that every picture has the same shadows
		__comeTrue.draw();
		__look.read();
		for (const who of ["rider", "pursuer", "ahead"]) {
			outlines[who] = __look.outline(who);
			__comeTrue.draw();
		}
		rows.looks.push({
			frame,
			ahead,
			outlines,
			text,
			space,
			next: next.map((letter) => ({
				...letter,
				isComing: coming.includes(letter.id),
				contrast: letter.onScreen ? __look.contrast(letter) : null,
				ink: letter.onScreen ? __look.ink(letter) : null,
			})),
			smallestOption: options?.length
				? Math.min(...options.map(({ px }) => px))
				: null,
		});
	}
	return rows;
}

/**
 * Looks at the parts of a ride given in seconds, `[[from, to], ...]`. With
 * `whole` false it only watches for flashes, which is all that is asked of a
 * calm ride.
 */
export async function lookAt({ url, recording, parts, calm, whole = true }) {
	const opened = await openReplay({ url, recording, calm });
	const { page } = opened;
	const all = {
		flips: [],
		looks: [],
		bodies: [],
		laid: [],
		hidden: [],
		loose: [],
		errors: opened.errors,
	};
	try {
		await page.evaluate(install, {
			flash: FLASH,
			stands: STANDS,
			comes: LIMITS.letters.comes,
		});
		for (const [from, to] of parts) {
			await stepTo(page, Math.round(from * FRAMES_A_SECOND));
			await page.evaluate(() => __look.forget());
			const last = Math.round(to * FRAMES_A_SECOND);
			for (let at = Math.round(from * FRAMES_A_SECOND); at < last; ) {
				const frames = Math.min(FRAMES_A_SECOND, last - at);
				const rows = await ask(page, lookAtSecond, [
					frames,
					FRAMES_A_SECOND / LOOKS_A_SECOND,
					whole,
				]);
				for (const kind of Object.keys(rows)) {
					all[kind].push(...rows[kind]);
				}
				at += frames;
			}
		}
		return all;
	} finally {
		await opened.close();
	}
}

const seconds = (frame) => Number((frame / FRAMES_A_SECOND).toFixed(2));
const round = (number, places = 2) => Number(number.toFixed(places));

/** How much of the picture turned lighter, and darker, in these frames. */
function sharesOf(flips) {
	const { across, down, region } = FLASH;
	const nets = new Map();
	for (const turned of flips.flatMap(([, cells]) => cells)) {
		const cell = Math.abs(turned) - 1;
		const column = Math.floor((cell % across) / region);
		const row = Math.floor(cell / across / region);
		const key = `${column} ${row}`;
		nets.set(key, (nets.get(key) ?? 0) + Math.sign(turned));
	}
	const cells = across * down;
	const sum = (way) =>
		[...nets.values()].reduce((all, net) => all + Math.max(0, net * way), 0);
	return { lighter: sum(1) / cells, darker: sum(-1) / cells };
}

/**
 * The most flashes in any one second. One is `share` of the picture turning
 * lighter and then darker again, or the other way round, together.
 */
export function mostFlashes(flips, share = LIMITS.flashes.share) {
	const turns = [];
	let first = 0;
	for (const [last, [frame]] of flips.entries()) {
		while (flips[first][0] <= frame - FLASH.together) first++;
		const { lighter, darker } = sharesOf(flips.slice(first, last + 1));
		if (Math.max(lighter, darker) < share) continue;
		const way = lighter > darker ? 1 : -1;
		const before = turns.at(-1);
		const isNew = !before || before.way !== way;
		if (isNew) turns.push({ frame, way });
	}
	let most = 0;
	let at = null;
	for (const [i, { frame }] of turns.entries()) {
		const inOne = turns
			.slice(i)
			.filter((turn) => turn.frame < frame + FRAMES_A_SECOND).length;
		if (Math.floor(inOne / 2) > most) {
			most = Math.floor(inOne / 2);
			at = seconds(frame);
		}
	}
	return { most, at };
}

/** The largest part of the picture that turned one way together. */
export function largestTurn(flips) {
	let most = 0;
	let first = 0;
	for (const [last, [frame]] of flips.entries()) {
		while (flips[first][0] <= frame - FLASH.together) first++;
		const { lighter, darker } = sharesOf(flips.slice(first, last + 1));
		most = Math.max(most, lighter, darker);
	}
	return most;
}

/** One line of the table. `bad` are the seconds it went wrong, `worst` the one
 * to take a still of. */
const line = (id, what, limit, value, bad, note = "", worst = bad[0]) => ({
	id,
	what,
	limit,
	value,
	verdict: value === null ? "nothing to see" : bad.length ? "fails" : "holds",
	at: bad,
	worst,
	note,
});

/**
 * The letters that are next. One that is only just coming up from under the
 * road is not judged yet, for as long as `LIMITS.letters.comes` says and only
 * until its turn. That none comes too late is a line of its own.
 */
export function judgeLetters({ looks, laid, hidden }) {
	const { px, contrast } = LIMITS.letters;
	const rows = looks
		.map((look) => ({
			...look,
			next: look.next
				.map((letter, i) => ({ ...letter, i }))
				.filter(({ isComing }) => !isComing),
		}))
		.filter(({ next }) => next.length);
	const blind = laid.filter(({ isBlind }) => isBlind);
	const came = laid.filter(({ isBlind }) => !isBlind);
	const nearest = Math.min(...came.map(({ places }) => places));
	const longest = Math.max(...came.map(({ frames }) => frames));
	/** Letters without anything above or below the line. */
	const plain = /[acemnorsuvwxz]/;
	/** As tall as the game says it is, or as it is drawn if that is less. */
	const tallness = (letter) =>
		plain.test(letter.letter) && letter.ink && !letter.covered
			? Math.min(letter.px, letter.ink.tall)
			: letter.px;
	const least = (pick) => {
		const all = rows.flatMap(({ next }) => next.map(pick));
		const known = all.filter((value) => value !== null);
		return known.length ? round(Math.min(...known), 1) : null;
	};
	const when = (isBad) =>
		rows
			.filter(({ next }) => next.some(isBad))
			.map(({ frame }) => seconds(frame));
	const small = when((letter) => tallness(letter) < px);
	const faint = when(
		(letter) => letter.contrast !== null && letter.contrast < contrast,
	);
	const inFrames = (some) => Math.max(0, ...some.map(({ frames }) => frames));
	const deepest = hidden.toSorted((a, b) => b.frames - a.frames)[0];
	const off = when((letter) => !letter.onScreen);
	const looksOf = (bad) => `${bad.length} of ${rows.length} looks`;
	/** Which letters, and how many places before them in the seven. */
	const faintest = rows
		.flatMap(({ next, frame }) => next.map((letter) => ({ ...letter, frame })))
		.filter((letter) => letter.contrast !== null)
		.sort((a, b) => a.contrast - b.contrast)[0];
	return [
		line(
			"letter-in-time",
			"every letter was seen before its turn",
			"0 letters",
			rows.length ? new Set(blind.map(({ id }) => id)).size : null,
			blind.map(({ frame }) => seconds(frame)),
			came.length
				? `${came.length} came up while they were among the seven: the slowest took ${longest} frames, the nearest was ${nearest} after the next key`
				: "",
		),
		line(
			"letter-size",
			"the next seven letters are big enough",
			`${px} px`,
			least(tallness),
			small,
			looksOf(small),
		),
		line(
			"letter-contrast",
			"and stand out from their blocks",
			`${contrast} to 1`,
			least((letter) => letter.contrast),
			faint,
			`${looksOf(faint)}; the faintest was "${faintest?.letter}", ${faintest?.i} after the next key`,
			faintest && seconds(faintest.frame),
		),
		line(
			"letter-covered",
			"and nothing is in front of them",
			"0 letters",
			rows.length ? new Set(hidden.map(({ id }) => id)).size : null,
			hidden.map(({ frame }) => seconds(frame)),
			deepest
				? `the longest was ${deepest.frames} frames, "${deepest.letter}"; ${inFrames(hidden.filter(({ isNext }) => isNext))} frames for a letter whose turn it was`
				: "",
			deepest && seconds(deepest.frame),
		),
		line(
			"letter-off",
			"and they are in the picture",
			"0 looks",
			rows.length ? off.length : null,
			off,
			looksOf(off),
		),
	];
}

/**
 * How differently two letters are drawn: the ink and the block of one against
 * those of the other. Which of the two is the ink can't be told for a heavy
 * letter, so they are held together the way round in which they are most alike.
 */
function unlike(a, b) {
	const straight = [far(a.colour, b.colour), far(a.block, b.block)];
	const crossed = [far(a.colour, b.block), far(a.block, b.colour)];
	return Math.min(Math.max(...straight), Math.max(...crossed));
}

/** Whether anything that was thrown or has fallen comes between the lens and
 * what has to be seen. */
export function judgeLoose({ loose, looks }) {
	const when = (some) => some.map(([frame]) => seconds(frame));
	const before = loose.filter(([, pieces]) =>
		pieces.some(({ hidesRider, letters }) => hidesRider || letters.length),
	);
	const shareIn = ([, pieces]) => Math.max(...pieces.map(({ share }) => share));
	const largest = loose.toSorted((a, b) => shareIn(b) - shareIn(a))[0];
	const most = largest ? shareIn(largest) : 0;
	const large = loose.filter((row) => shareIn(row) > LIMITS.loose.share);
	return [
		line(
			"loose-before",
			"nothing loose is before the rider or those letters",
			"0 frames",
			looks.length ? before.length : null,
			when(before),
		),
		line(
			"loose-large",
			"and none of it fills the picture",
			`${LIMITS.loose.share * 100}% of it`,
			looks.length ? `${round(most * 100, 1)}%` : null,
			when(large),
			largest ? `the largest was at ${seconds(largest[0])} s` : "",
			largest && seconds(largest[0]),
		),
	];
}

/** Whether the picture shows the ride that is being typed. */
export function judgeMoves({ looks, bodies }, recording) {
	const { lit, looks: enough, away, perKey, window } = LIMITS.moves;
	const rows = looks.filter(({ next }) => next.length);
	const wrong = rows.filter(
		({ text, next }) => text.trim() && text.trim()[0] !== next[0].letter,
	);
	const when = (some) => some.map(({ frame }) => seconds(frame));

	const known = rows.filter(
		({ text, next }) => text && text[0] !== " " && next[0].ink && next[1]?.ink,
	);
	// against two letters: the first of a name differs from the one before it,
	// and is not lit for that
	const dark = known.filter(({ next: [first, ...others] }) =>
		others.slice(0, 2).some(({ ink }) => ink && unlike(first.ink, ink) < lit),
	);
	const share = known.length ? 1 - dark.length / known.length : 0;

	const standing = rows.filter(({ outlines }) => outlines.rider);
	// a space is typed as well, and before a jump the next letter is far beyond it
	const distance = ({ outlines, next, space }) => {
		const { x, y } = outlines.rider.feet;
		const to = space ?? next[0];
		return Math.hypot(x - to.x, y - to.y) / next[0].px;
	};
	const lost = standing.filter((look) => distance(look) > away);
	const furthest = Math.max(0, ...standing.map(distance));

	return [
		line(
			"next-letter",
			"the picture and the rules agree on the next letter",
			"0 looks",
			rows.length ? wrong.length : "never seen",
			rows.length ? when(wrong) : [0],
		),
		line(
			"next-lit",
			"and it is the one that is lit",
			`${enough * 100}% of looks`,
			`${round(share * 100, 0)}%`,
			share >= enough ? [] : [...when(dark), 0].slice(0, dark.length || 1),
			`${lit} apart in colour from the two after it`,
		),
		line(
			"rider-near",
			"the rider is at the letter to type",
			`${away} letters away`,
			standing.length ? round(furthest, 1) : "never seen",
			standing.length ? when(lost) : [0],
		),
		judgeDistance(bodies, recording, { perKey, window }),
	];
}

/** How far the rider went, against the keys that were pressed meanwhile. */
function judgeDistance(bodies, { keys }, { perKey: [least, most], window }) {
	const frames = window * FRAMES_A_SECOND;
	const pressed = [];
	let at = 0;
	for (const [before] of keys) {
		at += before;
		pressed.push(at);
	}
	const went = new Map();
	let last = null;
	for (const [frame, all] of bodies) {
		const rider = all.find(({ who }) => who === "rider")?.at;
		if (rider && last?.frame === frame - 1) {
			const part = Math.floor(frame / frames);
			went.set(part, (went.get(part) ?? 0) + flat(last.at, rider));
		}
		last = rider ? { frame, at: rider } : null;
	}
	const steps = [...went].flatMap(([part, distance]) => {
		const isIn = (frame) => Math.floor(frame / frames) === part;
		const isWhole = bodies.filter(([frame]) => isIn(frame)).length === frames;
		const count = pressed.filter(isIn).length;
		// too few keys to say, or the ride is being decided
		if (!isWhole || count < 10) return [];
		return [{ frame: part * frames, each: distance / count }];
	});
	const bad = steps.filter(({ each }) => each < least || each > most);
	const each = steps.map((step) => step.each);
	return line(
		"rider-goes",
		"and goes on by about a letter for each key",
		`${least} to ${most} units`,
		each.length
			? `${round(Math.min(...each))} to ${round(Math.max(...each))}`
			: "never typed",
		each.length ? bad.map(({ frame }) => seconds(frame)) : [0],
		`over each ${window} seconds`,
	);
}

export function judgeOutlines(looks) {
	const names = {
		rider: "the rider",
		pursuer: "the pursuer",
		ahead: "the thing ahead",
	};
	return Object.entries(names).map(([who, name]) => {
		const seen = looks.filter(({ outlines }) => outlines[who]);
		const lost = seen.filter(
			({ outlines }) => outlines[who].share < LIMITS.stands.outline,
		);
		const faintest = lost.toSorted(
			(a, b) => a.outlines[who].share - b.outlines[who].share,
		)[0];
		const share = seen.length ? 1 - lost.length / seen.length : null;
		const holds = share === null || share >= LIMITS.stands.looks;
		return line(
			`stands-${who}`,
			`${name} stands out from what is behind`,
			`${LIMITS.stands.looks * 100}% of looks`,
			share === null ? null : `${round(share * 100, 0)}%`,
			holds ? [] : lost.map(({ frame }) => seconds(frame)),
			`in ${seen.length} of ${looks.length} looks`,
			faintest && seconds(faintest.frame),
		);
	});
}

const flat = ([ax, , az], [bx, , bz]) => Math.hypot(ax - bx, az - bz);
const far = ([ax, ay, az], [bx, by, bz]) =>
	Math.hypot(ax - bx, ay - by, az - bz);

/** The worst number seen, and the seconds that went over the limit. */
function worst(limit) {
	const over = [];
	let most = null;
	let who = "";
	let when = 0;
	return {
		see(value, frame, name) {
			if (most === null || value > most) {
				most = value;
				who = name;
				when = seconds(frame);
			}
			if (value > limit) over.push(seconds(frame));
		},
		get value() {
			return most === null ? null : round(Math.max(0, most));
		},
		get at() {
			return [...new Set(over)];
		},
		get who() {
			return who && `${who} at ${when} s`;
		},
		get when() {
			return when;
		},
	};
}

export function judgeBodies(rows) {
	const { slides, sinks, jumps } = LIMITS.bodies;
	const slid = worst(slides);
	const sunk = worst(sinks);
	const jumped = worst(jumps);
	const landed = new Map();
	let before = new Map();
	let planted = 0;
	let moved = 0;
	let limbs = 0;
	let lastFrame = 0;
	for (const [frame, bodies] of rows) {
		if (frame !== lastFrame + 1) {
			before = new Map();
			landed.clear();
		}
		lastFrame = frame;
		const now = new Map();
		for (const { who, at, isPassing, limbs: touching } of bodies) {
			// he comes up behind the land: only from there on can he jump
			if (!isPassing) now.set(who, at);
			const was = before.get(who);
			if (was && !isPassing) jumped.see(far(was, at), frame, who);
			for (const limb of touching) {
				const name = `${who}'s ${limb.name}`;
				limbs++;
				if (limb.road !== null) sunk.see(limb.road - limb.at[1], frame, name);
				if (!limb.planted) {
					landed.delete(name);
					continue;
				}
				planted++;
				if (!landed.has(name)) landed.set(name, limb.at);
				const drift = flat(landed.get(name), limb.at);
				if (drift > slides) moved++;
				slid.see(drift, frame, name);
			}
		}
		for (const name of landed.keys()) {
			if (![...now.keys()].some((who) => name.startsWith(`${who}'s`))) {
				landed.delete(name);
			}
		}
		before = now;
	}
	const share = limbs ? round((planted / limbs) * 100, 0) : 0;
	const often = planted ? round((moved / planted) * 100, 0) : 0;
	return [
		line(
			"feet-slide",
			"a foot or hand on the road stays where it landed",
			`${slides} units`,
			planted ? slid.value : "never planted",
			planted || !limbs ? slid.at : [0],
			`${slid.who}; ${share}% of limbs were planted, and ${often}% of those had slid`,
			slid.when,
		),
		line(
			"through-road",
			"no foot or hand goes through the road",
			`${sinks} units`,
			sunk.value,
			sunk.at,
			sunk.who,
			sunk.when,
		),
		line(
			"jumps",
			"nobody jumps between two frames",
			`${jumps} units`,
			jumped.value,
			jumped.at,
			jumped.who,
			jumped.when,
		),
	];
}

export function judgeFlashes(flips, calmFlips) {
	const { most } = LIMITS.flashes;
	const usual = mostFlashes(flips);
	const calm = mostFlashes(calmFlips);
	const fewer = calm.most < usual.most || calm.most === 0;
	return [
		line(
			"flashes",
			"flashes a second over a quarter of the picture",
			`${most}`,
			usual.most,
			usual.most > most ? [usual.at] : [],
			`at most ${round(largestTurn(flips) * 100, 0)}% turned together`,
		),
		line(
			"flashes-calm",
			"and fewer still with reduced motion",
			`under ${Math.max(1, usual.most)}`,
			calm.most,
			fewer && calm.most <= most ? [] : [calm.at],
			`at most ${round(largestTurn(calmFlips) * 100, 0)}% turned together`,
		),
	];
}
