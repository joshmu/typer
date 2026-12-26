// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Words that leave the road. What rubs off on somebody is a word, so it is
 * shown as one: it comes off the thing it was true of, goes over in an arc, and
 * is worn. They are made of the road's own letters, so they cost no more to
 * draw.
 */
import * as THREE from "three";
import type { Letter } from "../../contract";
import { blockWidth } from "../../road/glyphs";
import type { BlockRoad } from "./blocks";

type Place = () => THREE.Vector3;
interface Word {
	ids: number[];
	at: number[];
	wide: number;
	from: Place;
	to: Place;
	t: number;
	wait: number;
	air: number;
	/** Seconds it is worn, over whoever has it, before it sinks in. */
	worn: number;
	size: number;
	high: number;
	start: THREE.Vector3;
	landed: (() => void) | null;
	tone: Letter["tone"];
	flip: boolean;
	text: string;
}
const out = new THREE.Vector3();
const a = new THREE.Vector3();
const smooth = (k: number) => {
	k = Math.max(0, Math.min(1, k));
	return k * k * (3 - 2 * k);
};

/** Whether words are thrown. */
const SHOWN = false as boolean;
export class Fly {
	private words: Word[] = [];
	constructor(private road: BlockRoad) {}
	/** `air` seconds on the way, `worn` seconds held up over it on arrival. */
	throw(
		text: string,
		from: Place,
		to: Place,
		o: {
			wait?: number;
			air?: number;
			worn?: number;
			size?: number;
			high?: number;
			tone?: Letter["tone"];
			/** Written the wrong way round. */
			flip?: boolean;
			landed?: () => void;
		} = {},
	) {
		/*
		 * Not any more. They flew to where whoever it is would stand by the road,
		 * and he has not been drawn there since the picture is of him (`frame.ts`):
		 * what was left was a word standing in the air before him, back to front in
		 * the mirror, three on top of each other when it was true of three. What is
		 * said of him is seen on him and in the light behind him.
		 */
		if (!SHOWN) {
			o.landed?.();
			return;
		}
		if (this.words.length > 5) {
			return;
		}
		let x = 0;
		const at: number[] = [];
		for (const ch of text) {
			const w = blockWidth(ch);
			at.push(x + w / 2);
			x += w;
		}
		this.words.push({
			ids: [],
			at,
			wide: x,
			from,
			to,
			t: 0,
			wait: o.wait ?? 0,
			air: o.air ?? 0.55,
			worn: o.worn ?? 0,
			size: o.size ?? 1,
			high: o.high ?? 2.2,
			start: new THREE.Vector3(),
			landed: o.landed ?? null,
			tone: o.tone ?? "choice",
			flip: !!o.flip,
			text,
		});
	}
	/**
	 * `yaw` is the way that runs across the screen, so that words in the air face
	 * the reader.
	 */
	update(dt: number, yaw: number) {
		for (const w of [...this.words]) {
			w.t += dt;
			let t = w.t - w.wait;
			if (t < 0) {
				continue;
			}
			if (!w.ids.length) {
				w.start.copy(w.from());
				w.ids = [...w.text].map((ch) =>
					this.road.add({
						ch,
						x: w.start.x,
						y: w.start.y,
						z: w.start.z,
						yaw,
						pitch: 0,
						tilt: 1.3,
						post: 0.5,
						tone: w.tone,
						state: "ahead",
						scale: 0.01,
					}),
				);
			}
			const k = smooth(t / w.air);
			const end = w.to();
			out.lerpVectors(w.start, end, k);
			out.y += Math.sin(Math.PI * k) * w.high;
			let size = w.size * smooth(t / 0.16);
			if (t > w.air && w.landed) {
				w.landed();
				w.landed = null;
			}
			t -= w.air;
			if (t > 0) {
				out.copy(end);
				out.y += w.worn ? 0.12 * Math.sin(t * 4) : 0;
				size *= 1 - smooth((t - w.worn) / 0.22);
				out.y -= smooth((t - w.worn) / 0.22) * 1.2;
			}
			if (t > w.worn + 0.24) {
				for (const id of w.ids) {
					this.road.remove(id);
				}
				this.words.splice(this.words.indexOf(w), 1);
				continue;
			}
			w.ids.forEach((id, i) => {
				const x = (w.at[i] - w.wide / 2) * size * (w.flip ? -1 : 1);
				a.set(out.x + Math.cos(yaw) * x, out.y, out.z - Math.sin(yaw) * x);
				this.road.set(id, {
					x: a.x,
					y: a.y,
					z: a.z,
					yaw,
					scale: Math.max(0.01, size),
				});
			});
		}
	}
	clear() {
		this.words.length = 0;
	}
}
