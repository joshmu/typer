// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What the camera is asked for, moment by moment. Each shot says what must be
 * readable, what it is there to show, and which turns it would try; `camera.ts`
 * works out the rest.
 *
 * The rule behind all of them: whatever a choice is about is in the picture
 * before the choice can be read, and stays until the change has been seen. When
 * that is behind the rider the camera turns to look back down the road, so that
 * what is behind stands deep in the picture and the words run towards the
 * reader.
 */
import * as THREE from "three";
import { flat, foot } from "../../scene/cast";
import type { Shot, Solid, Subject } from "./camera";
import { placeOf } from "./places";
import type { Stage, Thing } from "./stage";
import { AVG, BIG, TILT, X_HEIGHT } from "./stage";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const AHEAD = [-0.8, -0.6, -0.4, -0.25, -0.1, 0.05, 0.2, 0.35, 0.5] as const;
const BACK = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1] as const;
const LENSES = [23, 28, 34] as const;
/**
 * Whoever is behind him stands deep in the picture, over his shoulder, and he
 * keeps his place.
 */
const BEHIND = [0.3, 0.5, 0.7, 0.85, 1, 1.15] as const;
/** Smallest height of a letter that matters now, in points on the screen. */
const READ = 17.8;

/**
 * The next seven letters, whatever the shot and however fast the hands: the
 * first, the middle one, the last, and where the last one ends. Every shot
 * keeps all of them in the picture. (It used to ask for every fourth letter of
 * about a second of typing, which at 70 words a minute is letters one and five;
 * the last two were in the picture by luck, and in a fifth of all moments they
 * were not.)
 */
function nextSeven(s: Stage): THREE.Vector3[] {
	const out: THREE.Vector3[] = [];
	let n = 0;
	let last: THREE.Vector3 | null = null;
	for (let i = s.pos; i < s.path.length && n < 7; i++) {
		const l = s.path[i];
		if (l.ch === " ") {
			continue;
		}
		if (n === 0 || n === 3) {
			out.push(s.face(l));
		}
		if (n === 6 || i === s.path.length - 1) {
			last = s.face(l);
			const at = s.roadAt(l.s, 0);
			const on = s.roadAt(l.s + 0.75, 0);
			out.push(last.clone().add(on.sub(at)));
		}
		n++;
	}
	if (out.length === 4 && s.path[s.pos]?.ch === " " && s.pos > 0) {
		/* what is to be typed now is the space before the first of them */
		out[1] = s.face(s.path[s.pos - 1]);
	}
	while (out.length < 3) {
		out.push(
			out[out.length - 1]?.clone() ??
				s.roadAt(s.rideS.x + out.length * 2.6, -0.4),
		);
	}
	return out;
}
/** Height, side and lens, one after the other. */
const VARY: readonly [number, number, number][] = [
	[0, 0, 0],
	[0.24, 0.1, 4],
	[-0.05, -0.3, 12],
	[0.1, 0.3, 8],
];
export class Shots {
	/** The size of the window, and whether to hold back from big turns. */
	constructor(private s: Stage) {}
	private get calm() {
		return this.s.director.swing < 1;
	}
	/**
	 * Points that stand for a thing: its box, or for something vast only the part
	 * with the face.
	 */
	of(t: Thing): THREE.Vector3[] {
		const s = this.s;
		if (t.swell && t.noun === "hill") {
			const u = s.track.uAt(s.shownS);
			const near = clamp(u, t.u - t.front + 6, t.u + t.back - 6);
			if (Math.abs(near - u) < 8) {
				return [-5, 5].flatMap((d) =>
					[0.35, 1].map((k) => {
						const p = s.track.beside(near + d, -1, new THREE.Vector3());
						p.y = lerp(p.y - 0.5 * t.h * (1 - k), p.y, k);
						return p;
					}),
				);
			}
		}
		const f = foot(t.noun);
		const c = Math.cos(t.yaw);
		const n = Math.sin(t.yaw);
		const at = s.standing(t);
		const out: THREE.Vector3[] = [];
		const wide = flat(t.noun) ? 0.6 : 1;
		const long = Math.min(t.front + t.back, 11);
		const front = -t.front * wide;
		const back = front + long * wide;
		const z0 = flat(t.noun) ? -1.5 : Math.max(f.z0 * t.k, -4);
		const z1 = flat(t.noun) ? 1.5 : Math.min(f.z1 * t.k, 4);
		for (const a of [front, back]) {
			for (const b of [z0, z1]) {
				for (const h of [0, t.h]) {
					out.push(
						new THREE.Vector3(
							at.x + c * a + n * b,
							at.y + h,
							at.z - n * a + c * b,
						),
					);
				}
			}
		}
		return out;
	}
	/**
	 * Somebody he has passed, who comes in over him from the left: the half of
	 * him that is nearer, and most of his height.
	 */
	private over(t: Thing) {
		const s = this.s;
		const p = s.standing(t);
		const h = s.track.heading(t.u);
		const c = Math.cos(h);
		const n = Math.sin(h);
		const w = Math.min(t.back * 0.4, 3);
		return [0.05, 0.8].flatMap((y) =>
			[0, w].map(
				(x) => new THREE.Vector3(p.x + c * x, p.y + y * t.h, p.z - n * x),
			),
		);
	}
	/** The end: its face, its middle, and the hand that has got furthest. */
	end(): THREE.Vector3[] {
		const s = this.s;
		const p = s.end.root.position;
		const k = s.end.scale;
		return [
			s.end.head.clone(),
			new THREE.Vector3(p.x, p.y + 0.25 * k, p.z),
			new THREE.Vector3(p.x, p.y + 2 * k, p.z),
			s.roadAt(s.fallS, 0.2),
		];
	}
	/**
	 * What could stand in front of the words: the bodies near them, the end, and
	 * me.
	 */
	private solids(): { all: Solid[]; by: Map<Thing | "end", Solid> } {
		const s = this.s;
		const u = s.track.uAt(s.shownS);
		const all: Solid[] = [];
		const by = new Map<Thing | "end", Solid>();
		const add = (b: Solid, who?: Thing | "end") => {
			all.push(b);
			if (who) {
				by.set(who, b);
			}
		};
		for (const t of s.things) {
			if (
				!t.gone &&
				!t.swell &&
				!t.far &&
				!flat(t.noun) &&
				!t.rides &&
				t.u > u - 30 &&
				t.u < u + 40
			) {
				const f = foot(t.noun);
				const at = s.standing(t);
				add(
					{
						x: at.x,
						y: at.y,
						z: at.z,
						yaw: t.yaw,
						x0: -t.front * 0.94,
						x1: t.back * 0.9,
						z0: f.z0 * t.k * 0.8,
						z1: f.z1 * t.k * 0.8,
						h: t.h * 0.86,
					},
					t,
				);
			}
		}
		const e = s.end;
		const p = e.root.position;
		const k = e.scale;
		if (e.root.visible) {
			add(
				{
					x: p.x,
					y: p.y,
					z: p.z,
					yaw: s.track.heading(s.track.uAt(s.fallS)),
					x0: -1.2 * k,
					x1: 1.4 * k,
					z0: -0.9 * k,
					z1: 0.9 * k,
					h: 2.4 * k,
				},
				"end",
			);
		}
		const m = s.roadAt(s.rideS.x);
		add({
			x: m.x,
			y: m.y,
			z: m.z,
			yaw: 0,
			x0: -0.4,
			x1: 0.4,
			z0: -0.4,
			z1: 0.4,
			h: 2,
		});
		return { all, by };
	}
	/** Everything a choice changes that is close enough to be shown at all. */
	private about(by: Map<Thing | "end", Solid>): {
		list: Subject[];
		back: boolean;
	} {
		const s = this.s;
		const g = s.gap;
		if (!g) {
			return { list: [], back: false };
		}
		const u = s.track.uAt(s.shownS);
		const list: Subject[] = [];
		let back = false;
		for (const t of g.abouts) {
			if (!t.gone && t.u > u - 44) {
				{
					const past = t.u < u;
					list.push({
						points: past ? this.over(t) : this.of(t),
						weight: 1.6,
						solid: by.get(t),
					});
				}
				if ((t.hw > 12 ? t.u + t.back - 5 : t.u) < u + 4 && !t.far) {
					back = true;
				}
			}
		}
		if (g.end) {
			list.push({ points: this.end(), weight: 1.6, solid: by.get("end") });
			back = true;
		}
		for (const d of s.doors.standing) {
			if (!d.gone) {
				list.push({
					points: [-0.5, 0.5].flatMap((k) =>
						[0, d.high].map(
							(y) => new THREE.Vector3(d.at.x + k * d.wide, d.at.y + y, d.at.z),
						),
					),
					weight: 1,
				});
			}
		}
		return { list, back };
	}
	/** Held back, the lens never changes, so nothing rushes. */
	next(): Shot {
		const s = this.s.lamp.flavours.camera(this.shot());
		this.vary(s);
		s.elev += placeOf(this.s.country.lit).look;
		const t = this.s.now;
		const own = t && s.id === t.move;
		if (t && !own) {
			this.s.leanTo = (t.rule.look.roll ?? 0) * 0.5;
		}
		if (t && !own && !this.s.over) {
			/*
			 * how the way he is going is looked at: less of it while something has to
			 * be read and chosen
			 */
			const k =
				(s.id.startsWith("choice") || s.id === "lanes" ? 0.5 : 1) *
				(this.calm ? 0.4 : 1);
			const { look } = t.rule;
			const wide =
				(look.fov ?? 0) * k +
				(t.rule.rush ?? 0) * (this.s.view.going?.power ?? 0) * k;
			s.elev += (look.elev ?? 0) * k;
			s.yaw += (look.yaw ?? 0) * k;
			s.fov += wide;
			if (s.lenses) {
				s.lenses = s.lenses.map((x) => x + wide);
			}
		}
		return this.calm && s.fov < 60
			? { ...s, fov: 34, lenses: [34], blend: s.blend * 1.5 }
			: s;
	}
	/**
	 * No place is looked at from one spot for long: how near, how high and from
	 * which side changes every dozen seconds, and he is never against the edge of
	 * the picture.
	 */
	private vary(s: Shot) {
		if (this.s.over) {
			return;
		}
		s.safe = [
			Math.max(s.safe[0], s.id === "arrive" ? -0.6 : -0.78),
			s.safe[1],
			s.safe[2],
			s.safe[3],
		];
		if (
			this.calm ||
			this.s.now ||
			this.s.lamp.staging.on ||
			/fork|reveal|mount|round|arrive|enter/.test(s.id)
		) {
			return;
		}
		const n = Math.floor((this.s.sinceHere + 3) / 13) % 4;
		const k = s.id === "lanes" ? 0.55 : 1;
		const v = VARY[n];
		s.elev +=
			v[0] *
			k *
			(/circus|library|field|mirror/.test(this.s.country.lit) || v[0] < 0
				? 1
				: 0.1);
		/* where the ground is dark there is nothing to see from high up */
		s.yaw += v[1] * k;
		s.fov += v[2] * k;
		if (s.lenses) {
			s.lenses = s.lenses.map((x) => x + v[2] * k);
		}
	}
	private shot(): Shot {
		const s = this.s;
		const at = s.rideS.x;
		const tr = s.track;
		const u = tr.uAt(at);
		const me = s.roadAt(
			at - (s.now ? 0.4 : 1.1),
			s.laneUp + s.aloft + Math.max(1.9, s.rider.bounds.height + 0.12) * BIG,
		);
		me.y = Math.max(
			me.y,
			s.hero.position.y + (s.rider.bounds.height + 0.55) * BIG,
			s.crownY + 1.1,
		);
		{
			const h = tr.heading(u);
			me.x -= Math.sin(h) * s.laneAway;
			me.z -= Math.cos(h) * s.laneAway;
		}
		const ahead = tr.aim(u - 3, u + 14);
		const here = tr.heading(u);
		const g = s.gap;
		const to = g ? (g.s0 - at) / AVG : 99;
		const secs = to / Math.max(s.view.pace, 3);
		const lead = s.shownS - s.fallS;
		/**
		 * Letters ahead that he is already reading: a little over a second of them.
		 */
		const look = clamp(Math.ceil(s.view.pace * 1.1), 8, 9);
		const next = nextSeven(s);
		const words = g
			? g.lanes.flatMap((l) => [
					s.face(l.lets[0]),
					s.face(
						l.lets.filter((x) => !x.mute && x.ch !== " ").pop() ?? l.lets[0],
					),
				])
			: [];
		if (g) {
			words.push(s.roadAt(g.s0, 0.2));
		}
		const big = Math.max(1, s.director.tall / 900);
		const size = X_HEIGHT * Math.sin(Math.min(1.5, TILT + 0.22));
		const base = {
			size,
			near: 9,
			lead: -0.5,
			low: -0.42,
			keep: 4,
			elev: 0.115,
			fov: 23,
			px: 24 * big,
			safe: [-0.94, 0.93, -0.74, 0.84] as Shot["safe"],
			read: next,
			blend: 0.9,
			lenses: LENSES,
		};
		const pts = [me, ...next];
		const { all: solids, by } = this.solids();
		Object.assign(base, { solids, clear: [...next, ...words] });
		const px = (n: number) => Math.max(READ, n * big);
		const turns = (l: readonly number[]) =>
			this.calm ? l.filter((x) => Math.abs(x) < 0.75) : l;

		if (s.over === "lost") {
			return {
				...base,
				id: "lost",
				yaw: ahead + 0.5,
				elev: 0.2,
				fov: 34,
				lenses: [34],
				points: [
					s.end.head.clone(),
					...this.end(),
					s.roadAt(s.shownS),
					s.roadAt(s.shownS - 2 * s.end.scale),
					s.roadAt(s.shownS + 1.5 * s.end.scale, 1.5 * s.end.scale),
				],
				safe: [-0.6, 0.6, -0.5, 0.55],
				read: [],
				px: 10,
				near: 4 + 5.5 * s.end.scale,
				keep: 2,
				blend: 0.6,
			};
		}
		const fin = s.finale;
		if (s.over === "won" && fin && fin.whole < 0) {
			/*
			 * low down, with the whole sky over it: that is where it is being written
			 */
			return {
				...base,
				id: "writing",
				yaw: ahead + 0.12,
				elev: 0.015,
				fov: 50,
				lenses: [50],
				points: [me, ...next],
				read: next,
				px: px(24),
				safe: [-0.86, 0.3, -0.92, -0.06],
				lead: -0.4,
				low: -0.62,
				keep: pts.length,
				near: 7,
				blend: 1.4,
			};
		}
		if (s.over === "won" && fin) {
			return {
				...base,
				id: "won",
				yaw: ahead + 0.12,
				elev: 0.02,
				fov: 50,
				lenses: [50],
				points: [me, s.roadAt(at + 3), s.roadAt(at - 9)],
				safe: [-0.8, 0.7, -0.96, -0.1],
				read: [],
				px: 10,
				near: 12,
				lead: -0.1,
				low: -0.36,
				keep: 1,
				blend: 2.2,
			};
		}
		if (s.over === "won") {
			return {
				...base,
				id: "won",
				yaw: ahead + 0.42,
				elev: 0.13,
				fov: 40,
				lenses: [40],
				points: [me, ...this.end(), s.roadAt(at + 4)],
				safe: [-0.82, 0.62, -0.62, 0.5],
				read: [],
				px: 10,
				near: 11,
				lead: 0.25,
				low: -0.4,
				keep: 1,
				blend: 1.5,
			};
		}

		// the hill has the picture to itself while it wakes: as far back as the
		// words allow
		const hill = s.things.find((t) => t.noun === "hill" && t.swell && !t.gone);
		if (hill && s.clock < s.reveal) {
			const at = s.standing(hill);
			const h = tr.heading(hill.u);
			const all = [-0.98, -0.5, 0, 0.6].flatMap((k) =>
				[0, hill.h].map(
					(y) =>
						new THREE.Vector3(
							at.x + Math.cos(h) * hill.front * k,
							at.y + y,
							at.z - Math.sin(h) * hill.front * k + 4,
						),
				),
			);
			const w = g && to < 30 ? words : [];
			return {
				...base,
				id: "reveal",
				yaw: ahead,
				elev: 0.16,
				points: [...pts, ...w, ...all],
				show: [{ points: all, weight: 2 }],
				turns: turns([-0.3, -0.1, 0.1, 0.3, 0.5, 0.7]),
				like: 0.3,
				along: [here, tr.heading(u + 4)],
				lenses: [45, 52, 58],
				fov: 52,
				px: px(23.5),
				read: [...next, ...w],
				keep: 4 + w.length,
				safe: [-0.94, 0.94, -0.86, 0.9],
				lead: 0.1,
				blend: 0.8,
			};
		}
		/*
		 * lanes: all of them in the picture, seen from low down if they lie over
		 * each other and from higher up if they lie side by side
		 */
		const ln = s.lanesNow();
		if (ln && !(g && s.shownS > ln.st.s1 - 7 && secs < 2.8)) {
			const w = ln.to.map((l) => s.face(l));
			const flat = ln.st.flatly;
			const top = Math.max(...ln.st.lanes.lanes.map((_, i) => ln.st.up(i)));
			const hunted = lead < 16 && ln.near !== true ? this.end() : [];
			const g0 = ln.st.giant;
			const big: THREE.Vector3[] = [];
			if (g0 && g0.until === 0) {
				const p = g0.g.getWorldPosition(new THREE.Vector3());
				if (Math.abs(p.x - me.x) < 34) {
					for (const [a, b] of [
						[-0.4, 0.98],
						[0.4, 0.98],
					]) {
						big.push(
							p
								.clone()
								.addScaledVector(
									new THREE.Vector3(Math.cos(ahead), 0, -Math.sin(ahead)),
									a * g0.loom,
								)
								.setY(p.y + b * g0.loom),
						);
					}
				}
			}
			return {
				...base,
				id: "lanes",
				yaw: ahead + (hunted.length ? 0.16 : -0.12),
				elev: big.length ? (flat ? 0.12 : 0.03) : flat ? 0.22 : 0.06,
				fov: big.length ? 48 : 38,
				lenses: [big.length ? 48 : 38],
				points: [
					...pts,
					...w,
					...big,
					s.roadAt(at + 9, s.laneUp + 0.3),
					...(big.length ? [] : [s.roadAt(at + 1.5, top + 2.0)]),
					...hunted,
				],
				read: ln.near ? [...next, ...w] : next,
				keep: pts.length + (ln.near ? w.length + 2 : 0),
				px: px(big.length ? 22 : 24),
				lead: hunted.length ? -0.1 : -0.58,
				low: -0.5,
				safe: [-0.92, 0.93, -0.84, 0.9],
				blend: hunted.length ? 0.9 : 0.6,
			};
		}
		const about = this.about(by);
		const soon = !!g && (to < 27 || secs < (about.back ? 4.4 : 3.6));
		const sh = s.shown;
		const showing = !!sh && s.clock < sh.until;
		// what has just been changed stays in the picture until it has been seen,
		// unless the next choice cannot wait
		/*
		 * somebody a long way ahead who was touched by it will be in the next
		 * picture anyway
		 */
		const behind = showing && sh.on.some((x) => x === "end" || x.u < u + 2);
		const seen: Subject[] = showing
			? sh.on
					.filter((x) => !(behind && x !== "end" && x.u - u > 13))
					.filter(
						(x) =>
							x === "end" ||
							((!x.gone || s.clock - x.goneAt < 1.4) && x.u > u - 44),
					)
					.map((x) => ({
						points:
							x === "end" ? this.end() : x.u < u ? this.over(x) : this.of(x),
						weight: 1.6,
						solid: by.get(x),
					}))
			: [];
		const was = behind;
		if (g && soon && !(showing && secs > 2.6)) {
			const tops = s.guideTops;
			if (tops.length && !about.back) {
				return {
					...base,
					id: "choice",
					safe: [-0.86, 0.95, -0.78, 0.9],
					yaw: lerp(here, tr.heading(tr.uAt(g.s0 + 2)), 0.6) - 0.06,
					elev: 0.05,
					fov: 46,
					lenses: [46],
					points: [...pts, ...words, ...tops],
					read: [...next, ...words],
					px: px(20.5),
					lead: -0.62,
					keep: 4 + words.length,
					blend: 0.9,
				};
			}
			const back = about.back;
			const like = back ? 0.8 : -0.06;
			const facing = lerp(here, tr.heading(tr.uAt(g.s0 + 2)), 0.6);
			const hot =
				back &&
				about.list.length > 0 &&
				g.abouts.some((t) => t.u < u && t.state.heat > 0);
			/*
			 * before fire nobody can be found: then he keeps clear of it, and it is
			 * all to the left of him
			 */
			return {
				...base,
				id: back ? "choice back" : "choice",
				safe: [-0.8, 0.95, -0.74, 0.84],
				yaw: facing,
				points: [...pts, ...words, ...about.list.flatMap((x) => x.points)],
				show: about.list,
				turns: turns(hot ? BACK : back ? BEHIND : AHEAD),
				like: hot ? 0.4 : like,
				along: [here, tr.heading(u + 4), tr.heading(tr.uAt(g.s0 + 2))],
				read: [...next, ...words],
				px: px(back ? 22 : 20.5),
				lead: hot ? 0.02 : back ? -0.28 : -0.6,
				keep: 4 + words.length,
				blend: 0.85,
			};
		}
		const hot =
			was &&
			!!sh &&
			sh.on.some((x) => x !== "end" && x.u < u && x.state.heat > 0);
		if (showing && seen.length) {
			return {
				...base,
				elev: 0.045,
				fov: 52,
				lenses: [52],
				low: -0.46,
				id: was ? "seen back" : "seen",
				yaw: lerp(here, ahead, 0.6),
				points: [...pts, ...seen.flatMap((x) => x.points)],
				show: seen,
				turns: turns(hot ? BACK : was ? BEHIND : AHEAD),
				like: hot ? 0.4 : was ? 0.8 : -0.05,
				along: [here, tr.heading(u + 4)],
				px: px(21),
				lead: hot ? 0.02 : was ? -0.28 : -0.62,
				blend: 0.75,
			};
		}
		const f = s.fork;
		if (f && f.after.s - at < 9) {
			const w = f.lanes.flatMap((l) => [
				s.face(l.lets[0]),
				s.face(l.lets[Math.max(0, l.lets.length - 2)]),
			]);
			return {
				...base,
				id: "fork",
				yaw: ahead - 0.1,
				points: [...pts, ...w],
				read: [...next, ...w],
				px: px(24),
				lead: -0.5,
				keep: 4 + w.length,
				blend: 0.6,
			};
		}
		const ring = s.ring;
		if (ring && u > ring.u0 - 5) {
			return {
				...base,
				id: "round",
				yaw: ahead,
				elev: 0.27,
				fov: 40,
				lenses: [40],
				points: [...pts, ...this.of(ring.t)],
				px: px(25),
				lead: -0.4,
				blend: 1.1,
			};
		}
		/*
		 * a place that is entered by doors: from low down beside the road, up at
		 * them, until they have been taken in; then wide again as he goes in under
		 * them, because that is the first anybody sees of the inside
		 */
		const gate = s.country.gate;
		if (gate) {
			const d = (gate.x - me.x) * Math.cos(here);
			if (d > 14 && d < 60) {
				return {
					...base,
					id: "arrive",
					yaw: here - (this.calm ? 1.0 : 0.78),
					elev: -0.12,
					fov: 56,
					lenses: [56],
					points: [...pts, s.roadAt(at + 9, 0.4)],
					px: px(27),
					lead: -0.62,
					low: -0.62,
					safe: [-0.94, 0.9, -0.86, 0.9],
					near: 7,
					blend: 1.0,
				};
			}
			if (d <= 14 && d > -16) {
				return {
					...base,
					id: "enter",
					yaw: here - 0.42,
					elev: -0.03,
					fov: 54,
					lenses: [54],
					points: [...pts, s.roadAt(at + 9, 0.4)],
					px: px(27),
					lead: -0.55,
					low: -0.55,
					safe: [-0.94, 0.9, -0.84, 0.9],
					near: 7,
					blend: 1.2,
				};
			}
		}
		/* on a way of its own, with nothing to choose: the camera of that way */
		const w = s.now;
		const cam = w?.rule.cam;
		if (w && cam) {
			const inn = Math.min(
				1,
				Math.max(0, Math.min((s.shownS - w.s0) / 11, (w.s1 - s.shownS) / 9)),
			);
			const e = cam(
				clamp(s.view.going?.power ?? 0, 0, 1),
				w.rule.wave ? -s.turned / 0.75 : inn * inn * (3 - 2 * inn),
				w.move === "break" ? s.wallNear : 0,
			);
			const m = this.calm ? 0.45 : 1;
			s.leanTo = e.roll;
			const tall =
				w.move === "climb"
					? [s.roadAt(at + 6, 1.6)]
					: w.move === "dive"
						? [s.roadAt(at + 7, 0)]
						: w.move === "swing"
							? [me.clone().setY(me.y + 3.6)]
							: w.move === "break" && s.wallNear > 0.3
								? [me.clone().setY(me.y + 3)]
								: [];
			const wide = this.calm ? 34 : e.fov;
			return {
				...base,
				id: w.move,
				yaw: ahead + e.yaw * m + s.turned,
				elev: e.elev * m,
				fov: wide,
				lenses: [wide],
				points: [...pts, ...tall],
				px: px(e.px ?? 24),
				near: e.near,
				lead: e.lead,
				low: e.low,
				safe: [-0.92, 0.9, -0.84, 0.84],
				blend: 1.1,
			};
		}
		// between choices: whatever is happening to the end, or to me, and
		// otherwise the way ahead with the end in it if it is near enough
		const act = s.action();
		if (act.length) {
			const list = act.map((x) => ({
				points: x === "end" ? this.end() : this.of(x),
				weight: 1.2,
			}));
			const back = act.some((x) => x === "end" || x.u < u);
			return {
				...base,
				id: back ? "event back" : "event",
				yaw: ahead,
				points: [
					...pts,
					/* the road runs towards the reader and down: be there before the words are */ s.roadAt(
						at + 7,
						-0.7,
					),
					s.roadAt(at + 10, -0.7),
					...list.flatMap((x) => x.points),
				],
				show: list,
				turns: turns(back ? BACK : AHEAD),
				like: back ? 0.45 : 0,
				along: [here, tr.heading(u + 4)],
				elev: 0.04,
				fov: 46,
				lenses: [46],
				px: px(20),
				lead: back ? 0.14 : -0.4,
				blend: 0.7,
				keep: 6,
			};
		}
		if (hill && u > hill.u - hill.front && u < hill.u + hill.back - 2) {
			return {
				...base,
				id: "mount",
				yaw: ahead,
				elev: 0.15,
				points: [...pts, ...this.of(hill)],
				show: [{ points: this.of(hill), weight: 0.6 }],
				turns: turns([-0.2, 0, 0.2, 0.4]),
				like: 0.1,
				along: [here, tr.heading(u + 4)],
				lenses: [46],
				fov: 46,
				px: px(25),
				lead: -0.2,
				low: -0.1,
				safe: [-0.94, 0.9, -0.8, 0.7],
				blend: 1.1,
			};
		}
		const on = s.things.find(
			(x) =>
				x.ridden &&
				x.h > 1.6 &&
				!x.gone &&
				u > x.u - x.front * 0.9 &&
				u < x.u + x.back * 0.75,
		);
		if (on) {
			return {
				...base,
				id: "crest",
				yaw: ahead - 0.12,
				elev: 0.03,
				fov: 48,
				lenses: [48],
				points: [
					...pts,
					s.roadAt(at + 7, 0.2),
					...(lead < 14 ? this.end() : []),
				],
				...(lead < 14
					? {
							show: [{ points: this.end(), weight: 1 }],
							turns: turns([-0.1, 0.1, 0.25, 0.4, 0.55]),
							like: 0.2,
							along: [here, tr.heading(u + 4)],
						}
					: {}),
				safe: lead < 14 ? [-0.94, 0.88, -0.7, 0.6] : [-0.6, 0.8, -0.7, 0.45],
				px: px(20),
				lead: lead < 16 ? 0.16 : -0.36,
				low: -0.3,
				blend: 1.0,
			};
		}
		const chased = lead < 17;
		return {
			...base,
			id: chased ? "chased" : "ride",
			yaw: ahead,
			/*
			 * a breath: wide, from higher up, so that there is much ground and a high
			 * line of sky, and whoever is next is small and far off
			 */
			elev: chased ? 0.05 : 0.19,
			fov: chased ? 44 : 40,
			lenses: [chased ? 44 : 40],
			points: [...pts, s.roadAt(at + 10, 0.3), ...(chased ? this.end() : [])],
			show: chased ? [{ points: this.end(), weight: 1.5 }] : [],
			turns: turns(chased ? [-0.1, 0.05, 0.2, 0.35, 0.5, 0.65] : [-0.14]),
			like: chased ? 0.25 : -0.14,
			along: [here, tr.heading(u + 4)],
			safe: [-0.94, 0.88, -0.74, 0.66],
			px: px(chased ? 22 : 24.5),
			lead: chased ? 0.12 : -0.4,
			blend: 1,
		};
	}
}
