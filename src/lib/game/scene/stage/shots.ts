/** What the camera is asked for, moment by moment. Each shot says what must be readable, what it is there to show, and which turns it would try; `camera.ts` works out the rest.
 *
 * The rule behind all of them: whatever a choice is about is in the picture before the choice can be read, and stays until the change has been seen. When that is behind the rider
 * the camera turns to look back down the road, so that what is behind stands deep in the picture and the words run towards the reader. */
import * as THREE from "three";
import type { Shot, Solid, Subject } from "./camera";
import { flat, foot } from "./cast";
import type { Stage, Thing } from "./stage";
import { AVG, TILT, X_HEIGHT } from "./stage";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const AHEAD = [-0.8, -0.6, -0.4, -0.25, -0.1, 0.05, 0.2, 0.35, 0.5] as const;
const BACK = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1] as const;
const LENSES = [37, 43, 49] as const;
/** Smallest height of a letter that matters now, in points on the screen. */
const READ = 23.5;

export class Shots {
	/** The size of the window, and whether to hold back from big turns. */
	constructor(private s: Stage) {}
	private get calm() {
		return this.s.director.swing < 1;
	}
	/** Points that stand for a thing: its box, or for something vast only the part with the face. */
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
	/** What could stand in front of the words: the bodies near them, the end, and me. */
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
				list.push({ points: this.of(t), weight: 1.6, solid: by.get(t) });
				if ((t.hw > 12 ? t.u + t.back - 5 : t.u) < u + 2 && !t.far) {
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
	next(): Shot {
		const s = this.s;
		const at = s.rideS.x;
		const tr = s.track;
		const u = tr.uAt(at);
		const me = s.roadAt(at, 1.9);
		const ahead = tr.aim(u - 3, u + 14);
		const here = tr.heading(u);
		const g = s.gap;
		const to = g ? (g.s0 - at) / AVG : 99;
		const secs = to / Math.max(s.view.pace, 3);
		const lead = s.shownS - s.fallS;
		/** Letters ahead that he is already reading: a little over a second of them. */
		const look = clamp(Math.ceil(s.view.pace * 1.1), 5, 9);
		const next: THREE.Vector3[] = [];
		for (let i = s.pos, n = 0; i < s.path.length && n < look; i++, n++) {
			if (n % 4 === 0) {
				next.push(s.face(s.path[i]));
			}
		}
		while (next.length < 3) {
			next.push(
				next[next.length - 1] ?? s.roadAt(at + next.length * 2.6, -0.4),
			);
		}
		const words = g
			? g.lanes.flatMap((l) => [
					s.face(l.lets[0]),
					s.face(l.lets[Math.max(0, l.lets.length - 2)]),
				])
			: [];
		if (g) {
			words.push(s.roadAt(g.s0, 0.2));
		}
		const big = Math.max(1, s.director.tall / 900);
		const size = X_HEIGHT * Math.sin(Math.min(1.5, TILT + 0.22));
		const base = {
			size,
			near: 13,
			lead: -0.5,
			low: -0.5,
			keep: 4,
			elev: 0.23,
			fov: 37,
			px: 27 * big,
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

		// the hill has the picture to itself while it wakes: as far back as the words allow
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
				along: [here],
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
		const about = this.about(by);
		const soon = !!g && (to < 27 || secs < (about.back ? 4.4 : 3.6));
		const sh = s.shown;
		const showing = !!sh && s.clock < sh.until;
		// what has just been changed stays in the picture until it has been seen, unless the next choice cannot wait
		const seen: Subject[] = showing
			? sh.on
					.filter(
						(x) =>
							x === "end" ||
							((!x.gone || s.clock - x.goneAt < 1.4) && x.u > u - 44),
					)
					.map((x) => ({
						points: x === "end" ? this.end() : this.of(x),
						weight: 1.6,
						solid: by.get(x),
					}))
			: [];
		const was = showing && sh.on.some((x) => x === "end" || x.u < u + 2);
		if (g && soon && !(showing && secs > 2.6)) {
			const back = about.back;
			const like = back ? 0.5 : -0.06;
			const facing = lerp(here, tr.heading(tr.uAt(g.s0 + 2)), 0.6);
			return {
				...base,
				id: back ? "choice back" : "choice",
				yaw: facing,
				points: [...pts, ...words, ...about.list.flatMap((x) => x.points)],
				show: about.list,
				turns: turns(back ? BACK : AHEAD),
				like,
				along: [here, tr.heading(tr.uAt(g.s0 + 2))],
				read: [...next, ...words],
				px: px(back ? 23.5 : 24.5),
				lead: back ? -0.1 : -0.66,
				keep: 4 + words.length,
				blend: 0.85,
			};
		}
		if (showing && seen.length) {
			return {
				...base,
				id: was ? "seen back" : "seen",
				yaw: lerp(here, ahead, 0.6),
				points: [...pts, ...seen.flatMap((x) => x.points)],
				show: seen,
				turns: turns(was ? BACK : AHEAD),
				like: was ? 0.5 : -0.05,
				along: [here],
				px: px(24),
				lead: was ? 0.1 : -0.45,
				blend: 0.8,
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
		// between choices: whatever is happening to the end, or to me, and otherwise the way ahead with the end in it if it is near enough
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
				points: [...pts, ...list.flatMap((x) => x.points)],
				show: list,
				turns: turns(back ? BACK : AHEAD),
				like: back ? 0.45 : 0,
				along: [here],
				px: px(24),
				lead: back ? 0 : -0.4,
				blend: 0.9,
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
				along: [here],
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
				yaw: ahead - 0.18,
				elev: 0.15,
				fov: 43,
				lenses: [43],
				points: [...pts, s.roadAt(at + 9, 0.2)],
				safe: [-0.6, 0.7, -0.7, 0.45],
				px: px(26),
				lead: -0.36,
				low: -0.36,
				blend: 1.1,
			};
		}
		const chased = lead < 17;
		return {
			...base,
			id: chased ? "chased" : "ride",
			yaw: ahead,
			elev: 0.2,
			points: [...pts, s.roadAt(at + 10, 0.3), ...(chased ? this.end() : [])],
			show: chased ? [{ points: this.end(), weight: 1 }] : [],
			turns: turns(chased ? [...AHEAD, 0.65] : [-0.14]),
			like: chased ? 0.3 : -0.14,
			along: [here],
			safe: [-0.94, 0.88, -0.74, 0.66],
			px: px(chased ? 25 : 28),
			lead: chased ? 0 : -0.4,
			blend: 1,
		};
	}
}
