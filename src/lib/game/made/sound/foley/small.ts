// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What one thing does to another, and the small ones that belong to the hand:
 * paper, ink, stamps, a book bound in cloth.
 */
import { page, spread } from "./book";
import {
	type Bench,
	bar,
	crash,
	fall,
	hump,
	lerp,
	type Rng,
	STUFF,
	wander,
} from "./matter";

type Three = (b: Bench, k: number, r: Rng) => void;
const deed = (
	name: string,
	s: number,
	want: number,
	what: string,
	draw: Three,
	deep = false,
) =>
	page(`deed ${name}`, {
		n: 2,
		s,
		want,
		win: 0.2,
		...(deep && { deep: true as const }),
		what,
		draw: (b, k, r) => {
			draw(b, k, r);
			b.kind(0.3);
		},
	});
deed("steam", 1.8, 11, "water on something that glows", (b, k, r) => {
	const w = wander(r, 20);
	b.touch(0, 0.8, 0.01, 600, 7000);
	b.wash({
		at: 0,
		dur: 1.7,
		lo: (u) => lerp(1100, 500, u),
		hi: (u) => lerp(8500, 2600, u),
		gain: (u) => 0.9 * hump(0.04, 1.8)(u) * (0.6 + 0.6 * w(u)),
	});
	b.wash({ at: 0, dur: 0.8, lo: 90, hi: 420, gain: fall(2) });
	b.gloop(0, 0.9, 16, 0.4, [2, 9]);
	void k;
});
deed("chill", 1.4, 10, "it freezes from one end to the other", (b, k) => {
	b.crack(0, 0.7, { f: [500, 5200], stuff: STUFF.ice, n: 34, dur: 0.8 });
	b.pew(0, 0.2, { far: 1, low: 200, times: 2 });
	b.crunch(0, 0.9, 0.6, {
		size: [900, 5200],
		per: 700,
		gain: (u) => u * (1 - u) * 4,
	});
	b.ground(0, 74 + 8 * spread(k), 0.5, { q: 1.8 });
});
deed(
	"ash",
	1.6,
	11,
	"what was standing there falls in on itself",
	(b, k, r) => {
		b.ground(0, 66, 0.8, { q: 2 });
		b.fire(0, 0.8, 0.7, { size: 1.6, crackle: 2, gain: fall(1.4) });
		b.crunch(0.1, 1.3, 0.6, {
			size: [600, 4600],
			per: 700,
			even: 1,
			gain: hump(0.15, 1.5),
		});
		b.dust(0.05, 1.5, 0.4);
		void k;
		void r;
	},
);
deed("mush", 1, 8, "it goes soft", (b, k) => {
	b.gloop(0, 0.8, 18, 0.8, [4, 18]);
	b.splash(0, 0.4, 0.5, { dur: 0.4 });
	b.wash({
		at: 0,
		dur: 0.5,
		lo: 150,
		hi: 800 + 200 * spread(k),
		gain: (u) => 0.7 * fall(1.4)(u),
	});
});
deed("catch", 1.6, 12, "the fire goes over to it", (b, k) => {
	b.wash({
		at: 0,
		dur: 0.5,
		lo: 60,
		hi: (u) => 300 + 1700 * hump(0.2)(u),
		gain: (u) => 1.1 * hump(0.15, 1.6)(u),
	});
	b.fire(0, 1.5, 1, {
		size: 1.5 + spread(k),
		crackle: 2.2,
		gain: hump(0.1, 1.5),
	});
});
deed("melt", 1.5, 7, "ice lets go of it, in pieces and in drops", (b, k, r) => {
	b.crack(0, 0.4, { f: [700, 4200], stuff: STUFF.ice, n: 9, dur: 0.3 });
	b.gloop(0.1, 1.2, 22, 0.5, [1.5, 10]);
	b.wash({
		at: 0,
		dur: 1.2,
		lo: 300,
		hi: 2600,
		gain: (u) => 0.3 * hump(0.2, 1.4)(u),
	});
	void k;
	void r;
});
deed(
	"wake",
	1.4,
	11,
	"an eye, a breath in, and it is all of it awake",
	(b, k) => {
		b.throat(0, 1.2, 0.9, {
			f: (u) => 48 + 60 * u ** 1.5,
			m: 1.1,
			open: (u) => 0.1 + 0.7 * u,
			rough: 0.9,
			breath: 1.4,
			dirt: 0.5,
			gain: hump(0.75, 1),
		});
		b.ground(0.02, 58 + 6 * spread(k), 0.7, { q: 2.6 });
		b.crunch(0.05, 0.6, 0.4, { size: [260, 2200], per: 260 });
	},
	true,
);
deed("eat", 1.2, 11, "a bite, and down", (b, k, r) => {
	b.touch(0, 1, 0.006, 400, 6000);
	b.crunch(0, 0.16, 1.1, { size: [320, 3200], per: 900 });
	for (let i = 0; i < 4; i++) {
		b.strike(0.01 * i, bar(r, r.range(300, 760), STUFF.bone, 4), 0.3, 0.0003);
	}
	b.ground(0, 84, 0.8, { q: 1.4 });
	b.throat(0.35, 0.4, 0.5, {
		f: (u) => 90 - 34 * u,
		m: 0.8,
		open: () => 0.05,
		rough: 0.6,
		breath: 0.6,
	});
	b.gloop(0.3, 0.5, 6, 0.6, [6, 18]);
	void k;
});
deed(
	"shatter",
	1.7,
	14,
	"all of it at once, over the road",
	(b, k) => {
		b.crack(0, 1, {
			f: [420, 5600],
			stuff: k % 2 ? STUFF.ice : STUFF.glass,
			n: 44,
			dur: 0.5,
		});
		b.ground(0, 64, 0.9, { q: 2 });
		b.crunch(0, 0.5, 0.9, { size: [500, 6000], per: 1500 });
		b.rubble(0.15, 1, 24, 0.35, {
			f: [1200, 5200],
			stuff: STUFF.glass,
			back: 0.5,
		});
	},
	true,
);
deed("further", 1.4, 4, "it moves off", (b, k) => {
	b.wash({
		at: 0,
		dur: 1.3,
		lo: 100,
		hi: (u) => lerp(1100, 260, u),
		gain: (u) => 0.9 * hump(0.2, 1.6)(u),
	});
	b.ground(0.05, 62 + 8 * spread(k), 0.4, { q: 2 });
});
deed("grab", 0.9, 10, "it has something of mine", (b, k, r) => {
	b.touch(0, 0.9, 0.006, 400, 5000);
	b.ground(0, 90, 0.9, { q: 1.4 });
	b.rip(0.03, 0.28, 0.8, { from: 800, to: 2200 });
	b.flap(0.02, 0.8, 2);
	b.crunch(0, 0.12, 0.6, { size: [300, 2600], per: 900 });
	void k;
	void r;
});
deed("held", 2.2, 9, "a chain takes it all and doesn't give", (b, k, r) => {
	b.strike(
		0,
		crash(r, 170 + 30 * spread(k), { n: 60, tau: 0.35, top: 5200 }),
		0.26,
		0.0002,
	);
	b.chain(0, 0.2, 7, 0.6, { f: [300, 900] });
	b.ground(0, 74, 0.8, { q: 2 });
	b.creak(
		0.1,
		1.9,
		0.7,
		crash(r, 120, { n: 50, tau: 0.25, top: 3400 }),
		(u) => 46 - 26 * u + 8 * Math.sin(u * 20),
		{ loose: 0.35, gain: hump(0.15, 1.1), soft: 0.0006 },
	);
});
deed(
	"shut",
	2.6,
	16,
	"a book as heavy as a door is closed",
	(b, k) => {
		b.wash({ at: 0, dur: 0.22, lo: 120, hi: 1300, gain: (u) => 0.4 * u * u });
		const at = 0.0;
		b.ground(at, 50 + 5 * spread(k), 1.5, { q: 4, earth: 1.2 });
		b.ground(at, 96, 0.8, { q: 1.6, earth: 1 });
		b.wash({ at, dur: 0.18, lo: 130, hi: 2400, gain: fall(2.2), sharp: true });
		b.sheets(at + 0.02, 0.4, 0.4, 40);
		b.thunder(at + 0.05, 2.3, 0.45);
	},
	true,
);

/** One family. Soft, close, made of the same things. */
const ui = (name: string, s: number, want: number, what: string, draw: Three) =>
	page(`ui ${name}`, {
		n: 3,
		s,
		want,
		win: 0.1,
		what,
		draw: (b, k, r) => {
			draw(b, k, r);
			b.kind(0.35);
			b.cut({ over: 7000 });
		},
	});
const leaf = (b: Bench, at: number, dur: number, g: number, size = 1.2) =>
	b.sheets(at, dur, g, size, { per: 380, gain: hump(0.3, 1.4) });
const stamp = (b: Bench, at: number, g: number, f = 118) => {
	b.ground(at, f, 0.9 * g, { q: 1.1, bent: 1.3, earth: 1 });
	b.wash({
		at,
		dur: 0.05,
		lo: 180,
		hi: 1500,
		gain: (u) => 0.6 * g * (1 - u) ** 2,
		sharp: true,
	});
	b.touch(at, 0.18 * g, 0.004, 900, 4500);
};
const quill = (b: Bench, r: Rng, at: number, dur: number, g: number) =>
	b.scrape(
		at,
		dur,
		g,
		[
			[1500, 0.6, 0.0012],
			[2700, 1, 0.0009],
			[4200, 0.5, 0.0006],
		],
		(u) => 0.4 + 0.6 * Math.sin(u * 3.1) * r.range(0.9, 1.1),
		{ per: 1700, gain: hump(0.25, 1.2), dull: 3800 },
	);
const cover = (b: Bench, at: number, g: number) => {
	b.ground(at, 88, g, { q: 1.5, bent: 1.4, earth: 1.1 });
	b.wash({
		at,
		dur: 0.09,
		lo: 120,
		hi: 900,
		gain: (u) => 0.7 * g * (1 - u) ** 2,
		sharp: true,
	});
};
ui("look", 0.4, -9, "a leaf lifted", (b, k) =>
	leaf(b, 0, 0.2 + 0.06 * spread(k), 1),
);
ui("choose", 0.7, -1, "the stamp comes down on his name", (b, k) => {
	stamp(b, 0, 1, 96 + 12 * spread(k));
	leaf(b, 0.12, 0.25, 0.25);
});
ui("back", 0.5, -7, "the leaf goes back", (b, k) => {
	leaf(b, 0, 0.18, 0.8, 1.6);
	stamp(b, 0.14 + 0.02 * spread(k), 0.3, 140);
});
ui("pause", 0.6, -5, "the book is laid shut on a finger", (b, k) => {
	cover(b, 0, 0.7);
	leaf(b, 0.03, 0.2 + 0.05 * spread(k), 0.25);
});
ui("on", 0.6, -5, "and opened again", (b, k) => {
	leaf(b, 0, 0.26 + 0.05 * spread(k), 1, 2.4);
	stamp(b, 0.2, 0.3, 130);
});
ui("page", 0.8, -5, "a page of the last page", (b, k) => {
	b.sheets(0, 0.55 + 0.1 * spread(k), 1, 3, {
		gain: hump(0.55, 1.2),
		per: 300,
	});
	b.flap(0.3, 0.25, 0.9);
});
ui(
	"find",
	0.7,
	0,
	"a drawer of type, and something in it that wasn't",
	(b, k, r) => {
		b.strike(
			0,
			crash(r, 620 + 160 * spread(k), { n: 18, tau: 0.09, top: 5200 }),
			0.12,
			0.0005,
		);
		stamp(b, 0, 0.6, 128);
		b.strike(
			0.09,
			crash(r, 830, { n: 14, tau: 0.12, top: 5600 }),
			0.09,
			0.0006,
		);
		leaf(b, 0.05, 0.3, 0.3);
	},
);
ui("comma", 0.5, -3, "a small piece of lead set in the row", (b, k, r) => {
	b.strike(
		0,
		crash(r, 700 + 120 * spread(k), { n: 12, tau: 0.035, top: 4600 }),
		0.16,
		0.0004,
	);
	stamp(b, 0, 0.45, 150);
});
ui("spend", 0.6, -2, "and taken out of it", (b, k, r) => {
	quill(b, r, 0, 0.09, 0.5);
	b.strike(
		0.07,
		crash(r, 560 + 120 * spread(k), { n: 12, tau: 0.04, top: 4200 }),
		0.14,
		0.0004,
	);
	b.ground(0.07, 104, 0.6, { q: 1.6 });
});
ui("trade", 0.8, -2, "one pushed over, one drawn back", (b, k, r) => {
	b.scrape(
		0,
		0.2,
		0.4,
		[
			[420, 1, 0.003],
			[1200, 0.7, 0.0015],
		],
		fall(1),
		{ per: 1100 },
	);
	stamp(b, 0.2, 0.7, 116);
	b.scrape(
		0.32,
		0.18,
		0.3,
		[
			[520, 1, 0.003],
			[1400, 0.7, 0.0015],
		],
		fall(1),
		{ per: 1100 },
	);
	stamp(b, 0.48 + 0.02 * spread(k), 0.5, 134);
	void r;
});
page("ui unlock", {
	n: 3,
	s: 2.6,
	want: 4,
	win: 0.2,
	what: "a lock as old as the book, and the book opens by itself",
	draw: (b, k, r) => {
		b.strike(
			0,
			crash(r, 240 + 30 * spread(k), { n: 40, tau: 0.2, top: 4800 }),
			0.22,
			0.0004,
		);
		b.ground(0, 82, 0.7, { q: 1.6 });
		b.strike(
			0.21,
			crash(r, 330, { n: 30, tau: 0.14, top: 4600 }),
			0.16,
			0.0004,
		);
		b.creak(0.35, 0.7, 0.35, bar(r, 150, STUFF.wood, 6), (u) => 16 + 30 * u, {
			loose: 0.4,
		});
		cover(b, 1.02, 0.9);
		b.sheets(1.05, 0.9, 0.5, 10, { gain: hump(0.2, 1.4) });
		b.thunder(1.05, 1.4, 0.3);
		b.kind(0.35);
	},
});
ui(
	"fork",
	0.9,
	-1,
	"the road is folded open, one fold for each way",
	(b, k) => {
		for (let i = 0; i < 3; i++) {
			b.sheets(0.11 * i, 0.24, 0.8 - 0.15 * i, 6, {
				gain: hump(0.15, 1.6),
				per: 520,
			});
			stamp(b, 0.11 * i + 0.01, 0.4 - 0.08 * i, 104 + 10 * spread(k));
		}
	},
);
ui("took", 0.6, 1, "the others fall away", (b, k) => {
	stamp(b, 0, 1, 92);
	b.crunch(0.03, 0.4, 0.5, { size: [380, 2600], per: 200 + 100 * spread(k) });
});
ui("map", 0.9, -5, "a sheet as wide as the table", (b, k) => {
	b.sheets(0, 0.7 + 0.1 * spread(k), 1, 12, {
		gain: hump(0.35, 1.3),
		per: 460,
	});
	stamp(b, 0.5, 0.35, 120);
});
ui("wrote", 0.5, -5, "a word writes itself", (b, k, r) => {
	const n = 3 + (k % 2);
	for (let i = 0; i < n; i++) {
		quill(b, r, i * 0.085, 0.07, 0.8 - 0.1 * i);
	}
});
