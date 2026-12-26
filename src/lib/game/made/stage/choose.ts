// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Before the road: the same evening, the same country, a little way off to the
 * side of where the road begins. Whoever can be had stands on his name, and the
 * names are the road's own blocks. High up behind them goes an old length of
 * road on its piers, and on it stand the others, as shapes against the low
 * light. Now and then the light finds one of them, and the page says how he is
 * won. What has been typed is not known here but in `names.ts`: this shows it.
 * When a name is whole he comes down to the road and the camera with him, and
 * the ride has begun. There is no other scene, no other light and no shader of
 * its own.
 */
import * as THREE from "three";
import {
	AT,
	along,
	EYE,
	LEAN,
	lens,
	type Names,
	PIER,
} from "../../choosing/names";
import type { Rider } from "../../scene/cast";
import { type RiderKind, riderBy } from "../../scene/riders";
import { farOf } from "../../scene/shapes/making";
import { want } from "../../scene/shapes/workshop";
import { AIR, AIR_DATA } from "../road/light";
import type { Block } from "./blocks";
import type { Stage } from "./stage";

interface Skin {
	uCoat: { value: THREE.Vector4 };
	uShow: { value: number };
	uOwn: { value: THREE.Vector4 };
	uHeld: { value: THREE.Vector4 };
	uHeldC: { value: THREE.Color };
}
interface Figure {
	k: RiderKind;
	who: Rider;
	hold: THREE.Group;
	open: boolean;
	late: number;
	/** Seconds he has been here. */
	t: number;
	/** How much of the light is on him. */
	lit: number;
	at: THREE.Vector3;
	yaw: number;
}
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => {
	const t = clamp((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};
/** Which way each of them looks. */
const TURN = [-0.4, 0.5, -0.9, 0.2, 2.4, -0.3, 2.8, 0.6, 2.2];
/** Seconds the light stays with one of them. */
const EACH = 4.6;
export class Choose {
	private figures: Figure[] = [];
	/** The blocks of each name that can be typed, for whoever looks at them. */
	readonly ids: number[][] = [];
	private deck: number[] = [];
	private group = new THREE.Group();
	clock = 0;
	private shown = "";
	private said = -1;
	/** Seconds since he set off, or -1. */
	off = -1;
	private from = {
		p: new THREE.Vector3(),
		q: new THREE.Quaternion(),
		fov: 40,
		lead: new THREE.Vector3(),
		yaw: 0,
	};
	private hue = new THREE.Color(0.86, 0.62, 0.4);
	private power = 0.55;
	private mid = new THREE.Vector3(-16.4, 8.2, -15);
	private size = 7;
	/**
	 * `send`: gets a new body to the card before it is seen, without holding up a
	 * picture. Without it everybody is made now, and nobody is waited for.
	 */
	constructor(
		private s: Stage,
		readonly names: Names,
		private say: (a: string, b: string) => void,
		private calm = false,
		private send: ((o: THREE.Object3D) => Promise<unknown>) | null = null,
	) {
		s.scene.add(this.group);
		names.open.forEach((n, i) => {
			const sp = names.spot(n.id);
			const xs = along(n.id, sp);
			this.ids.push(
				[...n.id].map((ch, k) =>
					s.road.add({
						ch,
						x: xs[k],
						y: sp[1],
						z: sp[2],
						yaw: 0,
						pitch: 0,
						tilt: LEAN,
						post:
							sp[1] > 5 ? 1.2 : sp[1] - s.country.ground(xs[k], sp[2]) + 0.6,
						...this.told(i, k),
						scale: sp[3],
					}),
				),
			);
		});
		for (let x = PIER.x0, i = 0; x < PIER.x1; x += PIER.step, i++) {
			this.deck.push(
				s.road.add({
					ch: " ",
					x,
					y: PIER.y + 0.5,
					z: PIER.z + 0.6,
					yaw: 0,
					pitch: 0,
					tilt: LEAN,
					post: i % 9 === 4 ? 16 : i % 9 === 3 || i % 9 === 5 ? 2.6 : 1.5,
					tone: "road",
					state: "ahead",
					/*
					 * with a size of its own it is not one of the words to come, which
					 * are drawn as if they were nearer: it stood before the names on it
					 */
					scale: 1,
				}),
			);
		}
		s.road.settle();
		for (const id of [...this.ids.flat(), ...this.deck]) {
			s.road.set(id, {});
		}
		/* or only what is touched next would go to the card */
		const all = [
			...names.open.map((n, i) => () => this.stand(n.id, true, i)),
			...names.shut.map((n, i) => () => this.stand(n.id, false, i)),
		];
		const who = [...names.open, ...names.shut];
		if (!send) {
			for (const f of all) {
				void f();
			}
		} else {
			names.open.forEach(
				(n, i) =>
					void want(`me ${n.id}`).then(
						() => all[i](),
						() => {},
					),
			);
			void (async () => {
				await Promise.allSettled(names.open.map((n) => want(`me ${n.id}`)));
				for (let i = names.open.length; i < who.length; i++) {
					try {
						await want(`me ${who[i].id}`);
						if (this.off >= 0) {
							return;
						}
						await all[i]();
					} catch {}
				}
			})();
		}
		this.show();
		names.hear.add(this.show);
		this.see();
	}
	/** Somebody has come. */
	private async stand(id: string, open: boolean, i: number) {
		if (this.off >= 0) {
			return;
		}
		const k = riderBy(id);
		const who = k.make();
		const hold = new THREE.Group();
		const at = new THREE.Vector3();
		const sp = this.names.spot(id);
		const low = sp[1] < 5;
		if (low) {
			at.set(sp[0], sp[1], sp[2] - 0.42 * sp[3]);
		} else {
			at.set(sp[0], PIER.y, PIER.z + 0.18);
		}
		const yaw = low
			? sp[0] > -13
				? Math.PI + 0.55
				: i === 0
					? -0.42
					: -0.62
			: TURN[
					Math.max(0, this.names.all.findIndex((n) => n.id === id) - 3) %
						TURN.length
				];
		hold.position.copy(at);
		hold.rotation.y = yaw;
		hold.add(who.root);
		who.speed = 0;
		who.mode = "run";
		if (!open) {
			who.root.traverse((o) => {
				o.castShadow = false;
			});
			(who as unknown as { p: { mesh: THREE.SkinnedMesh } }).p.mesh.geometry =
				farOf(id, who);
		}
		if (this.send) {
			await this.send(hold);
			if (this.off >= 0) {
				who.dispose();
				return;
			}
		}
		this.group.add(hold);
		const f: Figure = { k, who, hold, open, late: 0, t: 0, lit: 0, at, yaw };
		this.figures.push(f);
		const sk = this.skin(f);
		if (sk) {
			sk.uShow.value = open ? 0.35 : 0;
		}
		for (let j = 0; j < 30; j++) {
			this.move(f, 1 / 30);
		}
	}
	private skin(f: Figure) {
		return (f.who as unknown as { skin?: Skin }).skin;
	}
	private move(f: Figure, dt: number) {
		f.who.update(dt);
		const s = this.skin(f);
		if (!s) {
			return;
		}
		if (!f.open) {
			s.uOwn.value.x = 0.9 * f.lit;
			s.uOwn.value.w = 0;
			s.uHeldC.value.setRGB(0, 0, 0);
			s.uCoat.value.set(0.004, 0.005, 0.008, 1 - 0.75 * f.lit);
		}
	}
	/**
	 * How letter `k` of name `i` looks just now. The names nobody is typing go
	 * down and out: another tone of the same colours, or they would flare up
	 * first, as letters do that were just typed.
	 */
	private told(i: number, k: number): Pick<Block, "state" | "tone" | "either"> {
		const n = this.names;
		const c = n.cur;
		/*
		 * the same marks as on the road: any of several is white, the one to be
		 * typed is orange, what is typed is grey; and a whole name is lit
		 */
		return i === c
			? {
					state:
						n.typed >= n.open[i]?.id.length
							? "next"
							: k < n.typed
								? "done"
								: k === n.typed
									? "next"
									: "ahead",
					tone: "road",
					either: false,
				}
			: c >= 0
				? { state: "done", tone: "noun", either: false }
				: { state: k ? "ahead" : "next", tone: "road", either: !k };
	}
	private readonly show = () => {
		const { names: n } = this;
		const c = n.cur;
		const key = `${c} ${n.typed}`;
		if (key === this.shown) {
			return;
		}
		this.shown = key;
		this.ids.forEach((l, i) =>
			l.forEach((id, k) => this.s.road.set(id, this.told(i, k))),
		);
		if (c >= 0) {
			this.said = -1;
			const o = n.open[c];
			this.say(`\u201c${o.line}\u201d`, o.how);
			const f = this.figures.find((x) => x.k.id === o.id);
			f?.who.tap?.(true, o.id[n.typed - 1] ?? " ", n.typed);
		}
	};
	/** Where it is seen from. */
	private see() {
		const c = this.s.camera;
		const t = this.calm ? 0 : Math.max(0, this.clock - 0.8);
		const go = smooth(0, 6, t);
		c.position.set(
			EYE[0] + 0.55 * Math.sin(t * 0.16) * go,
			EYE[1] + 0.12 * Math.sin(t * 0.21) * go,
			EYE[2] - 0.35 * Math.sin(t * 0.11) * go,
		);
		c.up.set(0, 1, 0);
		c.fov = lens(c.aspect);
		c.lookAt(...AT);
		c.updateProjectionMatrix();
		c.updateMatrixWorld();
	}
	/** Can he go now? */
	get ready() {
		return (
			this.names.done > 0 &&
			this.figures.some((f) => f.k.id === this.names.who?.id)
		);
	}
	/** Every frame until he goes. */
	update(dt: number) {
		const { s, names: n } = this;
		this.clock += dt;
		s.idle(dt, -16, 1.5, -2);
		const c = n.who;
		const near = 1 - Math.exp(-dt * 7);
		{
			/* the light finds one of those who are not here yet */
			const l = this.figures.filter((f) => !f.open);
			const i =
				l.length && !c && this.clock > 3
					? Math.floor((this.clock - 3) / EACH) % (l.length + 1)
					: -1;
			const f =
				i > 0
					? l[
							((i - 1) * 3) % l.length === 0 && i > 1
								? (i - 1) % l.length
								: ((i - 1) * 3) % l.length
						]
					: null;
			if (!c && this.said !== i) {
				this.said = i;
				this.say(
					"Type a name.",
					f?.k.won ??
						(s.o.calm || this.clock < 3
							? ""
							: "Or press Enter, and be " + n.usual.name + "."),
				);
			}
			const on = f
				? smooth(0, 0.7, (this.clock - 3) % EACH) *
					(1 - smooth(EACH - 0.7, EACH, (this.clock - 3) % EACH))
				: 0;
			for (const x of l) {
				x.lit += ((x === f ? on : 0) - x.lit) * near;
			}
		}
		this.figures.forEach((f, i) => {
			f.t += dt;
			f.late += dt;
			const every = f.open ? 1 : f.lit > 0.03 ? 2 : 5;
			if ((Math.round(this.clock * 60) + i) % every === 0) {
				this.move(f, Math.min(0.066, f.late));
				f.late = 0;
			}
			if (f.open) {
				const on = f.k.id === c?.id;
				f.lit += ((on ? 1 : c ? 0.12 : 0.55) - f.lit) * near;
				const sk = this.skin(f);
				if (sk) {
					sk.uShow.value = 0.35 * (0.25 + f.lit);
				}
				f.hold.position.y = f.at.y + (on ? 0.1 : 0) * 0;
			}
		});
		this.see();
		this.air(dt);
	}
	/**
	 * One bank of light, low behind the high road; and when a name is being typed
	 * it burns with his colour, more with every letter.
	 */
	private air(dt: number, much = 1) {
		const old = much < 1 ? AIR_DATA.slice(0, 44) : null;
		const c = this.names.who;
		const k = 1 - Math.exp(-dt * (c ? 5 : 1.6));
		const part = c ? this.names.typed / c.id.length : 0;
		if (c) {
			H.setHex(c.hue, THREE.LinearSRGBColorSpace).lerp(W, 0.22);
			this.hue.lerp(H, k);
		} else {
			this.hue.lerp(H.setRGB(0.9, 0.66, 0.42), k);
		}
		this.power += ((c ? 0.62 + 0.38 * part : 0.62) - this.power) * k;
		this.size += ((c ? 7.5 + 4 * part : 7) - this.size) * k;
		const at = c && this.names.spot(c.id);
		const x = at ? EYE[0] + (at[0] - EYE[0]) * (at[1] < 5 ? 1.9 : 1.4) : -15.6;
		M.set(x, at ? (at[1] < 5 ? 7.0 : 10.5) : 9.0, -16);
		this.mid.lerp(M, k);
		AIR[0].set(this.mid.x, this.mid.y, this.mid.z, this.size);
		AIR[3].set(0, -1, 1.2, 5);
		AIR[6].set(this.hue.r, this.hue.g, this.hue.b, this.power);
		AIR[10].set(c ? 1.5 : 2.4, 0.5, c ? 0.6 * part : 0.15, 0);
		AIR[8].set(0, 0, 0, 0);
		{
			const f = this.figures.find(
				(x) => x.k.id === (c ?? this.names.open[0]).id,
			);
			if (f) {
				AIR[1].set(f.at.x, f.at.y + 0.9, f.at.z, 2.2);
				AIR[4].set(0, -1, 0.35, 1.3);
				AIR[7].set(this.hue.r, this.hue.g, this.hue.b, 0.5);
			}
		}
		if (old) {
			for (let i = 0; i < 44; i++) {
				AIR_DATA[i] = old[i] + (AIR_DATA[i] - old[i]) * much;
			}
		}
	}
	/**
	 * He goes. The ride has its rider, and every key from now on is the road's.
	 */
	go() {
		const { s } = this;
		const f = this.figures.find((x) => x.k.id === this.names.who?.id) as Figure;
		this.off = 0;
		const c = s.camera;
		this.from.p.copy(c.position);
		this.from.q.copy(c.quaternion);
		this.from.fov = c.fov;
		this.figures.splice(this.figures.indexOf(f), 1);
		f.who.root.removeFromParent();
		f.hold.removeFromParent();
		const sk = this.skin(f);
		if (sk) {
			sk.uShow.value = 0.35;
		}
		s.become_(f.who);
		s.rider3.visible = true;
		s.lead.set(0.001, 0.001, 0);
		s.update(1 / 60);
		this.from.lead.copy(f.at).sub(s.rider3.position);
		this.from.yaw = Math.atan2(
			Math.sin(f.yaw - s.rider3.rotation.y),
			Math.cos(f.yaw - s.rider3.rotation.y),
		);
		s.rider.hop(0.9);
		s.rider.act("cheer");
		this.names.hear.delete(this.show);
		this.after(0);
	}
	/**
	 * Every frame after that, behind the stage's own. True while there is
	 * anything left to do.
	 */
	after(dt: number): boolean {
		const { s, from } = this;
		this.off += dt;
		const t = this.off / (this.calm ? 0.7 : 1.15);
		const k = smooth(0, 1, t);
		const j = clamp(t * 1.12);
		const hop = 4 * j * (1 - j);
		s.lead.copy(from.lead).multiplyScalar(1 - smooth(0, 1, j));
		s.lead.y += 1.5 * hop;
		if (t >= 1) {
			s.lead.set(0, 0, 0);
		}
		s.leadYaw = from.yaw * (1 - smooth(0, 0.35, t));
		const c = s.camera;
		PO.copy(c.position);
		QO.copy(c.quaternion);
		c.position.lerpVectors(from.p, PO, k);
		c.quaternion.slerpQuaternions(from.q, QO, k);
		c.fov += (from.fov - c.fov) * (1 - k);
		c.updateProjectionMatrix();
		s.end.root.visible = t > 0.8;
		/* his light goes out behind him, and the evening is left */
		if (t < 0.7) {
			this.air(dt, 1 - smooth(0, 0.7, t));
		}
		for (const f of this.figures) {
			f.late += dt;
			if (f.open || (Math.round(this.off * 60) & 3) === 0) {
				this.move(f, Math.min(0.066, f.late));
				f.late = 0;
			}
		}
		if (t < 1) {
			return true;
		}
		this.dispose();
		return false;
	}
	leave() {
		this.off = 0;
		this.names.hear.delete(this.show);
		this.dispose();
	}
	private dispose() {
		for (const f of this.figures) {
			f.who.dispose();
		}
		for (const id of [...this.ids.flat(), ...this.deck]) {
			this.s.road.remove(id);
		}
		this.group.removeFromParent();
		this.figures = [];
	}
}
const H = new THREE.Color();
const W = new THREE.Color(1, 0.86, 0.66);
const M = new THREE.Vector3();
const PO = new THREE.Vector3();
const QO = new THREE.Quaternion();
