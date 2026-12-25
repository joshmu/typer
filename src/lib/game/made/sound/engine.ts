// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Plays made sounds through six faders and a room. Knows nothing about the
 * game. Never more than `MOST` voices.
 */
import { Bank } from "./bank";
import { clamp } from "./outside";

/**
 * keys: under the hands. drums: what the keys set off. music: bass, chords, the
 * air. body: whatever has weight. words: what comes true. end: what is behind.
 */
export type Bus = "keys" | "drums" | "music" | "body" | "words" | "end";
export const BUSES: Bus[] = ["keys", "drums", "music", "body", "words", "end"];
export interface Played {
	t: number;
	what: string;
	bus: Bus;
	gain: number;
	rate: number;
	/** When it is over. */
	to: number;
	/** Its midi note, or 0. */
	midi: number;
}
export interface Options {
	/** Where to send the sound. Default: the speakers. */
	out?: AudioNode;
	volume?: number;
	/** For measuring: only these faders are up. */
	only?: Bus[];
	/** For measuring: everything that was played is written here. */
	trace?: Played[];
	bank?: Bank;
}
export interface Play {
	gain?: number;
	pan?: number;
	/** Seconds from now. */
	in?: number;
	bus?: Bus;
	/** Fade out after this long. */
	len?: number;
	/** Speed, and so pitch. */
	rate?: number;
	/** Make it here and now if it isn't ready. */
	must?: boolean;
	midi?: number;
}
export interface Voice {
	src: AudioBufferSourceNode;
	amp: GainNode;
	from: number;
	to: number;
	bus: Bus;
	gain: number;
	rate: number;
	e: Float32Array;
	going: boolean;
	log?: Played;
}
export type Slot = "air" | "drone" | "past" | "string";
interface Loop {
	name: string;
	src: AudioBufferSourceNode;
	amp: GainNode;
	f: BiquadFilterNode;
	gain: number;
	hz: number;
	rate: number;
	off: number;
}

export const MOST = 24;
/**
 * Who gives way first, if there are too many: the quietest, but a word or the
 * end counts for more than a chord.
 */
const WORTH: Record<Bus, number> = {
	keys: 1.6,
	drums: 0.8,
	music: 0.7,
	body: 1,
	words: 4,
	end: 3,
};
/**
 * Straight up to here, then rounded off. A compressor would keep every key
 * waiting for 6 ms.
 */
const KNEE = 0.46;
const TOP = 0.67;
const SEND: Record<Bus, number> = {
	keys: 0.8,
	drums: 0.6,
	music: 0.7,
	body: 0.9,
	words: 0.8,
	end: 0.6,
};
/** Set a fader, softly. */
const aim = (p: AudioParam, v: number, at: number, tau: number) => {
	p.setTargetAtTime(v, at, Math.max(0.001, tau));
};

export class Engine {
	readonly bank: Bank;
	readonly bus = {} as Record<Bus, GainNode>;
	private readonly up = {} as Record<Bus, number>;
	private readonly master: GainNode;
	private readonly pre: GainNode;
	private readonly water: BiquadFilterNode;
	private readonly lid: BiquadFilterNode;
	private readonly glove: BiquadFilterNode;
	private gloveAt = 20000;
	private readonly dry: GainNode;
	private readonly send: GainNode;
	private readonly back: GainNode;
	private readonly rooms = new Map<string, ConvolverNode>();
	private room: ConvolverNode | null = null;
	private wetTo = 0;
	private echo: { d: DelayNode; g: GainNode } | null = null;
	private echoing = false;
	private voices: Voice[] = [];
	private loops = new Map<Slot, Loop>();
	private ending: Loop[] = [];
	private at = -1;
	private burst = 0;
	private dead = false;
	private lidAt = 18000;
	private waterAt = 20000;
	stats = { played: 0, dropped: 0, stolen: 0, most: 0, loudestStolen: 0 };
	constructor(
		readonly ctx: BaseAudioContext,
		private readonly o: Options = {},
	) {
		this.bank = o.bank ?? new Bank();
		const g = (v: number) => {
			const n = ctx.createGain();
			n.gain.value = v;
			return n;
		};
		const live = o.only ?? BUSES;
		this.master = g(o.volume ?? 1);
		this.pre = g(1);
		const shape = ctx.createWaveShaper();
		const curve = new Float32Array(8193);
		for (let i = 0; i < curve.length; i++) {
			const x = (i / 4096 - 1) * 4;
			const a = Math.abs(x);
			curve[i] =
				Math.sign(x) *
				(a < KNEE
					? a
					: KNEE + (TOP - KNEE) * Math.tanh((a - KNEE) / (TOP - KNEE)));
		}
		shape.curve = curve;
		const quarter = g(0.25);
		/*
		 * the whole of it is drawn dark; this opens it, and keeps the floor from
		 * filling the room
		 */
		const top = ctx.createBiquadFilter();
		top.type = "highshelf";
		top.frequency.value = 1700;
		top.gain.value = 5;
		const floor = ctx.createBiquadFilter();
		floor.type = "lowshelf";
		floor.frequency.value = 105;
		floor.gain.value = -2.5;
		this.pre.connect(top);
		top.connect(floor);
		floor.connect(quarter);
		quarter.connect(shape);
		/* corners that the rounding leaves would overshoot between two samples */
		const file = ctx.createBiquadFilter();
		file.type = "lowpass";
		file.frequency.value = 11500;
		file.Q.value = -3;
		shape.connect(file);
		file.connect(this.master);
		this.master.connect(o.out ?? ctx.destination);
		const low = (f: number) => {
			const n = ctx.createBiquadFilter();
			n.type = "lowpass";
			n.frequency.value = f;
			n.Q.value = 0.4;
			return n;
		};
		this.water = low(20000);
		this.water.connect(this.pre);
		this.lid = low(18000);
		this.lid.connect(this.water);
		this.glove = low(20000);
		this.glove.connect(this.water);
		this.dry = g(0);
		this.dry.connect(this.pre);
		this.send = g(1);
		this.back = g(0);
		this.back.connect(this.water);
		for (const b of BUSES) {
			this.up[b] = live.includes(b) ? 1 : 0;
			const n = g(this.up[b]);
			n.connect(
				b === "drums" || b === "music"
					? this.lid
					: b === "keys"
						? this.glove
						: this.water,
			);
			if (b === "keys") {
				n.connect(this.dry);
			}
			const s = g(SEND[b]);
			n.connect(s);
			s.connect(this.send);
			this.bus[b] = n;
		}
	}
	get now() {
		return this.ctx.currentTime;
	}
	/**
	 * A real context that isn't running would save everything up and play it at
	 * once.
	 */
	get awake() {
		return (
			!this.dead &&
			(this.ctx instanceof OfflineAudioContext || this.ctx.state === "running")
		);
	}
	volume(v: number) {
		aim(this.master.gain, clamp(v, 0, 1), this.now, 0.02);
	}

	// ---- the room
	/** Get a place's room ready: a few milliseconds, once. */
	build(id: string) {
		if (this.rooms.has(id)) {
			return true;
		}
		const k = this.bank.get(`room ${id}`);
		if (!k) {
			return false;
		}
		const v = this.ctx.createConvolver();
		v.normalize = false;
		v.buffer = k.b;
		this.rooms.set(id, v);
		return true;
	}
	/** False while the room asked for has not been made: ask again. */
	roomed = true;
	enter(id: string, wet: number, echo: number) {
		const t = this.now;
		this.roomed = this.build(id);
		if (this.roomed) {
			const v = this.rooms.get(id) as ConvolverNode;
			const old = this.room;
			if (old !== v) {
				this.send.connect(v);
				v.connect(this.back);
				this.room = v;
				if (old) {
					this.send.disconnect(old);
					const gone = old;
					if (this.ctx instanceof OfflineAudioContext) {
						gone.disconnect();
					} else {
						setTimeout(() => {
							if (this.room !== gone) {
								gone.disconnect();
							}
						}, 2500);
					}
				}
			}
		}
		this.wetTo = wet;
		this.back.gain.cancelScheduledValues(t);
		aim(this.back.gain, wet, t, 0.1);
		if (echo > 0 && !this.echo) {
			const d = this.ctx.createDelay(1.2);
			d.delayTime.value = 0.72;
			const f = this.ctx.createBiquadFilter();
			f.type = "lowpass";
			f.frequency.value = 1500;
			f.Q.value = 0.3;
			const fb = this.ctx.createGain();
			fb.gain.value = 0.5;
			const g = this.ctx.createGain();
			g.gain.value = 0;
			const p = this.ctx.createStereoPanner();
			p.pan.value = -0.5;
			g.connect(d);
			d.connect(f);
			f.connect(fb);
			fb.connect(d);
			f.connect(p);
			p.connect(this.water);
			this.echo = { d, g };
		}
		if (this.echo) {
			aim(this.echo.g.gain, echo, t, 0.05);
			if (echo > 0 !== this.echoing) {
				this.echoing = echo > 0;
				for (const b of ["keys", "body"] as const) {
					if (this.echoing) {
						this.bus[b].connect(this.echo.g);
					} else {
						this.bus[b].disconnect(this.echo.g);
					}
				}
			}
		}
	}
	/**
	 * Shut the room for a moment: every tail is cut, and comes back only for what
	 * follows.
	 */
	gate(at: number, s: number) {
		const g = this.back.gain;
		g.setTargetAtTime(0, at, 0.012);
		g.setTargetAtTime(this.wetTo, at + s, 0.06);
	}
	/** The top of the drums and the music, in Hz. */
	cover(f: number) {
		if (Math.abs(f - this.lidAt) / this.lidAt < 0.02) {
			return;
		}
		this.lidAt = f;
		aim(this.lid.frequency, f, this.now, 0.12);
	}
	/** The top of the keys, which goes last. */
	gloves(f: number) {
		if (Math.abs(f - this.gloveAt) / this.gloveAt < 0.02) {
			return;
		}
		this.gloveAt = f;
		aim(this.glove.frequency, f, this.now, 0.12);
	}
	/** The top of everything. The keys keep a little of theirs. */
	sink(f: number) {
		if (Math.abs(f - this.waterAt) / this.waterAt < 0.02) {
			return;
		}
		this.waterAt = f;
		aim(this.water.frequency, f, this.now, 0.07);
		aim(this.dry.gain, f < 4000 ? 0.32 : 0, this.now, 0.07);
	}

	// ---- one sound
	play(name: string, o: Play = {}): Voice | null {
		if (!this.awake) {
			return null;
		}
		const k = this.bank.get(name, o.must);
		if (!k) {
			this.stats.dropped++;
			return null;
		}
		const now = this.now;
		const from = now + Math.max(0, o.in ?? 0);
		const bus = o.bus ?? "music";
		const gain = o.gain ?? 0.5;
		const rate = clamp(o.rate ?? 1, 0.25, 4);
		if (gain < 0.004) {
			return null;
		}
		if (now !== this.at) {
			this.at = now;
			this.burst = 0;
		}
		if (++this.burst > 40) {
			this.stats.dropped++;
			return null;
		} // the clock stands still, or has just jumped
		this.room_(now);
		const ctx = this.ctx;
		const src = ctx.createBufferSource();
		src.buffer = k.b;
		if (rate !== 1) {
			src.playbackRate.value = rate;
		}
		const amp = ctx.createGain();
		amp.gain.value = gain;
		src.connect(amp);
		let last: AudioNode = amp;
		const pan = clamp(o.pan ?? 0, -1, 1);
		if (Math.abs(pan) > 0.02) {
			const p = ctx.createStereoPanner();
			p.pan.value = pan;
			amp.connect(p);
			last = p;
		}
		last.connect(this.bus[bus]);
		src.start(from);
		const to = from + k.b.duration / rate;
		const v: Voice = {
			src,
			amp,
			from,
			to,
			bus,
			gain,
			rate,
			e: k.e,
			going: false,
		};
		src.onended = () => {
			last.disconnect();
		};
		if (this.o.trace) {
			v.log = { t: from, what: name, bus, gain, rate, to, midi: o.midi ?? 0 };
			this.o.trace.push(v.log);
		}
		if (o.len !== undefined && o.len < k.b.duration / rate) {
			this.fade(v, 0.07, from + o.len, true);
		}
		this.voices.push(v);
		this.stats.played++;
		this.stats.most = Math.max(this.stats.most, this.count(now));
		return v;
	}
	private count(_: number) {
		return this.voices.length + this.loops.size + this.ending.length;
	}
	private worth(v: Voice, now: number) {
		if (v.from > now) {
			return v.gain * WORTH[v.bus];
		}
		const i = Math.floor(((now - v.from) * v.rate) / 0.04);
		return (
			(v.e[i] ?? 0) *
			v.gain *
			WORTH[v.bus] *
			(now - v.from < 0.06 ? 6 : 1) *
			(v.going ? 0.3 : 1)
		);
	}
	/**
	 * The one nobody would miss: of those that sound now, or else of those still
	 * to come.
	 */
	private quietest(now: number, going: boolean): Voice | null {
		let best: Voice | null = null;
		let low = 1e9;
		for (const later of [false, true]) {
			for (const v of this.voices) {
				if (v.from > now !== later || (v.going && !going)) {
					continue;
				}
				const w = this.worth(v, now);
				if (w < low) {
					low = w;
					best = v;
				}
			}
			if (best) {
				return best;
			}
		}
		return best;
	}
	/**
	 * Make room for one more. Four places are kept for those that are on their
	 * way out.
	 */
	private room_(now: number) {
		this.voices = this.voices.filter((v) => v.to > now);
		this.ending = this.ending.filter((l) => l.off > now);
		let live = this.loops.size;
		for (const v of this.voices) {
			if (!v.going) {
				live++;
			}
		}
		const lost = (v: Voice) => {
			this.stats.stolen++;
			if (v.log) {
				(v.log as Played & { cut?: number }).cut =
					v.from <= now
						? (v.e[Math.floor(((now - v.from) * v.rate) / 0.04)] ?? 0) * v.gain
						: -1;
			}
			if (v.from <= now && !v.going) {
				this.stats.loudestStolen = Math.max(
					this.stats.loudestStolen,
					(v.e[Math.floor(((now - v.from) * v.rate) / 0.04)] ?? 0) * v.gain,
				);
			}
		};
		if (live >= MOST - 4) {
			const v = this.quietest(now, false);
			if (v) {
				lost(v);
				if (v.from > now) {
					this.cut(v, now);
				} else {
					this.fade(v, 0.02);
				}
			}
		}
		while (this.count(now) >= MOST) {
			const v = this.quietest(now, true);
			if (!v) {
				return;
			}
			if (!v.going) {
				lost(v);
			}
			this.cut(v, now);
			this.voices = this.voices.filter((x) => x !== v);
		}
	}
	private cut(v: Voice, now: number) {
		try {
			v.src.stop(now);
		} catch {
			/* it was over */
		}
		if (v.log) {
			v.log.to = now;
		}
		v.to = now;
	}
	/** Let a sound go. */
	fade(v: Voice | null, over = 0.1, at = this.now, later = false) {
		if (!v || v.to <= this.now) {
			return;
		}
		const t = Math.max(at, this.now);
		if (!later) {
			v.going = true;
		}
		v.amp.gain.setTargetAtTime(0, t, over / 3);
		const to = t + over * 1.6;
		if (to < v.to) {
			v.to = to;
			v.src.stop(to);
			if (v.log) {
				v.log.to = to;
			}
		}
	}
	/** Take back something that hasn't begun. */
	unsay(v: Voice | null) {
		if (v && v.from > this.now) {
			this.cut(v, this.now);
			this.voices = this.voices.filter((x) => x !== v);
			if (v.log) {
				v.log.gain = 0;
			}
		}
	}
	hush(bus: Bus, over: number) {
		for (const v of this.voices) {
			if (v.bus === bus) {
				this.fade(v, over);
			}
		}
	}

	// ---- faders
	/** Step a fader back and let it come up again. */
	duck(bus: Bus, to: number, hold: number, back: number, at = this.now) {
		const g = this.bus[bus].gain;
		const l = this.up[bus];
		if (!l) {
			return;
		}
		const t = Math.max(at, this.now);
		g.cancelScheduledValues(t);
		g.setTargetAtTime(l * to, t, 0.012);
		g.setTargetAtTime(l, t + hold, Math.max(0.004, back / 3));
	}
	/** Leave a fader where it is put. */
	set(bus: Bus, to: number, over: number) {
		const g = this.bus[bus].gain;
		const l = this.up[bus];
		g.cancelScheduledValues(this.now);
		g.setTargetAtTime(l * to, this.now, over / 3);
	}

	// ---- what goes on by itself
	loop(
		slot: Slot,
		name: string | null,
		o: {
			bus?: Bus;
			gain: number;
			f?: number;
			q?: number;
			rate?: number;
			tau?: number;
			type?: BiquadFilterType;
		} = { gain: 0 },
	) {
		if (!this.awake) {
			return;
		}
		const t = this.now;
		const tau = o.tau ?? 0.1;
		let l = this.loops.get(slot);
		if (l && l.name !== name) {
			aim(l.amp.gain, 0, t, 0.12);
			l.src.stop(t + 0.5);
			l.off = t + 0.5;
			this.ending.push(l);
			this.loops.delete(slot);
			l = undefined;
		}
		if (!name || (o.gain < 0.002 && !l)) {
			return;
		}
		if (!l) {
			const k = this.bank.get(name);
			if (!k) {
				return;
			}
			this.room_(t);
			const c = this.ctx;
			const src = c.createBufferSource();
			src.buffer = k.b;
			src.loop = true;
			const f = c.createBiquadFilter();
			f.type = o.type ?? "lowpass";
			f.frequency.value = o.f ?? 20000;
			f.Q.value = o.q ?? 0.4;
			const amp = c.createGain();
			amp.gain.value = 0;
			src.connect(f);
			f.connect(amp);
			amp.connect(this.bus[o.bus ?? "music"]);
			src.start();
			src.onended = () => {
				amp.disconnect();
			};
			l = { name, src, amp, f, gain: 0, hz: o.f ?? 20000, rate: 1, off: 0 };
			this.loops.set(slot, l);
		}
		if (Math.abs(o.gain - l.gain) > 0.003 + 0.03 * l.gain) {
			l.gain = o.gain;
			aim(l.amp.gain, o.gain, t, tau);
		}
		if (o.f !== undefined && Math.abs(o.f - l.hz) > l.hz * 0.02) {
			l.hz = o.f;
			aim(l.f.frequency, o.f, t, tau);
		}
		const r = o.rate ?? 1;
		if (Math.abs(r - l.rate) > 0.004) {
			l.rate = r;
			aim(l.src.playbackRate, r, t, tau);
		}
		if (o.gain < 0.002 && slot !== "air") {
			aim(l.amp.gain, 0, t, tau);
			l.src.stop(t + tau * 6);
			l.off = t + tau * 6;
			this.ending.push(l);
			this.loops.delete(slot);
		}
	}
	stop() {
		if (this.dead) {
			return;
		}
		const t = this.now;
		aim(this.master.gain, 0, t, 0.04);
		for (const v of this.voices) {
			try {
				v.src.stop(t + 0.25);
			} catch {
				/* it was over */
			}
		}
		for (const l of [...this.loops.values(), ...this.ending]) {
			try {
				l.src.stop(t + 0.25);
			} catch {
				/* it was over */
			}
		}
		this.dead = true;
	}
}
