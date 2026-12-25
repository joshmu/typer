/** Plays a recording and writes down what the picture and the bodies do. */
import { install } from "./in-page.mjs";
import { FLASH, LIMITS, STANDS } from "./limits.mjs";
import { FRAMES_A_SECOND, openReplay, stepTo } from "./replay.mjs";

/** Letters and outlines are looked at this often. Flashes and bodies always. */
const LOOKS_A_SECOND = 4;

/** One second of the ride, looked at from inside the page. */
function lookAtSecond([frames, every, whole]) {
	const rows = { flips: [], looks: [], bodies: [] };
	for (let i = 0; i < frames; i++) {
		__step();
		const frame = window.__frame;
		__comeTrue.draw();
		__look.read();
		const cells = __look.changes();
		if (cells.length) rows.flips.push([frame, cells]);
		if (!whole) continue;
		rows.bodies.push([frame, __comeTrue.bodies()]);
		const { phase, view } = __comeTrue.inspect();
		if (frame % every || phase !== "riding" || view.over) continue;
		const { next, options, ahead } = __comeTrue.sample();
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
			next: next.map((letter) => ({
				...letter,
				contrast: letter.onScreen ? __look.contrast(letter) : null,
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
	const all = { flips: [], looks: [], bodies: [], errors: opened.errors };
	try {
		await page.evaluate(install, { flash: FLASH, stands: STANDS });
		for (const [from, to] of parts) {
			await stepTo(page, Math.round(from * FRAMES_A_SECOND));
			await page.evaluate(() => __look.forget());
			const last = Math.round(to * FRAMES_A_SECOND);
			for (let at = Math.round(from * FRAMES_A_SECOND); at < last; ) {
				const frames = Math.min(FRAMES_A_SECOND, last - at);
				const rows = await page.evaluate(lookAtSecond, [
					frames,
					FRAMES_A_SECOND / LOOKS_A_SECOND,
					whole,
				]);
				for (const kind of ["flips", "looks", "bodies"]) {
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

export function judgeLetters(looks) {
	const { px, contrast } = LIMITS.letters;
	const rows = looks.filter(({ next }) => next.length);
	const least = (pick) => {
		const all = rows.flatMap(({ next }) => next.map(pick));
		const known = all.filter((value) => value !== null);
		return known.length ? round(Math.min(...known), 1) : null;
	};
	const when = (isBad) =>
		rows
			.filter(({ next }) => next.some(isBad))
			.map(({ frame }) => seconds(frame));
	const small = when((letter) => letter.px < px);
	const faint = when(
		(letter) => letter.contrast !== null && letter.contrast < contrast,
	);
	const covered = when((letter) => letter.covered);
	const off = when((letter) => !letter.onScreen);
	const looksOf = (bad) => `${bad.length} of ${rows.length} looks`;
	/** Which letters, and how many places before them in the seven. */
	const faintest = rows
		.flatMap(({ next, frame }) =>
			next.map((letter, i) => ({ ...letter, i, frame })),
		)
		.filter((letter) => letter.contrast !== null)
		.sort((a, b) => a.contrast - b.contrast)[0];
	return [
		line(
			"letter-size",
			"the next seven letters are big enough",
			`${px} px`,
			least((letter) => letter.px),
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
			"0 looks",
			rows.length ? covered.length : null,
			covered,
			looksOf(covered),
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
	let limbs = 0;
	let lastFrame = 0;
	for (const [frame, bodies] of rows) {
		if (frame !== lastFrame + 1) {
			before = new Map();
			landed.clear();
		}
		lastFrame = frame;
		const now = new Map();
		for (const { who, at, limbs: touching } of bodies) {
			now.set(who, at);
			const was = before.get(who);
			if (was) jumped.see(far(was, at), frame, who);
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
				slid.see(flat(landed.get(name), limb.at), frame, name);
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
	return [
		line(
			"feet-slide",
			"a foot or hand on the road stays where it landed",
			`${slides} units`,
			slid.value,
			slid.at,
			`${slid.who}; ${share}% of limbs were planted`,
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
