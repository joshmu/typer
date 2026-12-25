// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Where finished sounds are kept. A worker makes them, most wanted first, from
 * before there is any audio: nothing here needs a context.
 */
import { make, outline } from "./make";
import type { Sound } from "./tools";
export interface Kept {
	b: AudioBuffer;
	/** Its loudness every 40 ms. */
	e: Float32Array;
	bytes: number;
}
export class Bank {
	private readonly kept = new Map<string, Kept>();
	private queue: string[] = [];
	private asked = new Set<string>();
	private hands: { w: Worker; busy: string }[] = [];
	private box: { name: string; s: Sound }[] = [];
	stats = { made: 0, here: 0, missed: 0, bytes: 0, hereMs: 0 };
	/**
	 * `workers` 0: make everything here, when it is asked for. That is how
	 * recordings are made.
	 */
	constructor(workers: (() => Worker)[] = []) {
		try {
			this.hands = workers.map((f) => {
				const h = { w: f(), busy: "" };
				h.w.onmessage = (e: MessageEvent<{ name: string; s: Sound }>) => {
					h.busy = "";
					this.box.push(e.data);
					this.next();
				};
				h.w.onerror = () => {
					this.hands = this.hands.filter((x) => x !== h);
					if (h.busy) {
						this.queue.unshift(h.busy);
					}
					this.next();
				};
				return h;
			});
		} catch {
			this.hands = [];
		}
		this.alone = workers.length === 0;
	}
	private readonly alone: boolean;
	private next() {
		for (const h of this.hands) {
			if (!h.busy) {
				let n = this.queue.shift();
				while (n && this.kept.has(n)) {
					n = this.queue.shift();
				}
				if (!n) {
					return;
				}
				h.busy = n;
				h.w.postMessage(n);
			}
		}
	}
	/**
	 * Ask for sounds before they are needed. `soon`: before everything else that
	 * is waiting.
	 */
	want(names: string[], soon = false) {
		if (this.alone) {
			return;
		}
		const all = names.filter(
			(n) => !this.kept.has(n) && (soon || !this.asked.has(n)),
		);
		for (const n of all) {
			this.asked.add(n);
		}
		if (soon) {
			const s = new Set(all);
			this.queue = [...all, ...this.queue.filter((n) => !s.has(n))];
		} else {
			this.queue.push(...all);
		}
		this.next();
	}
	private keep(name: string, s: Sound): Kept {
		const b = new AudioBuffer({
			length: s.ch[0].length,
			numberOfChannels: s.ch.length,
			sampleRate: s.rate,
		});
		s.ch.forEach((c, i) => {
			b.copyToChannel(c, i);
		});
		const k = { b, e: outline(s), bytes: s.ch.length * s.ch[0].length * 4 };
		this.kept.set(name, k);
		this.stats.made++;
		this.stats.bytes += k.bytes;
		return k;
	}
	/**
	 * Once a frame: take in one that has come back from the worker. Copying is
	 * quick, but not free.
	 */
	pump() {
		const m = this.box.shift();
		if (m) {
			if (!this.kept.has(m.name)) {
				this.keep(m.name, m.s);
			}
			return true;
		}
		return false;
	}
	/**
	 * Ready now. Always true where everything is made as it is asked for, or
	 * recordings would be full of substitutes.
	 */
	has(name: string) {
		return this.alone || this.kept.has(name);
	}
	/**
	 * `must`: it is short and a key is waiting for it, so make it now if need be.
	 */
	get(name: string, must = false): Kept | null {
		const k = this.kept.get(name);
		if (k) {
			return k;
		}
		const i = this.box.findIndex((m) => m.name === name);
		if (i >= 0) {
			const m = this.box.splice(i, 1)[0];
			return this.keep(name, m.s);
		}
		if (!this.alone && !must) {
			this.stats.missed++;
			this.want([name], true);
			return null;
		}
		const t = performance.now();
		const kept = this.keep(name, make(name));
		if (!this.alone) {
			this.stats.here++;
			this.stats.hereMs = Math.max(this.stats.hereMs, performance.now() - t);
		}
		return kept;
	}
	get waiting() {
		return (
			this.queue.length +
			this.box.length +
			this.hands.filter((h) => h.busy).length
		);
	}
}
