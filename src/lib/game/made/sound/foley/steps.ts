// Written by scripts/game/port. The next run writes over any change made here.
/** A giant's foot. What a letter is to the road, this is to the ground. */
import { page, spread } from "./book";
import {
	type Bench,
	fall,
	hump,
	lerp,
	type Rng,
	STUFF,
	slab,
	wander,
} from "./matter";
/**
 * `size` 1 is the height of a house. The road is a chain of blocks: they jump
 * and come down one after the other, away from the foot.
 */
export function rattle(
	b: Bench,
	r: Rng,
	at: number,
	dur: number,
	n: number,
	g: number,
	size: number,
) {
	for (let i = 0; i < n; i++) {
		const u = (i + 0.7 * r.next()) / n;
		const t = at + dur * u ** 1.25;
		const e = g * (1 - u) ** 1.1 * r.range(0.45, 1);
		const f = r.range(118, 235) / size ** 0.25;
		const p = (i % 2 ? 1 : -1) * u * r.range(0.4, 1);
		const body = slab(
			f,
			{ eta: 0.03, hold: 26 },
			r.range(0.1, 0.9),
			r.range(0.1, 0.9),
			{ long: 1.7, n: 9, rng: r, warp: 0.08 },
		);
		b.strike(t, body, e, 0.0011, p);
		b.touch(t, e * 0.5, 0.006, 500, 4200, p);
		const again = r.range(0.03, 0.06);
		b.strike(t + again, body, e * 0.4, 0.0016, p);
		b.touch(t + again, e * 0.2, 0.004, 600, 3400, p);
	}
}
/**
 * Chosen: it lands all at once, and every second one rolls on to the front of
 * the foot. The surface goes, the ground is pushed, and everything else is an
 * answer to that.
 */
export function byfall(b: Bench, k: number, r: Rng, size: number) {
	const z = spread(k);
	const w = spread(k, 1);
	const f = (40 + 7 * z) / size ** 0.22;
	b.ground(0, f, 1.25, {
		q: 3 + size * 0.5,
		bent: 2.6,
		loose: 1.1,
		earth: 0.55,
	});
	b.ground(0.004, f * (2.05 + 0.3 * w), 0.6, {
		q: 1.6,
		bent: 2,
		loose: 0.6,
		earth: 0.4,
	});
	b.touch(0, 0.85, 0.05, 180, 2400);
	if (k % 2) {
		const t = 0.075 + 0.03 * w;
		b.ground(t, f * 1.2, 0.6, { q: 2.2, bent: 2.2, earth: 0.5 });
		b.touch(t, 0.4, 0.04, 160, 1700);
		b.crack(t, 0.24, {
			f: [260, 2300],
			stuff: STUFF.concrete,
			n: 9,
			dur: 0.2,
			snap: 0.7,
		});
	}
	b.crack(0, 0.55, {
		f: [210, 2600],
		stuff: STUFF.concrete,
		n: 26,
		dur: 0.3 + 0.2 * w,
		wide: 0.6,
	});
	b.air(0.01, 0.4 + 0.2 * size, 120 / size ** 0.3, 0.7, { peak: 0.12 });
	rattle(
		b,
		r,
		0.07 + 0.03 * z,
		0.75 * size ** 0.4,
		Math.round(8 + 5 * size),
		0.42,
		size,
	);
	b.rubble(0.16, 1.1 * size ** 0.5, Math.round(16 + 16 * size), 0.4, {
		f: [420, 3300],
		stuff: STUFF.concrete,
		first: 1.4,
	});
	b.dust(0.12, 1.5 + 0.7 * size, 0.24);
}
/**
 * The other idea, kept for the comparison: it is put down. The road groans
 * before it bears, then heel, sole and toes. The blow is 0.13 s in.
 */
export function byweight(b: Bench, k: number, r: Rng, size: number) {
	const z = spread(k);
	const w = spread(k, 1);
	const f = (28 + 5 * z) / size ** 0.4;
	b.creak(
		0,
		0.2,
		0.5,
		slab(130, { eta: 0.02, hold: 16 }, 0.3, 0.3 + 0.4 * w, { n: 9, rng: r }),
		(u) => lerp(26, 110, u),
		{ gain: (u) => u ** 1.6, loose: 0.5 },
	);
	b.air(0, 0.24, 90, 0.5, { peak: 0.55 });
	const at = 0.13;
	[
		[0, 1],
		[0.06 + 0.02 * z, 0.62],
		[0.13 + 0.03 * w, 0.4],
	].forEach(([t, g], i) => {
		b.ground(at + t, f * (1 + 0.24 * i), 1.1 * g, {
			q: 2.4,
			bent: 2.2,
			loose: 0.7,
			earth: 0.5,
		});
		b.touch(at + t, 0.45 * g, 0.045, 160, 1700);
		b.crack(at + t, 0.42 * g, {
			f: [240, 2300],
			stuff: STUFF.concrete,
			n: 12,
			dur: 0.24,
			wide: 0.6,
			snap: 0.7,
		});
	});
	b.scrape(
		at + 0.12,
		0.3,
		0.3,
		slab(180, STUFF.concrete, 0.4, 0.3, { n: 10, rng: r }),
		hump(0.3),
		{ per: 1100 },
	);
	rattle(
		b,
		r,
		at + 0.16,
		0.8 * size ** 0.4,
		Math.round(7 + 4 * size),
		0.34,
		size,
	);
	b.rubble(at + 0.2, 1.1 * size ** 0.5, Math.round(12 + 12 * size), 0.36, {
		f: [420, 3000],
		stuff: STUFF.concrete,
		first: 1.3,
	});
	b.dust(at + 0.1, 1.5 + 0.7 * size, 0.24);
}
page("step huge", {
	n: 6,
	s: 3.4,
	sides: 2,
	want: 21,
	win: 0.2,
	deep: true,
	what: "a foot as large as a house: the tarmac goes, the ground is pushed, the blocks of the road jump and land, stones, dust",
	draw: (b, k, r) => {
		byfall(b, k, r, 1.8);
		b.crunch(0, 0.7, 0.8, {
			size: [160, 2600],
			per: 900,
			gain: hump(0.05, 1.6),
			wide: 0.8,
		});
		b.thunder(0.05, 3, 0.4, { hi: 320 });
		b.mass(0.2, 0.1);
	},
});
page("step large", {
	n: 6,
	s: 2.2,
	sides: 2,
	want: 16,
	win: 0.2,
	deep: true,
	what: "a foot as large as a cart: the same, quicker over",
	draw: (b, k, r) => {
		byfall(b, k, r, 0.8);
		b.crunch(0, 0.4, 0.8, {
			size: [220, 3000],
			per: 900,
			gain: hump(0.05, 1.6),
			wide: 0.8,
		});
		b.thunder(0.04, 2, 0.3, { hi: 380 });
		b.mass(0.2, 0.1);
	},
});
page("step small", {
	n: 6,
	s: 0.9,
	want: 5,
	win: 0.1,
	what: "something the size of a man or a dog: a pad, a claw, grit",
	draw: (b, k, r) => {
		const z = spread(k);
		b.ground(0, 86 + 22 * z, 0.8, { q: 1.3, bent: 1.6, earth: 0.4 });
		b.touch(0, 0.9, 0.012, 260, 1900);
		for (let i = 0; i < 3; i++) {
			b.strike(
				0.006 + 0.012 * i * r.range(0.6, 1.4),
				slab(900 + 500 * r.next(), STUFF.bone, 0.3, 0.4, { n: 4, rng: r }),
				0.18,
				0.0002,
			);
		}
		b.scrape(
			0.05,
			0.12,
			0.09,
			slab(420, STUFF.concrete, 0.4, 0.3, { n: 7, rng: r }),
			fall(1),
			{ per: 700 },
		);
		b.rubble(0.06, 0.2, 4, 0.22, { f: [1100, 3400], stuff: STUFF.concrete });
	},
});
void wander;
