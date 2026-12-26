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
	/** How strong it is, if that is known. */
	lv: number;
	/** When it was last asked for. */
	used: number;
	/** From a file, and from which pack. */
	pack?: string;
}
/**
 * `packs/index.json`: for each place its files, and where each sound lies in
 * them.
 */
export type PackIndex = Record<
	string,
	{
		file: string;
		rate: number;
		/** Where the tick stands, in seconds. */
		tick?: number;
		sounds: Record<string, number[]>;
	}[]
>;
export interface Packs {
	index: PackIndex;
	/** Gets one of the files. */
	load: (file: string) => Promise<ArrayBuffer>;
}
/** Bytes kept at most, about: two places with everything in them. */
const MOST = 120e6;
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
				h.w.onmessage = (
					e: MessageEvent<{ name: string; s: Sound | null }>,
				) => {
					h.busy = "";
					if (e.data.s) {
						this.box.push(e.data as { name: string; s: Sound });
					} else {
						this.never.add(e.data.name);
					}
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
	/** Names that nobody can draw. */
	readonly never = new Set<string>();
	want(names: string[], soon = false) {
		if (this.alone) {
			return;
		}
		const all = names.filter(
			(n) =>
				!this.kept.has(n) && !this.never.has(n) && (soon || !this.asked.has(n)),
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
		const was = this.kept.get(name);
		if (was) {
			this.stats.bytes -= was.bytes;
		}
		const k: Kept = {
			b,
			e: outline(s),
			bytes: s.ch.length * s.ch[0].length * 4,
			lv: s.lv ?? 0,
			used: performance.now(),
		};
		if (this.stats.bytes > (this.alone ? 4 * MOST : MOST)) {
			this.forget();
		}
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
		return this.cut();
	}
	/**
	 * Ready now. Always true where everything is made as it is asked for, or
	 * recordings would be full of substitutes.
	 */
	has(name: string) {
		return this.alone || this.kept.has(name);
	}
	/** How strong one of them is. */
	strength(name: string) {
		return this.kept.get(name)?.lv ?? 0;
	}
	/** Truly here, from a file or drawn. */
	here(name: string) {
		return this.kept.has(name);
	}
	/**
	 * `must`: it is short and a key is waiting for it, so make it now if need be.
	 */
	get(name: string, must = false): Kept | null {
		const k = this.kept.get(name);
		if (k) {
			k.used = performance.now();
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
		if (this.never.has(name)) {
			return null;
		}
		const t = performance.now();
		let s: Sound;
		try {
			s = make(name);
		} catch {
			this.never.add(name);
			return null;
		}
		const kept = this.keep(name, s);
		if (!this.alone) {
			this.stats.here++;
			this.stats.hereMs = Math.max(this.stats.hereMs, performance.now() - t);
		}
		return kept;
	}
	/**
	 * Too much: what nobody has asked for in the longest time goes, but nothing
	 * that was wanted in the last minute. It can be made again.
	 */
	private forget() {
		const now = performance.now();
		if (this.alone) {
			for (const [n, k] of this.kept) {
				if (!k.pack) {
					this.kept.delete(n);
					this.stats.bytes -= k.bytes;
				}
			}
			return;
		}
		for (const [n, k] of [...this.kept].sort((a, b) => a[1].used - b[1].used)) {
			if (this.stats.bytes < MOST * 0.8 || now - k.used < 60000) {
				return;
			}
			this.kept.delete(n);
			this.asked.delete(n);
			this.stats.bytes -= k.bytes;
			if (k.pack) {
				this.got.delete(k.pack);
				const m = /^f\|(.+)\|(\d+)\|all$/.exec(n);
				if (m) {
					this.real.get(m[1])?.delete(Number(m[2]));
				}
			}
		}
	}
	/** Ready now; if it isn't, it is asked for. */
	ready(name: string) {
		if (this.has(name)) {
			return true;
		}
		this.want([name], true);
		return false;
	}
	// ---- files: made elsewhere, one mp3 for a place. Until one is here, and if
	// it never comes, what is drawn is played
	private packs: Packs | null = null;
	private got = new Map<string, "coming" | "here">();
	private cuts: {
		name: string;
		b: AudioBuffer;
		from: number;
		many: number;
		side: number;
		lv: number;
		pack: string;
	}[] = [];
	private real = new Map<string, Set<number>>();
	packed = { files: 0, sounds: 0, ms: 0, failed: 0 };
	files(p: Packs) {
		this.packs = p;
		this.lies.clear();
		for (const [k, l] of Object.entries(p.index)) {
			for (const f of l) {
				for (const n of Object.keys(f.sounds)) {
					const m = /^f\|(.+)\|\d+\|all$/.exec(n);
					if (m) {
						this.lies.set(m[1], k);
					}
				}
			}
		}
	}
	/** In which file a name lies. */
	private lies = new Map<string, string>();
	/**
	 * It was wanted, and there is a better one in a file that isn't here, or no
	 * longer: fetch it for the next time.
	 */
	missed(name: string) {
		const k = this.lies.get(name);
		if (
			k &&
			this.packs &&
			!this.packs.index[k].every((f) => this.got.has(f.file))
		) {
			void this.pack(k);
		}
	}
	/**
	 * Get a place's file, long before anybody is there. Fetching and decoding
	 * happen beside the game; what is decoded is cut up one sound a frame.
	 */
	async pack(place: string): Promise<void> {
		if (performance.now() < (this.bad.get(place) ?? 0)) {
			return;
		}
		const list = this.packs?.index[place];
		if (!list || !this.packs) {
			return;
		}
		for (const f of list) {
			if (this.got.has(f.file)) {
				continue;
			}
			this.got.set(f.file, "coming");
			try {
				const raw = await this.packs.load(f.file);
				const b = await new OfflineAudioContext(2, 1, f.rate).decodeAudioData(
					raw,
				);
				/* the tick: everything is counted from it */
				const x = b.getChannelData(0);
				let at = 0;
				let top = 0;
				for (
					let i = 0;
					i < Math.min(x.length, f.rate * ((f.tick ?? 0.05) + 0.12));
					i++
				) {
					if (Math.abs(x[i]) > top) {
						top = Math.abs(x[i]);
						at = i;
					}
				}
				const off = at - Math.floor((f.tick ?? 0.05) * f.rate);
				if (top < 0.15) {
					throw new Error("no tick");
				}
				for (const [name, [from, many, side, lv]] of Object.entries(f.sounds)) {
					this.cuts.push({
						name,
						b,
						from: from + off,
						many,
						side,
						lv: lv ?? 0,
						pack: f.file,
					});
				}
				this.got.set(f.file, "here");
				this.packed.files++;
				if (this.alone) {
					while (this.cuts.length) {
						this.cut();
					}
				}
			} catch {
				this.packed.failed++;
				/* not again at every key */
				this.bad.set(place, performance.now() + 20000);
				this.got.delete(f.file);
				return;
			}
		}
	}
	private bad = new Map<string, number>();
	private resting = false;
	/**
	 * What no place owns (blows of words, creatures): one after the other, once
	 * the road that is being ridden has everything.
	 */
	async rest(places: string[]) {
		if (this.resting || !this.packs) {
			return;
		}
		this.resting = true;
		for (const k of Object.keys(this.packs.index)) {
			if (!/^(hand |hero |beast |all$)/.test(k) && !places.includes(k)) {
				await this.pack(k);
			}
		}
		this.resting = false;
	}
	private cut() {
		const c = this.cuts.shift();
		if (!c) {
			return false;
		}
		const t = performance.now();
		const ch = (c.side === 2 ? [0, 1] : [c.side]).map((k) => {
			const y = new Float32Array(c.many);
			y.set(
				c.b
					.getChannelData(k)
					.subarray(Math.max(0, c.from), Math.min(c.b.length, c.from + c.many)),
				Math.max(0, -c.from),
			);
			/*
			 * an mp3's own noise differs at the two ends of a loop, and it would tick
			 * at each turn: the last 20 ms go over into the 20 before the beginning
			 */
			const m = Math.floor(0.02 * c.b.sampleRate);
			if (/ (bed|move|loop)\|/.test(c.name) && c.from >= m) {
				const src = c.b.getChannelData(k);
				for (let i = 0; i < m; i++) {
					const u = i / m;
					y[c.many - m + i] =
						y[c.many - m + i] * (1 - u) + src[c.from - m + i] * u;
				}
			}
			return y;
		});
		const k = this.keep(c.name, { ch, rate: c.b.sampleRate, lv: c.lv });
		k.pack = c.pack;
		const m = /^f\|(.+)\|(\d+)\|all$/.exec(c.name);
		if (m) {
			let s = this.real.get(m[1]);
			if (!s) {
				s = new Set();
				this.real.set(m[1], s);
			}
			s.add(Number(m[2]));
		}
		this.packed.sounds++;
		this.packed.ms = Math.max(this.packed.ms, performance.now() - t);
		return true;
	}
	/** Which ones of a name have come from a file. */
	reals(name: string): number[] | null {
		const s = this.real.get(name);
		return s?.size ? [...s] : null;
	}
	get waiting() {
		return (
			this.queue.length +
			this.box.length +
			this.hands.filter((h) => h.busy).length
		);
	}
}
