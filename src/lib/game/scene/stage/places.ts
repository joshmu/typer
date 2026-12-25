/** Nine places from three. The field, the library and the harbour are built; the other six borrow one of those, and each has its own light,
 * its own colours over the borrowed shapes, and one large thing that is found nowhere else. When a place gets scenery of its own, give it here. */
import type { Model, Part } from "../road/kit";
import type { Sky } from "../road/light";
import { type Place as Built, type Land, PLACES as MADE } from "../road/places";
import * as S from "./scenery";

type Kind = S.Sight;

export interface Place extends Omit<Built, "id" | "kinds"> {
	id: string;
	base: keyof typeof MADE;
	kinds: Kind[];
	/** What the light turns into further through the ride. */
	later?: Sky[];
}
const ss = (a: number, b: number, v: number) => {
	const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
	return k * k * (3 - 2 * k);
};
export const mix = (a: number, b: number, k: number) => {
	const f = (s: number) =>
		Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
	return (f(16) << 16) | (f(8) << 8) | f(0);
};
const grey = (c: number) =>
	((c >> 16) & 255) * 0.35 + ((c >> 8) & 255) * 0.5 + (c & 255) * 0.15;
/** Mostly green, so it is a leaf or a blade. */
const leafy = (c: number) =>
	((c >> 8) & 255) >= ((c >> 16) & 255) - 6 &&
	((c >> 8) & 255) > (c & 255) + 14;
type Tint = (colour: number, top: boolean) => number;
/** The same shape in other colours. Shapes are built by calling a model, so the colours can be changed on their way in. */
function dyed(k: Kind, tint: Tint, more: Partial<Kind> = {}): Kind {
	const at: Record<string, number> = {
		box: 3,
		slab: 3,
		tube: 3,
		ball: 1,
		card: 1,
	};
	return {
		...k,
		...more,
		model: (m) => {
			const p: Model = new Proxy(m, {
				get: (o, n: string) => {
					const f = (o as unknown as Record<string, unknown>)[n];
					if (typeof f !== "function") {
						return f;
					}
					const i = at[n];
					return (...a: unknown[]) => {
						if (i !== undefined) {
							a[i] = tint(a[i] as number, false);
							const part = a[i + 1] as Part | undefined;
							if (part?.top !== undefined) {
								a[i + 1] = { ...part, top: tint(part.top, true) };
							}
						}
						if (n === "add") {
							(a[0] as (m: Model) => void)(p);
							return p;
						}
						const r = (f as (...x: unknown[]) => unknown).apply(o, a);
						return r === o ? p : r;
					};
				},
			});
			k.model(p);
		},
	};
}
const pick = (
	from: Built,
	names: string[],
	tint: Tint,
	more: Partial<Kind> = {},
) =>
	from.kinds
		.filter((k) => names.includes(k.name))
		.map((k) => dyed(k, tint, more));
/** The borrowed land in other colours, and lifted or lowered. */
const over =
	(b: Built, f: (l: Land, x: number, z: number, away: number) => Land) =>
	(x: number, z: number, away: number) =>
		f(b.land(x, z, away), x, z, away);
const { field, library, harbour } = MADE;
const own = (b: Built): Place => ({ ...b, base: b.id });

/* the winter: the field a season on. Snow lies on everything that looks up. One thing: firs bent under snow. */
const snow: Tint = (c, top) =>
	top
		? mix(c, 0xf2f6fa, 0.86)
		: leafy(c)
			? mix(c, 0x5f7a80, 0.6)
			: mix(c, 0x8fa0ac, 0.25);
const fir: Kind = {
	name: "snow fir",
	step: 7.5,
	z: [-9.5, -24],
	size: [0.9, 1.7],
	patch: 1.8,
	shadow: true,
	model: (m) => {
		m.tube(0.2, 0.14, 1, 0x4d4038, {}, 6);
		for (let i = 0; i < 4; i++) {
			const r = 1.55 - i * 0.34;
			m.tube(
				r,
				0.16,
				1.15,
				0x46625f,
				{ at: [0, 0.7 + i * 0.78, 0], rot: [0, i, 0], top: 0x5e7c78 },
				8,
			).tube(
				r * 0.8,
				0.1,
				0.62,
				0xeef4f8,
				{ at: [0, 1.28 + i * 0.78, 0], rot: [0.06, i, 0.05], top: 0xffffff },
				8,
			);
		}
	},
};
const flakes: Kind = {
	name: "snowflakes",
	step: 0.55,
	z: [6, -22],
	air: [0.5, 9],
	does: 3,
	speed: 0.9,
	floor: null,
	size: [0.8, 1.7],
	model: (m) => {
		m.card(
			[
				[-0.05, 0, 0],
				[0.05, 0, 0],
				[0, 0.09, 0],
			],
			0xffffff,
			{ glow: 0.5 },
		).card(
			[
				[0, 0, -0.05],
				[0, 0, 0.05],
				[0, 0.09, 0],
			],
			0xffffff,
			{ glow: 0.5 },
		);
	},
};
const winter: Place = {
	id: "winter",
	base: "field",
	name: "the winter",
	wind: 0.8,
	road: { block: 0x33393f, ink: 0xf8f4ea },
	sky: {
		mist: 0xc3d0d8,
		top: 0x71879b,
		near: 32,
		far: 112,
		sun: 0xfff0d6,
		sunPower: 2.5,
		above: 0xe2ecf4,
		below: 0x8b98a6,
		fill: 1.35,
		disc: 0.7,
		roof: 0,
	},
	land: over(field, (l, x, z, away) => {
		const drift = Math.sin(x * 0.17 + z * 0.09) * Math.sin(z * 0.13 - x * 0.04);
		return {
			y: l.y + drift * 0.25 * ss(3, 9, Math.abs(away)),
			colour: mix(
				l.colour,
				mix(0xdfe8ee, 0xf6f8f8, 0.5 + drift * 0.5),
				Math.abs(away) < 2.6 ? 0.62 : 0.93,
			),
			marks: [l.marks[0] * 0.22, 0, 0, 0],
		};
	}),
	kinds: [
		fir,
		flakes,
		...pick(field, ["tree", "fence", "cloud"], snow),
		...S.winter,
	],
};

/* the nursery: the library, painted for somebody small, at bedtime. One thing: letter blocks as big as houses. */
const SWEET = [
	0xe3b7a6, 0xd9c48e, 0xa9bfa2, 0xc3aec4, 0xe8dcc6, 0xc99f88, 0xb7c3b6,
];
const sweet: Tint = (c, top) => {
	const g = grey(c) / 255;
	return mix(
		SWEET[(c * 7 + (c >> 9)) % SWEET.length],
		top ? 0xfff6e6 : 0x6b5564,
		top ? 0.4 : Math.max(0.42 - g * 0.45, 0),
	);
};
const blocks: Kind = {
	name: "letter blocks",
	step: 13,
	z: [-8.6, -12.5],
	size: [0.95, 1.35],
	yaw: [-0.25, 0.25],
	patch: 2.6,
	shadow: true,
	model: (m) => {
		for (const [x, y, z, r, c, d] of [
			[-1.15, 1, 0, 0.12, 0xdca98f, 0xf6e7cf],
			[1.1, 1, 0.15, -0.2, 0x9fb79a, 0xf6e7cf],
			[0, 3, 0.05, 0.3, 0xd8c283, 0xfaf0dc],
		] as const) {
			m.box(
				2,
				2,
				2,
				c,
				{ at: [x, y, z], rot: [0, r, 0], top: mix(c, 0xffffff, 0.25) },
				0.16,
			)
				.box(
					1.5,
					1.5,
					0.12,
					d,
					{ at: [x + Math.sin(r), y, z + Math.cos(r)], rot: [0, r, 0] },
					0.04,
				)
				.tube(
					0.42,
					0.42,
					0.1,
					mix(c, 0x3a2b30, 0.25),
					{
						at: [x + Math.sin(r) * 1.05, y - 0.05, z + Math.cos(r) * 1.05],
						rot: [Math.PI / 2, 0, -r],
					},
					12,
				);
		}
		m.ball(0.75, 0xc9a7c0, { at: [2.9, 0.75, 0.7], top: 0xf2dcea }, 2);
	},
};
const mobile: Kind = {
	name: "hanging stars",
	step: 8,
	z: [-6.8, -11],
	air: [6, 9],
	floor: null,
	size: [0.9, 1.3],
	glow: [[[0, 0, 0], 2.6, 0xffd9a6, 0.5]],
	model: (m) => {
		m.tube(0.02, 0.02, 20, 0xcdb9a6, { at: [0, 0.5, 0] }, 3);
		for (let i = 0; i < 5; i++) {
			const a = (i / 5) * Math.PI * 2;
			m.card(
				[
					[Math.sin(a - 0.55) * 0.3, Math.cos(a - 0.55) * 0.3, 0],
					[Math.sin(a) * 0.75, Math.cos(a) * 0.75, 0],
					[Math.sin(a + 0.55) * 0.3, Math.cos(a + 0.55) * 0.3, 0],
					[0, 0, 0.1],
				],
				0xffe9b8,
				{ glow: 1.1 },
			);
		}
	},
};
const nursery: Place = {
	id: "nursery",
	base: "library",
	name: "the nursery",
	wind: 0.3,
	road: { block: 0x4a3440, ink: 0xfff2dc },
	sky: {
		mist: 0xb48d93,
		top: 0x4a4468,
		near: 36,
		far: 118,
		sun: 0xffd9b0,
		sunPower: 2.5,
		above: 0xd9bfd0,
		below: 0x7a5a5c,
		fill: 1.35,
		disc: 0,
		roof: 0,
	},
	land: over(library, (l, x, z, away) => {
		const ring = Math.sin(
			Math.hypot(((x + 400) % 34) - 17, ((z + 400) % 30) - 15) * 0.62,
		);
		return {
			y: l.y * 0.985,
			colour:
				Math.abs(away) < 2.4
					? 0xcfae98
					: ring > 0.25
						? 0xd8b09c
						: ring > -0.35
							? 0xe9d3ba
							: 0xbb9aa6,
			marks: [0.25, 0, 0, 0],
		};
	}),
	kinds: [
		blocks,
		mobile,
		...pick(library, ["candle", "motes"], sweet),
		...S.nursery,
	],
};

/* the circus: the field at night. One thing: the big top, striped, with lamps along its ropes. */
const night: Tint = (c, top) =>
	mix(c, top ? 0x6e5f6e : 0x35304a, top ? 0.3 : 0.45);
const tent: Kind = {
	name: "big top",
	step: 34,
	z: [-24, -29],
	size: [1.5, 1.8],
	yaw: [-0.2, 0.2],
	patch: 7,
	shadow: true,
	jitter: 0.12,
	glow: [
		[[0, 1.3, 4.6], 3.4, 0xffc070, 0.75],
		[[0, 8.6, 0], 1.4, 0xffe2a0, 0.8],
		[[-3.6, 3.3, 3], 1, 0xffd08a, 0.7],
		[[3.6, 3.3, 3], 1, 0xffd08a, 0.7],
	],
	model: (m) => {
		const n = 16;
		for (let i = 0; i < n; i++) {
			const a = (i / n) * Math.PI * 2;
			const b = ((i + 1) / n) * Math.PI * 2;
			const c = i % 2 ? 0xf2e4c4 : 0x8a5f8c;
			const p = (r: number, y: number, q: number): [number, number, number] => [
				Math.sin(q) * r,
				y,
				Math.cos(q) * r,
			];
			m.card(
				[p(4.6, 0, a), p(4.6, 0, b), p(4.6, 3, b), p(4.6, 3, a)],
				mix(c, 0x2a2030, 0.12),
				{ top: c },
			);
			m.card(
				[p(5.1, 2.8, a), p(5.1, 2.8, b), p(1.9, 5.6, b), p(1.9, 5.6, a)],
				c,
				{ top: mix(c, 0xffffff, 0.2) },
			);
			m.card(
				[p(1.9, 5.6, a), p(1.9, 5.6, b), p(0.05, 8.2, b), p(0.05, 8.2, a)],
				c,
				{ top: mix(c, 0xffffff, 0.3) },
			);
		}
		m.card(
			[
				[-0.9, 0, 4.72],
				[0.9, 0, 4.72],
				[0, 2.5, 4.72],
			],
			0xffc673,
			{ glow: 1.4 },
		)
			.tube(0.05, 0.04, 1.3, 0xb08d45, { at: [0, 8, 0] }, 5)
			.card(
				[
					[0, 9.2, 0],
					[0, 8.6, 0],
					[1.1, 8.9, 0],
				],
				0xf0c060,
				{ move: { kind: "sway", amount: 0.12, pivot: [0, 8.9, 0] } },
			);
	},
};
const booth: Kind = {
	name: "striped booth",
	step: 12,
	z: [-9.5, -13],
	size: [0.95, 1.2],
	yaw: [-0.3, 0.3],
	patch: 1.7,
	shadow: true,
	glow: [[[0, 1.7, 0.9], 1.6, 0xffc070, 0.7]],
	model: (m) => {
		m.box(2.2, 1.1, 1.3, 0x6b4a63, { at: [0, 0.55, 0] }, 0.06);
		for (const x of [-1, 1]) {
			m.box(0.1, 2.4, 0.1, 0xb08d45, { at: [x, 1.2, 0.55] }, 0.02);
		}
		for (let i = 0; i < 6; i++) {
			m.box(
				0.4,
				0.1,
				1.7,
				i % 2 ? 0xf2e4c4 : 0x9a7a4a,
				{
					at: [-1 + i * 0.4, 2.45, 0.25],
					rot: [0.3, 0, 0],
					top: i % 2 ? 0xfff6e0 : 0xb8935a,
				},
				0.03,
			);
		}
	},
};
const lamps: Kind = {
	name: "strung lamps",
	step: 3.6,
	z: [-6.6, -6.8],
	jitter: 0,
	air: [4.6, 4.7],
	floor: null,
	yaw: [0, 0.01],
	glow: [[[0, -0.35, 0], 0.95, 0xffc873, 0.85]],
	model: (m) => {
		m.box(3.62, 0.03, 0.03, 0x2a2030, { at: [0, 0, 0] }, 0.01)
			.ball(0.16, 0xffe3a8, { at: [0, -0.3, 0], glow: 1.8 }, 1)
			.ball(0.1, 0xf2c4d8, { at: [1.75, -0.22, 0], glow: 1.4 }, 1);
	},
};
const circus: Place = {
	id: "circus",
	base: "field",
	name: "the circus",
	wind: 0.6,
	road: { block: 0x3a2a3c, ink: 0xfff0d0 },
	sky: {
		mist: 0x6a5266,
		top: 0x1f1b38,
		near: 36,
		far: 116,
		sun: 0xffd2a0,
		sunPower: 2.4,
		above: 0xa58fb0,
		below: 0x5a4048,
		fill: 1.35,
		disc: 0,
		roof: 0,
	},
	land: over(field, (l, _x, _z, away) => ({
		y: l.y * 0.96,
		colour: mix(
			l.colour,
			Math.abs(away) < 9 ? 0x8c7468 : 0x55505a,
			Math.abs(away) < 9 ? 0.86 : 0.75,
		),
		marks: [l.marks[0] * 0.3, 0, 0, 0],
	})),
	kinds: [tent, booth, lamps, ...pick(field, ["ridge"], night), ...S.circus],
};

/* the valley: the field between walls of rock, where words come back. One thing: tall stones that lean in to listen. */
const moss: Tint = (c, top) =>
	leafy(c) ? mix(c, top ? 0x9fb58a : 0x3f6358, 0.55) : mix(c, 0x7d8a80, 0.35);
const listener: Kind = {
	name: "listening stone",
	step: 12,
	z: [-10, -19],
	size: [0.9, 1.7],
	yaw: [-0.3, 0.3],
	patch: 2,
	sink: 0.3,
	shadow: true,
	model: (m) => {
		m.ball(
			1.25,
			0x6f7a72,
			{
				at: [0, 2.2, 0],
				scale: [0.72, 1.9, 0.6],
				rot: [0.16, 0, 0.05],
				top: 0xb3bfae,
			},
			2,
			0.16,
		)
			.ball(
				0.42,
				0x4d5a55,
				{ at: [0.1, 2.9, 0.72], scale: [0.75, 1.25, 0.35], open: true },
				2,
			)
			.ball(0.7, 0x7d8a78, { at: [1.2, 0.25, 0.3], top: 0xa8b59a }, 1, 0.3);
	},
};
const wall: Kind = {
	name: "valley wall",
	step: 21,
	z: [-46, -54],
	size: [1.1, 1.6],
	tall: [0.9, 1.5],
	yaw: [-0.25, 0.25],
	sink: 4,
	model: (m) => {
		for (const [x, y, r, s] of [
			[-6, 8, 9, 1.5],
			[5, 7, 8, 1.7],
			[0, 15, 6.5, 1.3],
		] as const) {
			m.ball(
				r,
				0x66786f,
				{ at: [x, y, 0], scale: [1, s, 0.55], top: 0x9db39a },
				2,
				0.28,
			);
		}
	},
};
const valley: Place = {
	id: "valley",
	base: "field",
	name: "the valley",
	wind: 0.7,
	road: { block: 0x2f3a36, ink: 0xf4f4e2 },
	sky: {
		mist: 0xa9bfae,
		top: 0x55798a,
		near: 26,
		far: 104,
		sun: 0xfff0c8,
		sunPower: 2.8,
		above: 0xcfe0da,
		below: 0x56665a,
		fill: 1.3,
		disc: 0.5,
		roof: 0,
	},
	land: over(field, (l, x, z, away) => ({
		y: l.y + ss(16, 60, Math.abs(away)) * 5,
		colour: mix(
			l.colour,
			mix(0x7f9468, 0x5d7a62, 0.5 + 0.5 * Math.sin(x * 0.06 + z * 0.05)),
			Math.abs(away) < 2.4 ? 0.3 : 0.75,
		),
		marks: [0.12, 0, 0, 0],
	})),
	kinds: [
		listener,
		wall,
		...pick(field, ["tree", "daisies", "cloud", "rooks"], moss),
		...S.valley,
	],
};

/* the mirror: the harbour with nothing in it but light, on water that does not move. One thing: standing mirrors. */
const pale: Tint = (c, top) => mix(c, top ? 0xf3eef4 : 0x8f88a0, 0.62);
const glass: Kind = {
	name: "standing mirror",
	step: 10,
	z: [-8.5, -15],
	size: [1, 1.6],
	yaw: [-0.5, 0.5],
	patch: 1.5,
	sink: 0,
	shadow: true,
	glow: [[[0, 3, 0.3], 2, 0xe8e0ff, 0.35]],
	model: (m) => {
		for (let i = 0; i < 14; i++) {
			const a = (i / 14) * Math.PI * 2;
			m.box(
				0.62,
				0.3,
				0.34,
				0xb39a6a,
				{
					at: [Math.sin(a) * 1.35, 3 + Math.cos(a) * 2.1, 0],
					rot: [0, 0, -a],
					top: 0xe6d5a4,
				},
				0.08,
			);
		}
		m.ball(
			1,
			0xd9deea,
			{
				at: [0, 3, 0],
				scale: [1.3, 2.05, 0.08],
				top: 0xffffff,
				glow: 0.35,
				open: true,
			},
			2,
		)
			.box(
				0.2,
				1.2,
				0.2,
				0x8d7650,
				{ at: [-0.7, 0.55, 0.1], rot: [0, 0, 0.2] },
				0.04,
			)
			.box(
				0.2,
				1.2,
				0.2,
				0x8d7650,
				{ at: [0.7, 0.55, 0.1], rot: [0, 0, -0.2] },
				0.04,
			);
	},
};
const mirror: Place = {
	id: "mirror",
	base: "harbour",
	name: "the mirror",
	wind: 0.25,
	road: { block: 0x3b3848, ink: 0xfbf4f0 },
	sky: {
		mist: 0xcdc3d2,
		top: 0x8f93b8,
		near: 30,
		far: 112,
		sun: 0xfff0e2,
		sunPower: 2.5,
		above: 0xe6e0f0,
		below: 0x6e6a80,
		fill: 1.4,
		disc: 1,
		roof: 0,
	},
	land: over(harbour, (l, _x, _z, away) => {
		const wet = Math.max(l.marks[2], ss(2.2, 4.5, Math.abs(away)));
		return {
			y: lerp(l.y, -3.7, ss(2.2, 5, Math.abs(away))),
			colour: mix(0xb9aebb, 0x8b8fb0, wet),
			marks: [0, 0, wet, wet * 0.35],
		};
	}),
	kinds: [glass, ...pick(harbour, ["cloud bank"], pale), ...S.mirror],
};

/* the last page: the field after the light has gone out of it. One thing: full stops, half sunk, that used to be the ends of other stories. */
const ash: Tint = (c, top) =>
	mix(c, top ? 0x8a7280 : 0x2c2530, top ? 0.55 : 0.7);
const stop: Kind = {
	name: "old full stop",
	step: 9.5,
	z: [-9, -21],
	size: [0.7, 1.9],
	patch: 2,
	sink: 0.35,
	shadow: true,
	model: (m) => {
		m.ball(1.3, 0x1d1714, { at: [0, 0.75, 0], top: 0x4a3a34 }, 3)
			.box(
				0.5,
				0.09,
				0.08,
				0x0f0b0a,
				{ at: [-0.45, 1.25, 1.1], rot: [0, -0.35, 0.12] },
				0.03,
			)
			.box(
				0.5,
				0.09,
				0.08,
				0x0f0b0a,
				{ at: [0.45, 1.25, 1.1], rot: [0, 0.35, -0.12] },
				0.03,
			);
	},
};
const last: Place = {
	id: "last",
	base: "field",
	name: "the last page",
	wind: 0.4,
	road: { block: 0x2a1f1d, ink: 0xffeed2 },
	sky: {
		mist: 0x6d5560,
		top: 0x191626,
		near: 34,
		far: 112,
		sun: 0xffdcb8,
		sunPower: 2.7,
		above: 0x9a8a9c,
		below: 0x4a3a40,
		fill: 1.25,
		disc: 1,
		roof: 0,
	},
	land: over(field, (l, _x, _z, away) => ({
		y: l.y,
		colour: mix(l.colour, Math.abs(away) < 2.6 ? 0xa3948a : 0x544a52, 0.88),
		marks: [0, Math.abs(away) > 4 ? 0.85 : 0, 0, 0],
	})),
	kinds: [stop, ...pick(field, ["poplar", "seeds"], ash), ...S.last],
};
function lerp(a: number, b: number, k: number) {
	return a + (b - a) * k;
}

/* The hour and the weather move on while a place is ridden through: what the first sky becomes, and what that becomes. */
const turn = (p: Place, ...to: Partial<Sky>[]): Place => {
	let s = p.sky;
	return { ...p, later: to.map((t) => (s = { ...s, ...t })) };
};
const LATER: Record<string, Partial<Sky>[]> = {
	field: [
		{
			mist: 0xd9cba4,
			top: 0x6f9aa6,
			sun: 0xffe6bd,
			sunPower: 3.2,
			above: 0xdfe8e6,
		},
		{
			mist: 0xd9936a,
			top: 0x5d6f8c,
			sun: 0xffbf86,
			sunPower: 3,
			above: 0xc9c0cc,
			below: 0x74503c,
		},
	],
	library: [{ mist: 0x4d3a3c, top: 0x141322, sun: 0xffc27e, above: 0xa08a86 }],
	harbour: [
		{
			mist: 0xaab3ae,
			top: 0x5b7580,
			near: 28,
			far: 104,
			sun: 0xfff0d8,
			sunPower: 2.4,
		},
		{
			mist: 0xd0a184,
			top: 0x5a6484,
			near: 34,
			far: 122,
			sun: 0xffc998,
			sunPower: 2.8,
			above: 0xc9c2c8,
		},
	],
	winter: [
		{
			mist: 0xb4b9cc,
			top: 0x4c5a80,
			sun: 0xffdcc0,
			sunPower: 2.3,
			above: 0xcfd6ec,
		},
	],
	nursery: [{ mist: 0x8a7390, top: 0x302e56, sun: 0xffcf9e, above: 0xbca8cc }],
	circus: [{ mist: 0x4e4460, top: 0x12122c, sun: 0xffc890, above: 0x9080a8 }],
	valley: [
		{
			mist: 0xc3bf9c,
			top: 0x5d7f8a,
			near: 34,
			far: 120,
			sun: 0xffe0a8,
			sunPower: 3,
		},
	],
	mirror: [{ mist: 0xe0bdb8, top: 0x7f7fae, sun: 0xffdcc4 }],
};
const placed: Record<string, Place> = {
	field: {
		...own(field),
		kinds: [
			...field.kinds.map(
				(k): Kind => (k.name === "wood" ? { ...k, along: [390, 495, 390] } : k),
			),
			...S.field,
		],
	},
	library: own(library),
	harbour: own(harbour),
	winter,
	nursery,
	circus,
	valley,
	mirror,
	last,
};
export const PLACES: Record<string, Place> = Object.fromEntries(
	Object.entries(placed).map(([id, p]) => [id, turn(p, ...(LATER[id] ?? []))]),
);
export const placeOf = (id: string): Place => PLACES[id] ?? PLACES.field;
