// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Who the picture is of, and where he stands in it. The camera does not go
 * looking for giants: it holds still on him who rides and on his words, and the
 * giant comes into the picture.
 *
 * There is one, always, and he stands far off, where the land ends: as high as
 * a mountain and as slow. From there he goes along with us as the moon does, so
 * nothing of him slides over the ground by the road, and the light behind him
 * is behind all of him. While something is to be said of him he is half the
 * height of the picture and more; in a breath he is a long way back, whole and
 * small against his light. Whoever comes after him climbs over the edge of the
 * land when he has gone down behind it. What the road does to him by the way
 * (`stage.ts`) is still done where he would stand, and is not drawn.
 */
import * as THREE from "three";
import type { State } from "../../contract";
import {
	borrow,
	flat,
	foot,
	give,
	heavy,
	isBridge,
	isEditor,
	isHill,
	loaded,
	type Told,
} from "../../scene/cast";
import { REAL } from "./bounds";
import { Double } from "./double";
import type { Stage, Thing } from "./stage";

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => {
	const k = clamp(x);
	return k * k * (3 - 2 * k);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** These hang in the air, and throw less on the ground. */
const LIGHT = new Set(["ghost", "harpy", "hornet", "kite", "wisp", "firefly"]);
/** These the road itself lies on: they stay where they are. */
const ROAD = new Set(["hill", "bridge", "editor", "end"]);
const PLAIN: State = {
	size: 0,
	heat: 0,
	noise: 0,
	heart: 0,
	body: 0,
	water: 0,
};
/**
 * How far off the land has something in it that he may not stand behind: the
 * ring of seats, the wave.
 */
const DEEP: Record<string, number> = { circus: 76, harbour: 66 };
/**
 * Anybody who can have the picture, whoever keeps him: somebody by the road,
 * the one across the lanes, the one at the end of a fork.
 */
export interface Star {
	id: unknown;
	noun: string;
	body: Told;
	root: THREE.Object3D;
	scale: number;
	h: number;
	/** Half of what he takes up along the road, and across it. */
	wide: number;
	deep: number;
	/** From his root to his middle, along the road. */
	mid: number;
	/** Something is to be said of him, or has just been. */
	told: boolean;
	thing: Thing | null;
	put(p: THREE.Vector3, scale: number, yaw: number): void;
}
/** What he takes up, with his root drawn at this scale. */
function fills(noun: string, body: Told, scale: number) {
	const f = still(noun, body, scale);
	const p = (
		body as unknown as {
			p?: { bones?: THREE.Bone[]; mesh: THREE.Mesh; home: THREE.Vector3[] };
		}
	).p;
	/* asleep, on end, reaching: as he is, and not as he stands by nature */
	if (p?.bones) {
		const k = p.mesh.scale.x * scale;
		let top = 0;
		let a = 0;
		let z = 0;
		const ends = tips(p.mesh.geometry, p.home);
		p.bones.forEach((b, i) => {
			const m = (POOL[i] ??= new THREE.Matrix4()).compose(
				b.position,
				b.quaternion,
				b.scale,
			);
			const up =
				b.parent && b.parent !== p.mesh
					? p.bones!.indexOf(b.parent as THREE.Bone)
					: -1;
			if (up >= 0 && up < i) {
				m.premultiply(POOL[up]);
			}
			const e = m.elements;
			a = Math.min(a, e[12]);
			z = Math.max(z, e[12]);
			/*
			 * not the joint, but what hangs on it: a boar on his hind legs is a third
			 * taller than his neck
			 */

			/*
			 * and what he holds out towards us is nearer, and so stands higher in the
			 * picture
			 */
			for (const q of ends[i]) {
				const y = (e[1] * q.x + e[5] * q.y + e[9] * q.z + e[13]) * k;
				const out =
					(NEAR.c * (e[2] * q.x + e[6] * q.y + e[10] * q.z + e[14]) -
						NEAR.s * (e[0] * q.x + e[4] * q.y + e[8] * q.z + e[12])) *
					k;
				top = Math.max(
					top,
					(y - NEAR.eye) / Math.max(0.4, 1 - out * NEAR.per) + NEAR.eye,
				);
			}
		});
		a *= k;
		z *= k;
		if (top > f.h) {
			f.h = Math.min(top, f.h * 3.6);
		}
		if (a < f.mid - f.wide || z > f.mid + f.wide) {
			const x0 = Math.min(a, f.mid - f.wide);
			const x1 = Math.max(z, f.mid + f.wide);
			f.wide = Math.min((x1 - x0) / 2, f.wide * 1.6);
			f.mid = (x0 + x1) / 2;
		}
	}
	return f;
}
/**
 * He goes along with the picture, and he is a mountain: the rider shoots off at
 * a key and a lens changes in a frame, and he does neither. As fast as anybody
 * may go here, metres a second.
 */
const FAST = 28;
/** So far may he be left behind by the picture before he gives up. */
const BEHIND = 14;
/**
 * Seconds in which somebody who has been made small comes up by the road, or
 * goes down there.
 */
const COMES = 0.3;
/**
 * The same one in another body: it stands as the first did, and goes on from
 * there.
 */
const like = (b: unknown, a: unknown) => {
	const first = heavy(a as Told);
	/* whose body is still being made has no pose to give */
	if (first) {
		(heavy(b as Told) as { like?: (o: unknown) => void } | null)?.like?.(first);
	}
};
const POOL: THREE.Matrix4[] = [];
/**
 * How he stood a frame ago, in his own measure: a metre of his over how far off
 * he is, how high the eye is over his feet, and how he is turned.
 */
const NEAR = { per: 0, eye: 0, c: Math.cos(0.3), s: Math.sin(0.3) };
/**
 * For each joint the furthest there is of him on it, eight ways, from the
 * joint: a hand that hangs is the highest there is of him when he throws it up.
 * Every fifth point is near enough, and it is done once for a body.
 */
const TIPS = new WeakMap<THREE.BufferGeometry, THREE.Vector3[][]>();
const WAYS = [
	[0, 1, 0],
	[-1, 0.3, 0],
	[1, 0.3, 0],
	[-1, -0.6, 0],
	[1, -0.6, 0],
	[0, -1, 0],
	[0, 0.3, 1],
	[0, 0.3, -1],
];
function tips(g: THREE.BufferGeometry, home: THREE.Vector3[]) {
	let t = TIPS.get(g);
	if (t) {
		return t;
	}
	const P = g.getAttribute("position");
	const I = g.getAttribute("skinIndex");
	const W = g.getAttribute("skinWeight");
	const G = g.getAttribute("grow");
	const best = home.map(() => WAYS.map(() => [-1e9, -1]));
	for (let i = 0; i < P.count; i += 5) {
		if (W.getX(i) < 0.5 || (G && G.getX(i) > 0)) {
			continue;
		}
		const j = I.getX(i);
		const o = home[j];
		if (!o) {
			continue;
		}
		const x = P.getX(i) - o.x;
		const y = P.getY(i) - o.y;
		const z = P.getZ(i) - o.z;
		WAYS.forEach((w, k) => {
			const d = x * w[0] + y * w[1] + z * w[2];
			if (d > best[j][k][0]) {
				best[j][k] = [d, i];
			}
		});
	}
	t = best.map((b, j) =>
		[...new Set(b.map((x) => x[1]))]
			.filter((i) => i >= 0)
			.map((i) => new THREE.Vector3().fromBufferAttribute(P, i).sub(home[j])),
	);
	TIPS.set(g, t);
	return t;
}
function still(noun: string, body: Told, scale: number) {
	const own = heavy(body);
	const r = REAL[noun];
	const f = foot(noun);
	if (!r) {
		return {
			h: f.h * scale,
			wide: ((f.x1 - f.x0) / 2) * scale,
			deep: ((f.z1 - f.z0) / 2) * scale,
			mid: ((f.x0 + f.x1) / 2) * scale,
			low: 0,
		};
	}
	const k = ((own?.drawn ?? 1) / r[6]) * scale;
	return {
		h: r[3] * k,
		wide: ((r[1] - r[0]) / 2) * k,
		deep: ((r[5] - r[4]) / 2) * k,
		mid: ((r[0] + r[1]) / 2) * k,
		low: r[2] * k,
	};
}
/** Where he is drawn now, for whoever puts light behind him. */
export interface Box {
	x: number;
	y: number;
	z: number;
	h: number;
	wide: number;
	deep: number;
	/**
	 * Where his feet will be when he is there. The light is there already: they
	 * go down and come up before it, as shadows do on a sheet.
	 */
	y0: number;
	/** 0 not there yet, 1 there. */
	up: number;
}

const R = new THREE.Vector3();
const N = new THREE.Vector3();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const E = new THREE.Vector3();
const T = new THREE.Vector3();
const E2 = new THREE.Vector3();
/**
 * What he throws on the plain. The light is behind him, so it comes towards us,
 * and it is what puts his feet on the ground: black where he stands, and gone
 * some way before it gets here.
 */
export function shadow() {
	const g = new THREE.PlaneGeometry(2, 1)
		.rotateX(-Math.PI / 2)
		.translate(0, 0, 0.5);
	const k = { value: 0 };
	const foot = { value: 0.1 };
	const mat = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		polygonOffset: true,
		polygonOffsetFactor: -4,
		polygonOffsetUnits: -8,
		toneMapped: false,
		uniforms: { k, foot },
		vertexShader: `
			varying vec2 v;
			uniform float foot;
			void main() {
				v = vec2( position.x, position.z );
				vec3 p = position;
				p.z = p.z * ( 1.0 + foot ) - foot;
				v.y = p.z;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
			}
		`,
		fragmentShader: `
			varying vec2 v;
			uniform float k;
			uniform float foot;
			void main() {
				float at = v.y > 0.0 ? 0.0 : v.y / foot;
				float a = 1.0 - smoothstep( 0.35, 1.0, length( vec2( v.x, at ) ) );
				float t = clamp( v.y, 0.0, 1.0 );
				a *= ( 1.0 - t ) * ( 1.0 - 0.45 * t );
				gl_FragColor = vec4( 0.03, 0.045, 0.065, k * 0.78 * a );
			}
		`,
	});
	const mesh = new THREE.Mesh(g, mat);
	mesh.frustumCulled = false;
	mesh.renderOrder = 2;
	mesh.visible = false;
	mesh.name = "what he throws";
	return { mesh, k, foot };
}
/** 2: a black shape before his own light (`bodies/heavy.ts`). 1: as he is. */
const black = (b: unknown, k: number) => {
	const q = (b as { skin?: { uShow: { value: number } } }).skin;
	if (q) {
		q.uShow.value = k;
	}
};
export class Framing {
	star: Star | null = null;
	box: Box | null = null;
	private old: Star | null = null;
	private oldAt = 0;
	/**
	 * Somebody who is not by the road at all, and only over there: the small one
	 * as his shadow is, or whoever is to come, or whoever was last.
	 */
	private lone: { noun: string; body: Told; state: State } | null = null;
	private last = "";
	/** 0 behind the edge of the land, 1 there. */
	private rise = 0;
	private az = 0;
	private frac = 0.4;
	private first = true;
	private side = 0.3;
	private floor: number | null = null;
	private up1 = false;
	private room = 1;
	private above = 0;
	private took: {
		id: unknown;
		scale: number;
		h: number;
		wide: number;
		mid: number;
	} | null = null;
	/**
	 * How much of whoever is small is there by the road. Not there at all:
	 * nothing is kept.
	 */
	private small = new WeakMap<Thing, number>();
	/**
	 * The small one that was by the road when he grew: he himself is over there
	 * now, and this goes down.
	 */
	private left: { noun: string; body: Told; k: number; n: number } | null =
		null;
	/** Where over there he is, across the picture, and where in the world. */
	private slide = { x: 0, v: 0 };
	private stay = new THREE.Vector3();
	/**
	 * The road turns round and the picture with it, faster than he may go: he
	 * goes down where he stands, and comes up where he belongs once it is slower.
	 */
	private dives = false;
	private aim = new THREE.Vector3();
	private cast = shadow();
	/** Himself again in the water of the mirror. */
	readonly double = new Double();
	constructor(private s: Stage) {}
	reset() {
		this.cast.mesh.visible = this.double.mesh.visible = false;
		this.star = this.old = null;
		this.box = null;
		this.rise = 0;
		this.dives = false;
		this.first = true;
		this.up1 = false;
		this.dismiss();
		this.parted();
		this.gone_();
		this.small = new WeakMap();
		this.last = "";
	}
	/**
	 * One of those who stand over there only, on his way down while another of
	 * them comes up.
	 */
	private parting: { noun: string; body: Told } | null = null;
	private parted() {
		const l = this.parting;
		if (!l) {
			return;
		}
		this.parting = null;
		l.body.root.removeFromParent();
		give(l.noun, l.body, true);
	}
	private gone_() {
		const l = this.left;
		if (!l) {
			return;
		}
		this.left = null;
		l.body.root.removeFromParent();
		give(l.noun, l.body, true);
	}
	/** Is he over there, or still on his way down? */
	shows(id: unknown) {
		return this.star?.id === id || this.old?.id === id;
	}
	/**
	 * He grows again: whoever stood for him over there gets his place by the
	 * road, and goes down into it.
	 */
	private swap(t: Thing) {
		const l = this.lone!;
		this.lone = null;
		this.gone_();
		like(t.body, l.body);
		t.body.update(0);
		const r = l.body.root;
		const o = t.body.root;
		l.body.set(l.state, true);
		black(l.body, 2);
		r.position.copy(o.position);
		r.quaternion.copy(o.quaternion);
		this.left = {
			noun: l.noun,
			body: l.body,
			k: o.scale.x,
			n: this.small.get(t) ?? 0,
		};
		this.small.delete(t);
	}
	private dismiss() {
		const l = this.lone;
		if (!l) {
			return;
		}
		this.lone = null;
		l.body.root.removeFromParent();
		give(l.noun, l.body, true);
	}
	/** The same figure, over there only. */
	private alone(noun: string, state: State, told: boolean): Star | null {
		if (!loaded(noun)) {
			return null;
		}
		if (this.lone && this.lone.noun !== noun) {
			/* the picture was his: he goes down first */
			if (
				this.lone.body.root === this.star?.root &&
				this.rise > 0.3 &&
				!this.old &&
				!this.parting
			) {
				this.parting = this.lone;
				this.lone = null;
			} else {
				this.dismiss();
			}
		}
		if (!this.lone) {
			const body = borrow(noun);
			body.set({ ...state, size: Math.max(0, state.size) }, true);
			if (this.star?.noun === noun) {
				like(body, this.star.body);
			}
			this.s.scene.add(body.root);
			this.lone = { noun, body, state };
		}
		const { body } = this.lone;
		const one = fills(noun, body, 1);
		const k = Math.min(11 / one.h, 17 / (2 * one.wide));
		const f = fills(noun, body, k);
		return {
			id: `alone ${noun}`,
			noun,
			body,
			root: body.root,
			scale: k,
			h: f.h,
			wide: f.wide,
			deep: f.deep,
			mid: f.mid,
			told,
			thing: null,
			put: (p, k2, yaw) => {
				body.root.position.copy(p);
				body.root.scale.setScalar(k2);
				body.root.rotation.y = yaw;
			},
		};
	}
	/** Can he have it? */
	static can(t: Thing | "end" | null | undefined): t is Thing {
		return (
			!!t &&
			t !== "end" &&
			!t.gone &&
			!t.far &&
			!t.swell &&
			!t.rides &&
			!flat(t.noun) &&
			!ROAD.has(t.noun)
		);
	}
	private of(t: Thing): Star {
		const s = this.s;
		const f = fills(t.noun, t.body, t.body.root.scale.x);
		return {
			id: t,
			noun: t.noun,
			body: t.body,
			root: t.body.root,
			scale: t.body.root.scale.x,
			h: f.h,
			wide: f.wide,
			deep: f.deep,
			mid: f.mid,
			told:
				!!s.gap?.abouts.includes(t) ||
				!!(s.shown?.on.includes(t) && s.clock < s.shown.until),
			thing: t,
			put: (p, k, yaw) => {
				const r = t.body.root;
				r.position.copy(p);
				r.scale.setScalar(k);
				r.rotation.y = yaw;
			},
		};
	}
	/**
	 * Who it is: whoever a word has just changed, whoever the next one is about,
	 * whoever comes next, and otherwise the last one stays.
	 */
	/**
	 * Somebody keeps it for a moment, and as long as a word has just been said of
	 * him: the picture does not change under a word.
	 */
	private since = -9;
	private pick(): Star | null {
		const now = this.star;
		const q = this.pick0();
		if (now && q && q.id !== now.id) {
			const c = this.s.clock;
			const t = now.thing;
			if (
				t &&
				this.s.things.includes(t) &&
				Framing.can(t) &&
				t.state.size >= 0 &&
				(c - this.since < 1.6 || this.s.lamp.fresh < 1.4)
			) {
				return this.of(t);
			}
		}
		return q;
	}
	/**
	 * The hill, the editor and the bridge do what they do with their hands on the
	 * road, and have pictures of their own (`shots.ts`, `lamp.ts`). While one of
	 * them is at it nobody else is there.
	 */
	get boss(): Thing | null {
		const s = this.s;
		const u = s.track.uAt(s.shownS);
		for (const t of s.things) {
			if (t.gone || t.far) {
				continue;
			}
			const b = t.body;
			const told =
				!!s.gap?.abouts.includes(t) ||
				(!!s.shown?.on.includes(t) && s.clock < s.shown.until);
			const [ahead, past] = isHill(b)
				? [16, told ? 66 : 3]
				: isEditor(b)
					? [30, told ? 30 : 8]
					: isBridge(b)
						? [12, told ? 9 : 3]
						: [-1, -1];
			if (ahead > 0 && u > t.u - t.front - ahead && u < t.u + t.back + past) {
				return t;
			}
		}
		return null;
	}
	private pick0(): Star | null {
		/* the back he is riding over is the picture, and it has its own */
		if (this.boss) {
			return null;
		}
		const q = this.pick_();
		if (q) {
			const t = q.thing;
			/*
			 * he has been made small: he is there, by the road, and over there is
			 * what he throws on the sky
			 */
			if (t && t.state.size < 0) {
				const a = this.alone(t.noun, t.state, q.told);
				if (a) {
					return a;
				}
			}
			this.last = q.noun;
			return q;
		}
		/* nobody is here: whoever is to come, or whoever was here last */
		const s = this.s;
		let to: { noun: string; state: State } | null = null;
		for (const p of s.brain.road()) {
			const b = p.brings?.find((x) => !flat(x.noun) && !ROAD.has(x.noun));
			if (b) {
				to = b;
				break;
			}
		}
		const noun = to?.noun ?? this.last;
		return noun ? this.alone(noun, to?.state ?? PLAIN, false) : null;
	}
	private pick_(): Star | null {
		const s = this.s;
		const c = s.clock;
		const st = s.lanesNow()?.st;
		const g = st?.giant;
		if (g && g.until === 0) {
			const q = g.root.rotation.y;
			const f = fills(g.noun, g.who, g.who.root.scale.x);
			return {
				id: g.who,
				noun: g.noun,
				body: g.who,
				root: g.g,
				scale: 1,
				h: f.h,
				wide: f.wide,
				deep: f.deep,
				mid: f.mid,
				told: s.shownS > st.s0 - 6,
				thing: null,
				put: (w, k2, yaw) => {
					g.root.updateWorldMatrix(true, false);
					g.g.position.copy(g.root.worldToLocal(A.copy(w)));
					g.g.scale.setScalar(k2);
					g.g.rotation.y = yaw - q;
				},
			};
		}
		const o = s.guide;
		if (o) {
			const r = o.body.root;
			o.home ??= { p: r.position.clone(), k: r.scale.x, yaw: r.rotation.y };
			const { home } = o;
			const f = fills(o.noun, o.body, home.k);
			return {
				id: o.body,
				noun: o.noun,
				body: o.body,
				root: r,
				scale: home.k,
				h: f.h,
				wide: f.wide,
				deep: f.deep,
				mid: f.mid,
				told: true,
				thing: null,
				put: (w, k2, yaw) => {
					r.position.copy(w);
					r.scale.setScalar(k2);
					r.rotation.y = yaw;
				},
			};
		}
		const u = s.track.uAt(s.shownS);
		const now = this.star?.thing ?? null;
		const on =
			s.shown && c < s.shown.until
				? (s.shown.on.find((x) => Framing.can(x)) as Thing | undefined)
				: undefined;
		if (on) {
			return this.of(on);
		}
		/* whoever is being passed is seen past */
		if (
			now &&
			Framing.can(now) &&
			s.things.includes(now) &&
			now.way &&
			u > now.u - now.front - 6 &&
			u < now.u + now.back + 1
		) {
			return this.of(now);
		}
		const a = s.gap?.abouts.find((x) => Framing.can(x));
		if (a) {
			return this.of(a);
		}
		let next: Thing | null = null;
		for (const t of s.things) {
			if (
				Framing.can(t) &&
				!t.met &&
				t.u + t.back > u &&
				(!next || t.u < next.u)
			) {
				next = t;
			}
		}
		if (next) {
			return this.of(next);
		}
		if (now && Framing.can(now) && s.things.includes(now)) {
			return this.of(now);
		}
		let last: Thing | null = null;
		for (const t of s.things) {
			if (Framing.can(t) && (!last || t.u > last.u)) {
				last = t;
			}
		}
		return last ? this.of(last) : null;
	}
	/** Is he the one who has the picture? He is not forgotten while he has. */
	has(t: Thing) {
		return this.star?.id === t;
	}
	/** Is this one here by the road, and not over there or nowhere? */
	here(t: Thing) {
		return t.rides || ROAD.has(t.noun) || flat(t.noun);
	}
	/**
	 * After the camera. `end` is how much of the left of the picture is somebody
	 * else's.
	 */
	update(dt: number) {
		const s = this.s;
		const c = s.camera;
		const calm = s.director.swing < 1;
		const yaw = s.director.yaw;
		const tv = Math.tan((c.fov * Math.PI) / 360);
		const th = tv * c.aspect;
		let q = this.pick();
		{
			/*
			 * the black sun of the last page hangs at the left, where the end always
			 * is, however the road turns
			 */
			const k = s.country;
			const g = k.stopGone
				? null
				: k.giants.find(
						(x) => x.far.name === "the full stop" && x.mesh.visible,
					);
			if (g) {
				const far = 196;
				const x = -0.62 * far * th;
				g.mesh.position.x =
					c.position.x - Math.sin(yaw) * far + Math.cos(yaw) * x;
				g.mesh.position.z =
					c.position.z - Math.cos(yaw) * far - Math.sin(yaw) * x;
				g.mesh.updateMatrixWorld();
				k.stopAt.copy(g.mesh.position);
			}
		}
		/* somebody else: the one there was goes down behind the edge of the land */
		const was = this.star;
		if (was && (!q || q.id !== was.id)) {
			const same = q && q.noun === was.noun;
			if (!same && was.root.parent && this.rise > 0.3 && !this.old) {
				this.old = was;
				this.oldAt = s.clock;
				this.went = this.gone;
			}
			if (!same) {
				this.rise = 0;
				this.dives = false;
				this.since = s.clock;
			}
			this.first = !same;
		}
		this.star = q;
		if (q) {
			black(q.body, 2);
		}
		/*
		 * as black as he can be, whatever he is made of; and those with pictures of
		 * their own as they were made
		 */
		for (const t of s.things) {
			if (!t.rides) {
				black(
					t.body,
					isHill(t.body)
						? 1.2
						: isEditor(t.body)
							? 1.05
							: isBridge(t.body)
								? 1
								: 2,
				);
			}
		}
		/*
		 * nobody else that is large is drawn; and whoever is small comes up by the
		 * road and goes down there, and is not found there
		 */
		for (const t of s.things) {
			if (!t.rides && !ROAD.has(t.noun) && !flat(t.noun)) {
				const r = t.body.root;
				const was = this.small.get(t);
				if (q && q.id === t) {
					if (was && this.lone?.noun === t.noun) {
						this.swap(t);
					}
					this.small.delete(t);
					r.visible = true;
					continue;
				}
				const by = !!q && t.state.size < 0 && q.id === `alone ${t.noun}`;
				const n = was === undefined ? 0 : clamp(was + (by ? dt : -dt) / COMES);
				if (by || n > 0) {
					this.small.set(t, n);
				} else {
					this.small.delete(t);
				}
				r.visible = n > 0;
				if (n > 0 && n < 1) {
					r.scale.multiplyScalar(ease(n));
				}
			}
		}
		if (this.left) {
			const l = this.left;
			l.n -= dt / COMES;
			if (l.n <= 0) {
				this.gone_();
			} else {
				l.body.root.visible = true;
				l.body.root.scale.setScalar(l.k * ease(l.n));
				l.body.update(dt);
			}
		}
		for (const g of s.guidesAll) {
			g.body.root.visible = !!q && q.root === g.body.root;
		}
		if (this.old) {
			const o = this.old;
			const t = (s.clock - this.oldAt) / 0.35;
			if (t >= 1 || !o.root.parent) {
				this.old = null;
			} else if (this.went) {
				const w = this.went;
				o.root.visible = true;
				o.put(
					T.copy(w.p).setY(w.p.y - w.h * 1.15 * (calm ? ease(t) : t * t)),
					w.k,
					w.yaw,
				);
			} else {
				this.old = null;
			}
		}
		if (this.parting) {
			if (this.old?.root === this.parting.body.root) {
				this.parting.body.update(dt);
			} else {
				this.parted();
			}
		}
		if (this.lone) {
			if (q && q.id === `alone ${this.lone.noun}`) {
				this.lone.body.root.visible = true;
				this.lone.body.update(dt);
			} else if (!this.old || this.old.root !== this.lone.body.root) {
				this.dismiss();
			}
		}
		if (!q) {
			this.box = null;
			this.cast.mesh.visible = this.double.mesh.visible = false;
			return;
		}
		{
			/* he breathes and reaches, and does not grow and shrink by it */
			const u = this.took;
			if (!u || u.id !== q.id || Math.abs(u.scale - q.scale) > 0.3 * q.scale) {
				this.took = {
					id: q.id,
					scale: q.scale,
					h: q.h,
					wide: q.wide,
					mid: q.mid,
				};
			} else {
				const e = 1 - Math.exp(-dt * (q.h > u.h ? 12 : 0.8));
				for (const k of ["h", "wide", "mid"] as const) {
					u[k] += (q[k] - u[k]) * e;
					q[k] = u[k];
				}
			}
		}
		const fresh = this.first || !dt;
		if (this.first) {
			this.first = false;
			this.az = yaw;
			this.frac = q.told ? 0.8 : 0.6;
		}
		R.set(Math.cos(yaw), 0, -Math.sin(yaw));
		N.set(-Math.sin(yaw), 0, -Math.cos(yaw));
		E.copy(c.position);
		this.rise = this.dives
			? Math.max(0, this.rise - dt / 0.35)
			: Math.min(1, this.rise + dt / (calm ? 1.6 : 0.42));
		/*
		 * he is nearly all there at once, before the other has gone: the light is
		 * never left with nobody in it
		 */
		const risen = calm ? ease(this.rise) : 1 - (1 - this.rise) ** 3;
		const lag = wrap(yaw - this.az);
		this.az += lag * (1 - Math.exp(-dt * 0.55));
		const close = s.nearEnd;
		/*
		 * and never behind the rider: where the end has a part in it he rides
		 * nearer the middle
		 */
		this.side +=
			(clamp(
				E2.copy(s.hero.position).project(c).x + 0.78,
				close > 0.5 ? 0.4 : 0.28,
				0.6,
			) -
				this.side) *
			(1 - Math.exp(-dt * 1.5));
		const want = Math.min(
			this.room,
			(q.told ? (q.thing && q.thing.state.size < 0 ? 0.58 : 0.8) : 0.62) +
				/* where the road goes up, his feet stay on the land and the words climb before him: he is so much taller */ this
					.above,
		);
		this.frac +=
			(want - this.frac) *
			(1 - Math.exp(-dt * (this.frac > this.room ? 2.4 : 0.7)));
		const d = DEEP[s.country.lit] ?? 80;
		const t0 = Math.tan(Math.PI / 9);
		const turnF = Math.abs(Math.cos(0.3));
		const across = q.wide * turnF + q.deep * (1 - turnF);
		/*
		 * no wider than leaves the rider his ground, and no higher than the picture
		 * has room over the edge of the land
		 */
		const span = 2 * d * t0;
		const H = Math.min(
			Math.min(this.frac, this.room) * span,
			(0.7 * span * c.aspect * q.h) / (2 * across),
		);
		const VAST = H / q.h;
		const WF = across * VAST;
		const wide = WF / (d * th);
		let sx = this.side + Math.tan(clamp(wrap(yaw - this.az), -0.5, 0.5)) / th;
		{
			/*
			 * never behind the rider, and not over the right edge if it can be helped
			 */
			const mx = E2.copy(s.hero.position).project(c).x;
			sx = clamp(
				sx,
				Math.min(0.62, Math.max(-0.32, mx + 0.14) + wide),
				Math.max(this.side, 0.96 - wide),
			);
		}
		/* his feet are where the land ends, a little behind its edge */
		const far0 = d;
		A.copy(E)
			.addScaledVector(N, far0)
			.addScaledVector(R, sx * far0 * th);
		const g0 =
			s.country.lit === "library"
				? s.at.y - 5
				: Math.max(
						s.at.y - 9,
						Math.min(s.at.y + 5, s.country.ground(A.x, A.z)),
					);
		this.floor =
			this.floor === null || !this.up1
				? g0
				: this.floor + (g0 - this.floor) * (1 - Math.exp(-dt * 7));
		this.up1 = true;
		let foot0 = E.y + ((this.floor - E.y) / far0) * d - 0.01 * H;
		{
			T.copy(E)
				.addScaledVector(N, d)
				.addScaledVector(R, sx * d * th)
				.setY(foot0)
				.project(c);
			/*
			 * how high he is is told for a lens of forty degrees, and most lenses
			 * here are longer: the room over his feet has to be told for the same
			 * one, or he stands a third too tall and his head is out of the picture
			 */
			this.room = clamp(
				(((LIGHT.has(q.noun) ? 0.8 : 0.92) - T.y) / 2) *
					(tv / Math.tan(Math.PI / 9)),
				0.2,
				1,
			);
			this.above = clamp(
				(E2.copy(s.hero.position).project(c).y - T.y) * 0.5,
				0,
				0.4,
			);
		}
		{
			/*
			 * he starts from rest and comes to rest, and in the world he is no faster
			 * than anybody else: what the camera does in a hurry he makes up for
			 * afterwards
			 */
			const o = this.slide;
			const to = sx * d * th;
			if (fresh) {
				o.x = to;
				o.v = 0;
			} else {
				const w = 7;
				const e = Math.exp(-w * dt);
				const x = o.x - to;
				const k = (o.v + w * x) * dt;
				o.v = (o.v - w * k) * e;
				o.x = to + (x + k) * e;
			}
			T.copy(E).addScaledVector(N, d).addScaledVector(R, o.x).setY(foot0);
			const need = fresh ? 0 : T.distanceTo(this.aim) / dt;
			this.aim.copy(T);
			if (!fresh) {
				const far = T.distanceTo(this.stay);
				const most = FAST * dt;
				if (!this.dives) {
					this.dives = far > BEHIND && need > FAST * 1.3;
				} else if (!this.rise && need < FAST * 1.3) {
					this.dives = false;
				}
				if (this.dives) {
					T.set(this.stay.x, foot0, this.stay.z);
				} else if (this.rise && far > most) {
					T.sub(this.stay)
						.multiplyScalar(most / far)
						.add(this.stay);
				}
			}
			this.stay.copy(T);
			foot0 = T.y;
		}
		T.y = foot0 - H * 1.1 * (1 - risen);
		const k2 = VAST * q.scale;
		const y2 = yaw + 0.3;
		NEAR.per = VAST / d;
		NEAR.eye = (E.y - foot0) / VAST;
		q.put(T, k2, y2);
		{
			const m = this.cast.mesh;
			if (!m.parent) {
				s.scene.add(m, this.double.mesh);
			}
			const z = k2 / q.scale;
			const on = risen;
			m.visible = on > 0.01;
			const low = clamp(1 - (T.y - foot0) / (0.3 * H));
			m.position.set(
				T.x + Math.cos(y2) * q.mid * z,
				(this.floor ?? T.y) + 0.12,
				T.z - Math.sin(y2) * q.mid * z,
			);
			m.rotation.set(0, yaw, 0);
			const w = q.wide * z * turnF + q.deep * z * (1 - turnF);
			m.scale.set(w * 1.25, 1, H * 1.5);
			this.cast.k.value = on * low * (LIGHT.has(q.noun) ? 0.55 : 1);
			this.cast.foot.value = Math.min(0.3, (q.deep * z) / (H * 1.5));
			/* on water there is no shadow, there is he */
			const wet = s.country.lit === "mirror";
			if (wet) {
				m.visible = false;
			}
			this.double.update(wet ? q : null, foot0, H, on, s.clock);
		}
		const big = k2 / q.scale;
		this.gone = { p: T.clone(), k: k2, yaw: y2, h: H };
		const mid = q.mid * big;
		this.box = {
			x: T.x + Math.cos(y2) * mid,
			y: T.y,
			z: T.z - Math.sin(y2) * mid,
			h: q.h * big,
			wide: q.wide * big,
			deep: q.deep * big,
			y0: foot0,
			up: risen,
		};
	}
	private went: { p: THREE.Vector3; k: number; yaw: number; h: number } | null =
		null;
	private gone: { p: THREE.Vector3; k: number; yaw: number; h: number } | null =
		null;
}
