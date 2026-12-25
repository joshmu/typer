// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the library is built of. Metres and kilograms throughout: a book is
 * seven metres tall and weighs as much as a lorry, and the rider is a rider.
 * Three cases stand near the road and are built in full: pegged oak, boards
 * that have sagged under what they carry, iron put on where the oak has split,
 * books of which no two are the same, and gaps. They have no backs, so what is
 * seen between the books is the light behind them. Everything further off is
 * the same case with less said about it.
 *
 * Every book, board, ladder and card in here is also written down in `LOOSE`:
 * its size, its mass, where it stands, what holds it and what it takes to break
 * it off. `Crowd.take(slot, part)` takes one off one case, and gives where it
 * was; `Hall.drop` (hall.ts) shows it done. Nothing here moves by itself.
 */
import * as THREE from "three";
import { Model, type Part, type V3 } from "../../road/kit";
import type { Sight } from "../scenery";

/**
 * One thing that can come away. Everything in the space of the prop it belongs
 * to, before that prop's own size.
 */
export interface Loose {
	/** The number to take it off with: 1 to 24, on `kind`. */
	part: number;
	kind: string;
	what: "book" | "board" | "card" | "ladder" | "hook" | "scroll";
	/** Its middle, how it is turned (radians), and its whole size. */
	at: V3;
	turn: V3;
	size: V3;
	/** kg */
	mass: number;
	/**
	 * What keeps it there. `rests` slides off once the board under it goes, or it
	 * is pushed past its middle; `pegged` and `strapped` have to be broken first;
	 * `hangs` swings from `hinge`.
	 */
	hold: "rests" | "leans" | "pegged" | "strapped" | "hangs";
	hinge?: V3;
	/** Newtons, along the way it is weakest, before the hold gives. */
	breaks: number;
	/** The board it stands on, if that can come away too. */
	on?: number;
	colour: number;
}
/** By the name of the prop. */
export const LOOSE: Record<string, Loose[]> = {};
/**
 * kg a cubic metre. Paper that has been shut for a long time is nearly wood.
 */
const PAPER = 720;
const OAK = 760;
const IRON = 7800;

const POST = 0x44362a;
const PLANK = 0x4f3d2d;
const EDGE = 0x57432d;
const FE = 0x24262a;
const LEAF = 0xc9b78f;
const LEAF2 = 0xa8946c;
const CARD = 0xd9ceb0;
/**
 * Bindings: hide, faded cloth, one bottle green, one that was red. Close in
 * value, so that a case is one dark thing and not a paint chart.
 */
const HIDE = [
	0x6f4f36, 0x57574e, 0x7e603f, 0x455751, 0x874639, 0x665545, 0x574239,
	0x736f57,
];
/** The same numbers for the same case, always. */
const dice = (seed: number) => {
	let s = seed;
	return () => {
		s = (Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917) >>> 0;
		return s / 4294967296;
	};
};
const RAD = Math.PI / 180;

/** A board that has carried too much for too long. */
function bowed(w: number, h: number, d: number, sag: number, twist = 0) {
	const g = new THREE.BoxGeometry(w, h, d, 8, 1, 1);
	g.deleteAttribute("uv");
	const p = g.getAttribute("position");
	for (let i = 0; i < p.count; i++) {
		const k = p.getX(i) / (w / 2);
		p.setY(i, p.getY(i) - sag * (1 - k * k) + twist * k * p.getZ(i));
	}
	g.computeVertexNormals();
	return g;
}
/** The end of a board that did not break clean. */
function broken(
	w: number,
	h: number,
	d: number,
	sign: number,
	r: () => number,
) {
	const g = new THREE.BoxGeometry(w, h, d, 3, 2, 5);
	g.deleteAttribute("uv");
	const p = g.getAttribute("position");
	const teeth = Array.from({ length: 24 }, () => r());
	for (let i = 0; i < p.count; i++) {
		if (p.getX(i) * sign > w / 2 - 0.01) {
			p.setX(
				i,
				p.getX(i) -
					sign *
						1.7 *
						teeth[
							(Math.round((p.getZ(i) / d + 0.5) * 5) * 3 +
								Math.round((p.getY(i) / h + 0.5) * 2)) %
								24
						],
			);
		}
	}
	g.computeVertexNormals();
	return g;
}

class Maker {
	readonly list: Loose[] = [];
	private n = 0;
	readonly r: () => number;
	constructor(
		readonly m: Model,
		readonly name: string,
		seed: number,
		/** Nothing far off is loose. */
		readonly near = true,
	) {
		this.r = dice(seed);
	}
	/** A number for something loose, while there are any left. */
	loose(o: Omit<Loose, "part" | "kind">): number | undefined {
		if (!this.near || this.n >= 24) {
			return undefined;
		}
		const part = ++this.n;
		this.list.push({ part, kind: this.name, ...o });
		return part;
	}
	done() {
		if (this.near) {
			LOOSE[this.name] = this.list;
		}
	}
	/**
	 * One book on end, its foot at `x`, `y`, leaning by `lean`. Seen from the
	 * road it shows its spine or, as the oldest were kept, the cut edge of its
	 * leaves.
	 */
	book(
		x: number,
		y: number,
		w: number,
		h: number,
		d: number,
		z: number,
		lean = 0,
		o: { fore?: boolean; loose?: boolean; on?: number; colour?: number } = {},
	) {
		const { m, r } = this;
		const c = o.colour ?? HIDE[Math.floor(r() * HIDE.length)];
		const s = lean < 0 ? 1 : -1; /* it turns about the corner it stands on */
		const foot = s * (w / 2);
		const mid = (dx: number, dy: number, dz: number): V3 => {
			const a = dx - foot;
			return [
				x + foot + a * Math.cos(lean) - dy * Math.sin(lean),
				y + a * Math.sin(lean) + dy * Math.cos(lean),
				z + dz,
			];
		};
		const rot: V3 = [0, 0, lean];
		const loose = o.loose
			? this.loose({
					what: "book",
					at: mid(0, h / 2, 0),
					turn: rot,
					size: [w, h, d],
					mass: Math.round(w * h * d * PAPER),
					hold: Math.abs(lean) > 0.02 ? "leans" : "rests",
					breaks: Math.round(w * h * d * PAPER * 9.81 * 0.35),
					on: o.on,
					colour: c,
				})
			: undefined;
		const p = (dx: number, dy: number, dz: number, more: Part = {}): Part => ({
			at: mid(dx, dy, dz),
			rot,
			loose,
			...more,
		});
		if (!this.near) {
			m.slab(
				w,
				h,
				d,
				o.fore ? LEAF2 : c,
				p(0, h / 2, 0, { surf: o.fore ? "leaves" : "cover" }),
			);
			return;
		}
		if (o.fore) {
			const b = Math.max(0.16, w * 0.09);
			for (const k of [-1, 1]) {
				m.box(
					b,
					h,
					d,
					c,
					p(k * (w / 2 - b / 2), h / 2, 0, { surf: "wood" }),
					0.05,
				);
			}
			m.box(
				w - b * 2,
				h - 0.5,
				d - 0.35,
				r() > 0.5 ? LEAF : LEAF2,
				p(0, h / 2, 0, { surf: "leaves" }),
				0.03,
			);
			for (const k of [0.27, 0.71]) {
				m.box(
					w * 1.02,
					0.22,
					0.12,
					FE,
					p(0, h * k, d / 2 - 0.02, { surf: "iron" }),
					0.04,
				);
			}
			if (r() > 0.6) {
				m.card(
					[
						[-0.16, 0, 0],
						[0.16, 0, 0],
						[0.13, -2.6, 0.12],
						[0, -2.25, 0.12],
						[-0.15, -2.7, 0.12],
					],
					0x6a2a20,
					{
						at: mid(w * 0.12, 0.3, d / 2 + 0.05),
						loose,
						move: { kind: "sway", amount: 0.03, pivot: mid(0, 0.3, 0) },
					},
				);
			}
		} else {
			m.box(
				w,
				h,
				d,
				c,
				p(0, h / 2, 0, { surf: "cover" }),
				Math.min(0.24, w * 0.16),
			);
			m.box(
				w * 0.72,
				0.1,
				d * 0.9,
				LEAF2,
				p(0, h + 0.02, -0.2, { surf: "leaves" }),
				0.02,
			);
		}
	}
	/**
	 * Books along a board from `x0` to `x1`, the way a shelf is after hundreds of
	 * years of people taking one: runs, holes, and one that has gone over into
	 * the hole. `full` is the share that is still there.
	 */
	row(
		x0: number,
		x1: number,
		y: number,
		z: number,
		d: number,
		tall: number,
		full: number,
		o: { loose?: number; on?: number; sag?: (x: number) => number } = {},
	) {
		const { r } = this;
		let x = x0;
		let left = o.loose ?? 0;
		const drop = o.sag ?? (() => 0);
		while (x < x1 - 0.7) {
			const w = 0.62 + r() ** 1.6 * 1.9;
			if (x + w > x1) {
				break;
			}
			const h = tall * (0.62 + r() * 0.36);
			const deep = d * (0.8 + r() * 0.2);
			const at = y - drop(x + w / 2);
			if (r() > full) {
				if (!this.near) {
					x += 1.4 + r() * 2;
					continue;
				}
				const hole = 1 + r() * 2.6;
				if (r() > 0.42 && x + hole + w < x1) {
					/* it leans on what is left standing */
					const lean = Math.asin(Math.min(0.62, hole / (h * 1.02)));
					this.book(
						x + hole + w / 2,
						y - drop(x + hole),
						w,
						h,
						deep,
						z,
						lean * (0.86 + r() * 0.1),
						{ fore: r() > 0.72, loose: left-- > 0, on: o.on },
					);
					x += hole + w + 0.06;
				} else {
					x += hole;
				}
				continue;
			}
			if (this.near && r() > 0.93 && x + h * 0.6 < x1) {
				/* laid flat, two or three on top of each other */
				let up = at;
				const long = Math.min(h * 0.62, x1 - x);
				for (let k = 0; k < 3; k++) {
					const t = 0.7 + r() * 0.5;
					const l = long * (1 - k * 0.12);
					this.m
						.box(
							l,
							t,
							deep,
							HIDE[Math.floor(r() * 8)],
							{
								at: [x + long / 2 + (r() - 0.5) * 0.4, up + t / 2, z],
								rot: [0, (r() - 0.5) * 0.14, 0],
								surf: "wood",
							},
							0.06,
						)
						.box(
							l - 0.24,
							t - 0.26,
							deep - 0.1,
							LEAF2,
							{ at: [x + long / 2, up + t / 2, z + 0.12], surf: "leaves" },
							0.02,
						);
					up += t;
				}
				x += long + 0.1;
				continue;
			}
			this.book(
				x + w / 2,
				at,
				w,
				h,
				deep,
				z + (r() - 0.5) * 0.3,
				(r() - 0.5) * 0.02,
				{ fore: r() > 0.7, loose: left-- > 0, on: o.on },
			);
			x += w + 0.03 + r() * 0.05;
		}
	}
	/**
	 * An upright: three timbers one above the other, scarfed and pegged, a little
	 * out of true, and iron where it has split.
	 */
	post(x: number, high: number, w: number, d: number, z: number, strap = true) {
		const { m, r } = this;
		let y = 0;
		let i = 0;
		while (y < high - 0.1) {
			const h = Math.min(high - y, 21 + r() * 7);
			const off = (r() - 0.5) * 0.16;
			m.box(
				w,
				h - 0.05,
				d,
				POST,
				{ at: [x + off, y + h / 2, z], surf: "wood", top: 0x3e3126 },
				0.13,
			);
			if (y > 0) {
				m.box(
					w + 0.34,
					2.1,
					d + 0.3,
					0x2e2119,
					{ at: [x, y, z], surf: "wood" },
					0.12,
				);
				for (const k of [-0.62, 0.62]) {
					m.box(
						w + 0.5,
						0.26,
						d + 0.44,
						FE,
						{ at: [x, y + k, z], surf: "iron" },
						0.04,
					);
				}
			}
			if (strap && i === 1) {
				m.box(
					w + 0.16,
					5.4,
					0.16,
					FE,
					{
						at: [x + 0.1, y + h * 0.42, z + d / 2 + 0.04],
						rot: [0, 0, 0.05],
						surf: "iron",
					},
					0.04,
				);
				for (const k of [-0.3, 0.02, 0.33]) {
					m.box(
						w + 0.42,
						0.34,
						d + 0.34,
						FE,
						{
							at: [x, y + h * 0.42 + k * 7, z],
							rot: [0, 0, 0.03],
							surf: "iron",
						},
						0.05,
					);
				}
			}
			y += h;
			i++;
		}
	}
	/**
	 * A board between two uprights, with its tenons through them and a wedge in
	 * each, brackets under it, and a card to say what is on it.
	 */
	board(
		x: number,
		y: number,
		w: number,
		d: number,
		z: number,
		sag: number,
		o: { loose?: boolean; card?: boolean; posts?: number } = {},
	): number | undefined {
		const { m, r } = this;
		const t = 0.62;
		const part = o.loose
			? this.loose({
					what: "board",
					at: [x, y, z],
					turn: [0, 0, 0],
					size: [w, t, d],
					mass: Math.round(w * t * d * OAK),
					hold: "pegged",
					breaks: 9.0e5,
					colour: PLANK,
				})
			: undefined;
		m.shape(
			bowed(w, t, d, sag, (r() - 0.5) * 0.02),
			[w / 2, t / 2 + sag * 0.5, d / 2],
			PLANK,
			{ at: [x, y, z], surf: "wood", top: EDGE, loose: part },
		);
		m.shape(bowed(w, 0.2, 0.2, sag), [w / 2, 0.1, 0.1], EDGE, {
			at: [x, y + 0.34, z + d / 2 + 0.05],
			surf: "wood",
			loose: part,
		});
		if (!this.near) {
			return part;
		}
		const pw = o.posts ?? 1.5;
		for (const s of [-1, 1]) {
			m.box(
				0.9,
				0.4,
				0.8,
				EDGE,
				{ at: [x + s * (w / 2 + pw + 0.3), y, z + d * 0.22], surf: "wood" },
				0.05,
			).box(
				0.16,
				1.05,
				0.26,
				0x6a5236,
				{
					at: [x + s * (w / 2 + pw + 0.42), y, z + d * 0.22],
					rot: [0, 0, s * 0.12],
				},
				0.03,
			);
			m.box(
				0.5,
				1.5,
				0.42,
				POST,
				{
					at: [x + s * (w / 2 - 0.42), y - 0.95, z + d / 2 - 0.35],
					rot: [0, 0, s * 0.62],
					surf: "wood",
				},
				0.06,
			);
		}
		if (o.card !== false) {
			const cx = x + (r() - 0.5) * w * 0.3;
			const tilt = r() > 0.6 ? (r() - 0.5) * 0.7 : 0;
			const cy = y - sag * 0.9 - 0.02;
			const cp =
				this.n < 20
					? this.loose({
							what: "card",
							at: [cx, cy - 0.1, z + d / 2 + 0.2],
							turn: [0, 0, tilt],
							size: [1.9, 0.95, 0.06],
							mass: 95,
							hold: "hangs",
							hinge: [cx - 0.8, cy + 0.3, z + d / 2 + 0.2],
							breaks: 1400,
							colour: CARD,
						})
					: undefined;
			m.box(
				1.9,
				0.95,
				0.08,
				FE,
				{
					at: [cx, cy - 0.1, z + d / 2 + 0.2],
					rot: [0, 0, tilt],
					surf: "iron",
					loose: cp,
				},
				0.03,
			).box(
				1.6,
				0.66,
				0.1,
				CARD,
				{ at: [cx, cy - 0.1, z + d / 2 + 0.22], rot: [0, 0, tilt], loose: cp },
				0.02,
			);
			for (const [k, l] of [
				[0.14, 1.1],
				[-0.06, 1.2],
				[-0.22, 0.6],
			] as const) {
				m.slab(l, 0.05, 0.03, 0x4a4034, {
					at: [
						cx - Math.sin(tilt) * k - (1.2 - l) / 2,
						cy - 0.1 + k,
						z + d / 2 + 0.29,
					],
					rot: [0, 0, tilt],
					loose: cp,
				});
			}
		}
		return part;
	}
}
/** Metres from one board to the next. */
const HIGH = 8.4;

/**
 * The case that is still in use. A gallery of iron runs along it with a rail a
 * person could lean on: the one thing here made for somebody the rider's size.
 */
function kept(m: Model) {
	const k = new Maker(m, "shelf", 41);
	const w = 13;
	const d = 4;
	for (const s of [-1, 1]) {
		k.post(s * (w / 2 + 0.75), 74, 1.5, 4.4, 0, s > 0);
	}
	const sag = [0.1, 0.15, 0.32, 0.5, 0.26, 0.42, 0.2, 0.3];
	for (let i = 0; i < 9; i++) {
		const y = 0.6 + i * HIGH;
		const g = sag[i % 8];
		const b = k.board(0, y, w, d, 0, g, { loose: i === 4 });
		if (i < 8) {
			k.row(
				-w / 2 + 0.1,
				w / 2 - 0.1,
				y + 0.31,
				0,
				d - 0.4,
				HIGH - 1.0,
				i < 3 ? 0.9 : 0.66 + k.r() * 0.16,
				{
					loose: i > 2 && i < 6 ? 3 : 0,
					on: b,
					sag: (x) => g * (1 - (x / (w / 2)) ** 2),
				},
			);
		}
	}
	/* the gallery, on brackets, broken off at one end */
	const y = 37.6;
	const L = 21;
	m.box(L, 0.18, 2.2, FE, { at: [1.4, y, 3.4], surf: "iron" }, 0.03);
	for (let i = 0; i < 8; i++) {
		const x = -8.2 + i * 2.75;
		m.box(
			0.12,
			2.4,
			0.12,
			FE,
			{ at: [x, y - 0.9, 3.0], rot: [0.75, 0, 0] },
			0.02,
		);
	}
	for (let i = 0; i < 15; i++) {
		if (i !== 12) {
			m.slab(0.07, 1.15, 0.07, FE, {
				at: [-8.6 + i * 1.4, y + 0.65, 4.4],
				rot: [0, 0, i === 13 ? 0.5 : 0],
			});
		}
	}
	m.slab(17, 0.09, 0.09, FE, { at: [-0.4, y + 1.22, 4.4] }).slab(
		17,
		0.05,
		0.05,
		FE,
		{ at: [-0.4, y + 0.7, 4.4] },
	);
	/* a ladder a person climbs, from the gallery up to the next board */
	for (const s of [-0.28, 0.28]) {
		m.slab(0.08, 9, 0.08, 0x5a4630, {
			at: [-4.4 + s, y + 4.4, 3.2],
			rot: [-0.13, 0, 0],
		});
	}
	for (let i = 0; i < 20; i++) {
		m.slab(0.56, 0.05, 0.06, 0x5a4630, {
			at: [-4.4, y + 0.4 + i * 0.44, 3.72 - i * 0.057],
		});
	}
	k.done();
}
/**
 * The case nobody has been back to. One board has broken in the middle and what
 * it carried is in a heap on the one below, or gone.
 */
function failed(m: Model) {
	const k = new Maker(m, "failed shelf", 93);
	const w = 14;
	const d = 4;
	const { r } = k;
	k.post(-w / 2 - 0.75, 66, 1.5, 4.4, 0);
	k.post(w / 2 + 0.75, 79, 1.6, 4.4, 0, false);
	/* and it has begun to lean, so somebody propped it */
	m.box(
		1.1,
		27,
		1.1,
		0x3a2d20,
		{ at: [w / 2 + 6.4, 26.5, 1.6], rot: [0, 0, 0.36], surf: "wood" },
		0.1,
	).box(
		2.6,
		0.7,
		1.9,
		FE,
		{ at: [w / 2 + 1.9, 38.6, 1.6], rot: [0, 0, 0.36], surf: "iron" },
		0.08,
	);
	for (let i = 0; i < 9; i++) {
		const y = 0.6 + i * HIGH + (i % 2) * 0.12;
		if (i === 4) {
			/* the one that went */
			for (const s of [-1, 1]) {
				const l = w * (s < 0 ? 0.52 : 0.4);
				const a = s * (s < 0 ? 0.3 : 0.44);
				const part = k.loose({
					what: "board",
					at: [
						s * (w / 2 - (l / 2) * Math.cos(a)),
						y - (l / 2) * Math.sin(Math.abs(a)),
						0,
					],
					turn: [0, 0, a],
					size: [l, 0.62, d],
					mass: Math.round(l * 0.62 * d * OAK),
					hold: "hangs",
					hinge: [s * (w / 2), y, 0],
					breaks: 1.6e5,
					colour: PLANK,
				});
				m.shape(broken(l, 0.62, d, -s, r), [l / 2, 0.31, d / 2], PLANK, {
					at: [
						s * (w / 2 - (l / 2) * Math.cos(a)),
						y - (l / 2) * Math.sin(Math.abs(a)),
						0,
					],
					rot: [0, 0, a],
					surf: "wood",
					top: EDGE,
					loose: part,
				});
			}
			k.book(-4.6, y - 0.9, 1.5, 5.6, 3.4, 0, -0.3, { loose: true });
			k.book(3.4, y - 3.6, 1.2, 6.0, 3.3, 0.1, 0.62, {
				fore: true,
				loose: true,
			});
			continue;
		}
		const g = [0.12, 0.2, 0.3, 0.62, 0, 0.36, 0.55, 0.3, 0.2][i];
		const b = k.board(0, y, w, d, 0, g, { loose: i === 5 });
		if (i === 8) {
			continue;
		}
		const over = i === 3;
		k.row(
			-w / 2 + 0.1,
			over ? -1.4 : w / 2 - 0.1,
			y + 0.31,
			0,
			d - 0.4,
			over ? HIGH - 3.4 : HIGH - 1.1,
			over ? 0.7 : 0.48 + r() * 0.2,
			{
				loose: i > 2 && i < 7 ? 3 : 0,
				on: b,
				sag: (x) => g * (1 - (x / (w / 2)) ** 2),
			},
		);
		if (over) {
			/* the heap */
			let up = y - 0.2;
			for (const [x, a, l, t] of [
				[2.2, 0.1, 6.2, 1.5],
				[3.6, -0.16, 5.6, 1.1],
				[1.6, 0.34, 5.0, 1.3],
			] as const) {
				const part = k.loose({
					what: "book",
					at: [x, up + t / 2, 0.3],
					turn: [0, a * 2, a],
					size: [l, t, 3.6],
					mass: Math.round(l * t * 3.6 * PAPER),
					hold: "rests",
					breaks: 6e4,
					on: b,
					colour: HIDE[0],
				});
				m.box(
					l,
					t,
					3.6,
					HIDE[Math.floor(r() * 8)],
					{
						at: [x, up + t / 2, 0.3],
						rot: [0, a * 2, a],
						surf: "wood",
						loose: part,
					},
					0.1,
				).box(
					l - 0.3,
					t - 0.42,
					3.56,
					LEAF,
					{
						at: [x - 0.1, up + t / 2, 0.42],
						rot: [0, a * 2, a],
						surf: "leaves",
						loose: part,
					},
					0.03,
				);
				up += t * 0.96;
			}
		}
	}
	/* ropes put round it, long ago, and one that has parted */
	for (const [y, z] of [
		[45, 2.3],
		[45.5, 2.3],
	] as const) {
		m.box(
			w + 3.8,
			0.16,
			0.16,
			0x6d5c40,
			{ at: [0, y, z], rot: [0, 0, 0.012] },
			0.05,
		);
	}
	for (let i = 0; i < 7; i++) {
		m.slab(0.14, 1.3, 0.14, 0x6d5c40, {
			at: [-w / 2 - 1.8 + Math.sin(i * 0.5) * 0.16, 44.4 - i * 1.26, 2.4],
			rot: [0, 0, 0.12 * Math.cos(i)],
		});
	}
	k.done();
}
/** The case for what is older than books: rolls, in a lattice, end on. */
function rolls(m: Model) {
	const k = new Maker(m, "roll case", 17);
	const w = 12.4;
	const d = 4;
	const { r } = k;
	for (const s of [-1, 1]) {
		k.post(s * (w / 2 + 0.75), 70, 1.5, 4.4, 0, s < 0);
	}
	const cell = 6.2;
	for (let i = 0; i < 9; i++) {
		const y = 0.6 + i * HIGH;
		k.board(0, y, w, d, 0, 0.12 + (i % 3) * 0.1, { card: i % 2 === 0 });
		if (i === 8) {
			break;
		}
		const y0 = y + 0.35;
		const h = HIGH - 0.75;
		for (let c = 0; c < 2; c++) {
			const x = -w / 2 + cell * (c + 0.5);
			const a = Math.atan2(h, cell);
			const l = Math.hypot(h, cell);
			const out = r() > 0.8;
			for (const s of [-1, 1]) {
				if (!(out && s > 0)) {
					m.box(
						l - 0.3,
						0.34,
						d - 0.5,
						PLANK,
						{
							at: [x, y0 + h / 2, 0],
							rot: [0, 0, s * a],
							surf: "wood",
							top: EDGE,
						},
						0.05,
					);
				}
			}
			m.box(
				1.1,
				1.1,
				0.3,
				FE,
				{ at: [x, y0 + h / 2, d / 2 - 0.15], rot: [0, 0, 0.785], surf: "iron" },
				0.06,
			);
			/* each of the four corners of the cross holds its own heap */
			const heap = (cx: number, cy: number, n: number, up: V3, side: V3) => {
				for (let j = 0; j < n; j++) {
					const rad = 0.5 + r() * 0.34;
					const row = j < 3 ? 0 : j < 5 ? 1 : 2;
					const col = row === 0 ? j - 1 : row === 1 ? j - 3.5 : 0;
					const px = cx + side[0] * col * 1.42 + up[0] * (0.75 + row * 1.2);
					const py = cy + side[1] * col * 1.42 + up[1] * (0.75 + row * 1.2);
					const long = d * (0.9 + r() * 0.35);
					const g = new THREE.CylinderGeometry(rad, rad, long, 11)
						.rotateX(Math.PI / 2)
						.rotateZ(r() * 6);
					g.deleteAttribute("uv");
					const part =
						i > 2 && i < 6 && j === 0 && r() > 0.4
							? k.loose({
									what: "scroll",
									at: [px, py, 0.2],
									turn: [0, 0, 0],
									size: [rad * 2, rad * 2, long],
									mass: Math.round(Math.PI * rad * rad * long * PAPER * 0.8),
									hold: "rests",
									breaks: 3e4,
									colour: LEAF2,
								})
							: undefined;
					m.shape(
						g,
						[rad * 0.8, rad * 0.8, long / 2],
						r() > 0.3 ? LEAF2 : LEAF,
						{
							at: [px, py, 0.2 + (r() - 0.5) * 0.7],
							surf: "scroll",
							loose: part,
						},
					);
					if (r() > 0.6) {
						m.tube(
							0.16,
							0.16,
							0.7,
							POST,
							{
								at: [px, py, long / 2 + 0.2],
								rot: [Math.PI / 2, 0, 0],
								loose: part,
							},
							6,
						);
					}
				}
			};
			heap(x, y0, 5 + Math.floor(r() * 1.6), [0, 1, 0], [1, 0, 0]);
			if (!out) {
				heap(x, y0 + h / 2 + 0.2, Math.floor(r() * 5), [0, 1, 0], [0.8, 0, 0]);
			}
		}
	}
	k.done();
}
/**
 * The same case, further off: enough said to be believed through that much
 * dust. Two bays, and one of them is somebody's idea of a repair.
 */
function cliff(m: Model, seed: number, rows: number, full: number) {
	const k = new Maker(m, "far case", seed, false);
	const w = 15.5;
	const d = 6;
	const { r } = k;
	for (const x of [-w - 1, 0, w + 1]) {
		m.box(
			1.9,
			rows * HIGH + (x ? r() * 9 : 6),
			6.6,
			POST,
			{ at: [x, (rows * HIGH) / 2 + 2, 0], surf: "wood" },
			0.2,
		);
	}
	m.slab(w * 2 + 2, rows * HIGH, 0.4, 0x221b15, {
		at: [0, (rows * HIGH) / 2, -d / 2],
		surf: "wood",
	});
	for (let i = 0; i < rows; i++) {
		for (const s of [-1, 1]) {
			const y = 0.6 + i * HIGH + (s > 0 ? 2.6 : 0);
			const g = 0.2 + r() * 0.5;
			m.shape(bowed(w, 0.75, d, g), [w / 2, 0.5, d / 2], PLANK, {
				at: [s * (w / 2 + 0.5), y, 0],
				surf: "wood",
				top: EDGE,
			});
			if (r() > 0.1) {
				k.row(
					s > 0 ? 1.2 : -w - 0.2,
					s > 0 ? w + 0.2 : -1.2,
					y + 0.4 - g * 0.5,
					0,
					d - 0.8,
					HIGH - 1.2,
					full * (0.75 + r() * 0.35),
				);
			}
		}
	}
	/* a line across all of it, for the eye to measure with */
	m.box(w * 2 + 6, 0.22, 1.6, FE, { at: [0, HIGH * 5 + 1.6, 4.2] }, 0.03);
	for (let i = 0; i < 19; i++) {
		m.slab(0.08, 1.2, 0.08, FE, {
			at: [-w - 1 + i * 1.85, HIGH * 5 + 2.3, 4.9],
		});
	}
	m.slab(w * 2 + 6, 0.1, 0.1, FE, { at: [0, HIGH * 5 + 2.9, 4.9] });
}
/** Further still it is a shape: where one case stops and the next begins. */
function range(m: Model) {
	const r = dice(5);
	const k = new Maker(m, "range", 5, false);
	for (let b = 0; b < 4; b++) {
		const x = -24 + b * 16;
		const h = 78 + r() * 62;
		for (const s of [-1, 1]) {
			m.slab(1.8, h, 7, POST, {
				at: [x + s * 7.4, h / 2, b % 2 ? -3 : 0],
				surf: "wood",
			});
		}
		m.slab(14, h - 5, 0.4, 0x221b15, {
			at: [x, h / 2 - 2, b % 2 ? -6 : -3],
			surf: "wood",
		});
		for (let y = 1; y < h - 4; y += HIGH) {
			m.slab(13.2, 0.9, 6, PLANK, { at: [x, y, b % 2 ? -3 : 0] });
			let q = x - 6.4;
			while (q < x + 5.4) {
				const w = 1.6 + r() * 3;
				const bh = 4.4 + r() * 2.6;
				if (r() > 0.3) {
					m.slab(w * 0.94, bh, 5, HIDE[Math.floor(r() * 8)], {
						at: [q + w / 2, y + 0.4 + bh / 2, b % 2 ? -3 : 0],
						surf: "cover",
					});
				}
				q += w;
			}
		}
	}
	void k;
}

/**
 * The ladder. It is as tall as the cases and walks along them on a rail, so it
 * is built as a crane is: two lattice legs, a carriage with a cab, a drum, a
 * cable, and at the end of the cable the book it was bringing when everybody
 * left.
 */
function crane(m: Model) {
	const k = new Maker(m, "ladder", 7);
	const H = 58;
	const a = 0.1;
	/* it leans on the cases */
	const leg = (x: number, y: number, z: number): V3 => [
		x,
		y * Math.cos(a) - z * Math.sin(-a),
		z * Math.cos(a) + y * Math.sin(-a),
	];
	const rot: V3 = [-a, 0, 0];
	const T = 0x4a3a2a;
	const part = k.loose({
		what: "ladder",
		at: leg(0, H / 2 + 3, 0),
		turn: rot,
		size: [5.4, H, 1.6],
		mass: 21500,
		hold: "hangs",
		hinge: leg(0, H + 2, 0),
		breaks: 2.4e5,
		colour: T,
	});
	for (const s of [-1, 1]) {
		for (const z of [-0.65, 0.65]) {
			m.box(
				0.42,
				H,
				0.42,
				T,
				{ at: leg(s * 2.4, H / 2 + 3, z), rot, surf: "wood", loose: part },
				0.06,
			);
		}
		for (let i = 0; i < 22; i++) {
			m.slab(0.14, 2.9, 0.14, FE, {
				at: leg(s * 2.4, 4.6 + i * 2.6, 0),
				rot: [-a + (i % 2 ? 0.46 : -0.46), 0, 0],
				loose: part,
			});
		}
	}
	for (let i = 0; i < 33; i++) {
		const w = i === 14 ? 0.55 : 1;
		/* one rung has gone at one end */
		m.box(
			4.7 * w,
			0.26,
			0.5,
			0x5e4a33,
			{
				at: leg(i === 14 ? -1.1 : 0, 4.4 + i * 1.72, 0.1),
				rot: [-a, 0, i === 14 ? -0.24 : 0],
				surf: "wood",
				loose: part,
			},
			0.05,
		);
	}
	/* carriage, wheels, rail */
	m.box(9.4, 1.4, 4.2, FE, { at: [0, 3.0, 0.6], surf: "iron" }, 0.16)
		.box(3.0, 3.2, 3.0, 0x2c3434, { at: [4.6, 5.3, 0.8], surf: "iron" }, 0.12)
		.slab(2.3, 1.1, 0.1, 0xd6b98a, { at: [4.6, 5.8, 2.34] })
		.slab(0.1, 1.2, 0.14, FE, { at: [4.6, 5.8, 2.38] })
		.box(2.6, 2.4, 2.4, 0x35302a, { at: [-4.4, 4.8, 0.4], surf: "iron" }, 0.2);
	for (const x of [-3.7, 3.7]) {
		for (const z of [-0.9, 2.1]) {
			const g = new THREE.CylinderGeometry(1.35, 1.35, 0.5, 16).rotateX(
				Math.PI / 2,
			);
			g.deleteAttribute("uv");
			m.shape(g, [1.1, 1.1, 0.25], FE, { at: [x, 1.6, z], surf: "iron" });
		}
	}
	/* the jib at the head, and what hangs from it */
	const h = leg(0, H + 1.5, 0);
	m.box(
		17,
		0.6,
		0.7,
		FE,
		{ at: [6, h[1], h[2] + 0.5], rot: [0, 0, 0.05], surf: "iron" },
		0.08,
	)
		.slab(12, 0.16, 0.16, FE, {
			at: [6.4, h[1] + 2.4, h[2] + 0.5],
			rot: [0, 0, -0.32],
		})
		.box(
			0.6,
			5.2,
			0.7,
			FE,
			{ at: [0.4, h[1] + 2.4, h[2] + 0.5], surf: "iron" },
			0.08,
		);
	const hx = 13;
	const top: V3 = [hx, h[1] + 0.6, h[2] + 0.6];
	const low = 33;
	const sway = {
		kind: "sway" as const,
		amount: 0.0035,
		pivot: [hx, top[1], top[2]] as V3,
	};
	const hung = k.loose({
		what: "hook",
		at: [hx, low, top[2]],
		turn: [0, 0.4, 0.1],
		size: [5.4, 1.7, 7.4],
		mass: 48900,
		hold: "hangs",
		hinge: top,
		breaks: 6.2e5,
		colour: HIDE[4],
	});
	m.slab(0.13, top[1] - low - 4.4, 0.13, FE, {
		at: [hx, (top[1] + low + 4.4) / 2, top[2]],
		move: sway,
		loose: hung,
	});
	for (const [x, z] of [
		[-2.4, -2],
		[2.4, -2],
		[-2.4, 2],
		[2.4, 2],
	]) {
		m.slab(0.09, 5.6, 0.09, FE, {
			at: [hx + x / 2, low + 2.6, top[2] + z / 2],
			rot: [z / 5.6, 0, -x / 5.6],
			move: sway,
			loose: hung,
		});
	}
	m.box(
		5.4,
		1.7,
		7.4,
		HIDE[4],
		{ at: [hx, low, top[2]], rot: [0, 0.4, 0.07], move: sway, loose: hung },
		0.16,
	).box(
		5.1,
		1.24,
		7.44,
		LEAF,
		{
			at: [hx + 0.24, low, top[2] + 0.04],
			rot: [0, 0.4, 0.07],
			move: sway,
			loose: hung,
		},
		0.04,
	);
	k.done();
}
/**
 * One book, taller than the road is high, that has gone over sideways and been
 * stopped by the case next to it. Things this heavy lean.
 */
function leaner(m: Model) {
	const k = new Maker(m, "leaning book", 3);
	const a = -17 * RAD;
	const H = 47;
	const W = 8.5;
	const D = 13;
	const part = k.loose({
		what: "book",
		at: [Math.sin(-a) * H * 0.5, Math.cos(a) * H * 0.5, 0],
		turn: [0, 0, a],
		size: [W, H, D],
		mass: Math.round(W * H * D * PAPER * 0.92),
		hold: "leans",
		breaks: 5.2e6,
		colour: 0x2f332f,
	});
	const at = (x: number, y: number, z: number): V3 => [
		x * Math.cos(a) - y * Math.sin(a),
		x * Math.sin(a) + y * Math.cos(a),
		z,
	];
	const p = (x: number, y: number, z: number, o: Part = {}): Part => ({
		at: at(x, y, z),
		rot: [0, 0, a],
		loose: part,
		...o,
	});
	for (const s of [-1, 1]) {
		m.box(
			0.9,
			H,
			D,
			0x2f332f,
			p(s * (W / 2 - 0.45), H / 2, 0, { surf: "wood" }),
			0.2,
		);
	}
	m.box(
		W - 1.7,
		H - 1.6,
		D - 1.0,
		LEAF2,
		p(0, H / 2, 0, { surf: "leaves" }),
		0.05,
	);
	for (let i = 0; i < 4; i++) {
		m.box(
			0.5,
			H * 0.78,
			0.12,
			LEAF,
			p(-1.8 + i * 1.1, H * 0.47, D / 2 - 0.42 + (i % 2) * 0.12, {
				surf: "leaves",
			}),
			0.02,
		);
	}
	for (const y of [0.24, 0.72]) {
		m.box(
			W + 0.3,
			1.5,
			0.4,
			FE,
			p(0, H * y, D / 2 + 0.05, { surf: "iron" }),
			0.1,
		).box(
			1.5,
			2.6,
			0.7,
			FE,
			p(W * 0.2, H * y, D / 2 + 0.2, { surf: "iron" }),
			0.16,
		);
	}
	for (const s of [-1, 1]) {
		for (const e of [0, 1]) {
			m.box(
				1.1,
				3.6,
				3.6,
				FE,
				p(s * (W / 2 - 0.4), e ? H - 1.7 : 1.7, D / 2 - 1.7, { surf: "iron" }),
				0.1,
			);
		}
	}
	/* the marker, still at the place */
	m.card(
		[
			[-0.55, 0, 0],
			[0.55, 0, 0],
			[0.6, -13, 0.5],
			[0, -12, 0.5],
			[-0.5, -13.4, 0.5],
		],
		0x5e2219,
		{
			top: 0x7c3022,
			at: at(0.6, 2, D / 2),
			move: { kind: "sway", amount: 0.006, pivot: at(0.6, 2, D / 2) },
		},
	);
	k.done();
}

const TAU = Math.PI * 2;
/**
 * Everything that stands in the hall. Rows of cases are fitted to the bars of
 * light: the light comes down between them. `BAY` is the distance from one case
 * to the next.
 */
export const BAY = 27;
export const HALL: Sight[] = [
	{
		name: "shelf",
		step: BAY * 3,
		z: [-27, -29],
		size: [1, 1.04],
		jitter: 0,
		yaw: [-0.03, 0.03],
		model: kept,
	},
	{
		name: "failed shelf",
		step: BAY * 3,
		shift: BAY,
		z: [-27, -30],
		size: [1, 1.04],
		jitter: 0,
		yaw: [-0.05, 0.03],
		model: failed,
	},
	{
		name: "roll case",
		step: BAY * 3,
		shift: BAY * 2,
		z: [-26, -29],
		size: [1, 1.05],
		jitter: 0,
		yaw: [-0.03, 0.05],
		model: rolls,
	},
	{
		name: "ladder",
		step: BAY * 4,
		shift: BAY * 0.5,
		z: [-20.5, -21.5],
		size: [1, 1],
		jitter: 0,
		yaw: [-0.02, 0.02],
		model: crane,
	},
	{
		name: "leaning book",
		step: BAY * 4,
		shift: BAY * 2.42,
		z: [-33, -34],
		size: [1, 1.05],
		jitter: 0,
		yaw: [-0.1, 0.05],
		model: leaner,
	},
	{
		name: "far case",
		step: 50,
		z: [-62, -68],
		size: [1, 1.12],
		jitter: 0.08,
		chance: 0.8,
		yaw: [-0.1, 0.1],
		model: (m) => cliff(m, 77, 13, 0.95),
	},
	{
		name: "range",
		step: 84,
		z: [-104, -112],
		size: [1.05, 1.3],
		jitter: 0.1,
		chance: 0.75,
		yaw: [-0.06, 0.06],
		model: range,
	},
	{
		name: "pages",
		step: 6.5,
		z: [-12, -25],
		air: [1.5, 15],
		does: 3,
		speed: 0.6,
		floor: null,
		size: [0.55, 1.2],
		yaw: [0, TAU],
		model: (m) => {
			/* one leaf, bent the way paper bends, with what is printed on it */
			const n = 6;
			const at = (i: number): [number, number] => {
				const x = -0.42 + (i / n) * 0.84;
				return [x, 0.1 * Math.sin((i / n) * 4.4) + 0.07 * (i / n)];
			};
			const move = {
				kind: "curl",
				amount: 0.5,
				pivot: [0, 0, 0] as V3,
			} as const;
			for (let i = 0; i < n; i++) {
				const [x0, y0] = at(i);
				const [x1, y1] = at(i + 1);
				const d = i === n - 1 ? 0.52 : 0.6;
				m.card(
					[
						[x0, y0, -0.6],
						[x0, y0, 0.6],
						[x1, y1, d],
						[x1, y1, -0.6],
					],
					i % 3 ? 0xd6c9a6 : 0xc7b993,
					{ glow: 0.26, move },
				);
				if (i > 0 && i < n - 1) {
					for (const s of [-1, 1]) {
						for (const [z0, z1] of [
							[-0.46, -0.06],
							[0.03, 0.44],
						]) {
							m.card(
								[
									[x0 + 0.03, y0 + s * 0.006, z0],
									[x0 + 0.03, y0 + s * 0.006, z1],
									[x0 + 0.075, y0 + s * 0.006 + (y1 - y0) * 0.4, z1],
									[x0 + 0.075, y0 + s * 0.006 + (y1 - y0) * 0.4, z0],
								],
								0x6b604c,
								{ glow: 0.1, move },
							);
						}
					}
				}
			}
		},
	},
	{
		name: "leaves far off",
		step: 4.2,
		z: [-34, -78],
		air: [2, 34],
		does: 2,
		speed: 0.55,
		floor: null,
		size: [0.9, 1.8],
		yaw: [0, TAU],
		model: (m) => {
			for (const s of [-1, 1]) {
				m.card(
					[
						[-0.4, 0, 0],
						[0.4, 0, 0],
						[0.4, 0.12, s * 0.62],
						[-0.4, 0.12, s * 0.62],
					],
					0xe0d4b4,
					{
						glow: 0.22,
						move: { kind: "flap", amount: 0.55, pivot: [0, 0, 0] },
					},
				);
			}
		},
	},
	{
		name: "motes",
		step: 0.9,
		z: [-3, -16],
		air: [-0.5, 8],
		does: 3,
		speed: 0.16,
		floor: null,
		size: [0.5, 1.2],
		model: (m) =>
			m
				.card(
					[
						[-0.022, 0, 0],
						[0.022, 0, 0],
						[0, 0.045, 0],
					],
					0xf0dcb0,
					{ glow: 0.9 },
				)
				.card(
					[
						[0, 0, -0.022],
						[0, 0, 0.022],
						[0, 0.045, 0],
					],
					0xf0dcb0,
					{ glow: 0.9 },
				),
	},
];
