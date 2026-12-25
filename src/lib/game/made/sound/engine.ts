// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Plays made sounds through eight faders and two rooms. Knows nothing about the
 * game. Never more than `MOST` voices.
 */
import { Bank } from "./bank";
import { clamp } from "./outside";

/**
 * keys: under the hands. drums: what the keys set off. music: bass, chords,
 * themes. low: the strings that come with the end. tutti: everybody, when a
 * word lands. air: the place breathing. body: whatever has weight. words: what
 * comes true. end: what is behind. deep: what is felt, under 80 Hz: no room, no
 * side, no lid.
 */
export type Bus =
	| "keys"
	| "drums"
	| "music"
	| "low"
	| "tutti"
	| "air"
	| "body"
	| "words"
	| "end"
	| "deep";
export const BUSES: Bus[] = [
	"keys",
	"drums",
	"music",
	"low",
	"tutti",
	"air",
	"body",
	"words",
	"end",
	"deep",
];
/**
 * The four the player can move in the settings, and what each of them moves.
 */
export type Group = "music" | "keys" | "world" | "air";
const GROUP: Record<Bus, Group> = {
	keys: "keys",
	drums: "music",
	music: "music",
	low: "music",
	tutti: "music",
	air: "air",
	body: "world",
	words: "world",
	end: "world",
	deep: "world",
};
/** What stands in the settings. All of it may be left out. */
export interface SoundOptions {
	all?: number;
	music?: number;
	keys?: number;
	world?: number;
	air?: number;
	night?: boolean;
	mono?: boolean;
	away?: boolean;
	/** What a key strikes. */
	hand?: "road" | "iron" | "soft";
}
/**
 * Where a slider stands when nobody has touched it: there it changes nothing.
 */
const USUAL = { all: 1, music: 0.8, keys: 0.8, world: 1, air: 0.8 } as const;
/** Half way is half as loud, to the ear. */
const byEar = (v: number | undefined, usual: number) =>
	(clamp(v ?? usual, 0, 1) / usual) ** 1.66;
/**
 * At night: what is loud comes down, what is quiet comes up, and the floor
 * stays still.
 */
const NIGHT: Record<Bus, number> = {
	keys: 0.9,
	drums: 0.62,
	music: 0.95,
	low: 0.7,
	tutti: 0.45,
	air: 1.25,
	body: 0.55,
	words: 0.42,
	end: 0.9,
	deep: 0.12,
};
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
	/** Softer blows, and nothing that shakes the floor. */
	calm?: boolean;
	/** What stands in the settings. */
	sound?: SoundOptions;
	/** For measuring: only these faders are up. */
	only?: Bus[];
	/** For measuring: without the rounding at the top. */
	raw?: boolean;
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
	/**
	 * How far away, 1 is beside me. Takes the top off, brings it down and gives
	 * more of it to the room.
	 */
	far?: number;
	/** How much goes to the room, instead of what the distance says. */
	room?: number;
	/** Begin this far into it. */
	from?: number;
	/** Swell in over this long. */
	up?: number;
	/** Nothing above this, in Hz: how open it is. */
	top?: number;
	/** Under 150 Hz this many dB less. */
	thin?: number;
	/**
	 * It goes by: from this side to that one over so many seconds, and its pitch
	 * with it.
	 */
	by?: { to: number; over: number; bend?: number };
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
export type Slot = "air" | "move" | "drone" | "past" | "string";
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
/**
 * A room is long, and getting it ready is work: it is cut into pieces of
 * `PIECE` seconds, one a frame, each kept waiting for its turn.
 */
const PIECE = 0.6;
interface Space {
	id: string;
	b: AudioBuffer;
	made: number;
	all: number;
	in: GainNode;
	out: GainNode;
	gone: number;
	/** Joined to the rest. */
	on: boolean;
}

export const MOST = 32;
/**
 * Who gives way first, if there are too many: the quietest, but a word or the
 * end counts for more than a chord.
 */
const WORTH: Record<Bus, number> = {
	keys: 1.6,
	drums: 0.8,
	music: 0.7,
	air: 3,
	body: 1,
	words: 4,
	end: 3,
	deep: 1.4,
	low: 0.9,
	tutti: 1.6,
};
/**
 * Straight up to here, then rounded off. This is only for accidents: a blow
 * that leans on it is heard as broken (it once took 12 dB off the great ones),
 * so everything is played softly enough to pass under it. A compressor would
 * keep every key waiting for 6 ms.
 */
const KNEE = 0.66;
const TOP = 0.86;
const SEND: Record<Bus, number> = {
	keys: 0.18,
	drums: 0.7,
	music: 0.85,
	air: 0.15,
	body: 0.6,
	words: 0.7,
	end: 0.8,
	deep: 0,
	low: 0.5,
	tutti: 1,
};
/**
 * What each fader's sound is given and what is taken from it, so that they
 * stand beside each other and not in one heap: [kind, Hz, dB, width]. Nearly
 * everything here is made of 80 to 250 Hz; only one of them may keep it.
 */
const TONE: Partial<
	Record<Bus, readonly (readonly [BiquadFilterType, number, number, number?])[]>
> = {
	keys: [
		["lowshelf", 200, 3],
		["highshelf", 1600, -5],
	],
	drums: [
		["peaking", 130, 1.5, 0.8],
		["highshelf", 1700, 4],
	],
	music: [
		["peaking", 200, -4, 0.7],
		["highshelf", 1800, 3.5],
	],
	tutti: [
		["peaking", 170, -1.5, 0.7],
		["highshelf", 1200, 1],
	],
	body: [
		["lowshelf", 180, -1.5],
		["highshelf", 2500, -1],
	],
	end: [["highshelf", 2600, -4]],
	words: [
		["lowshelf", 120, 3],
		["highshelf", 1500, -6],
	],
};
/**
 * What the walls of a place do to everything said in it: one hollow (Hz, dB)
 * and the top (dB). It is most of what tells one from the next with closed
 * eyes.
 */
const TINT: Record<string, readonly [number, number, number]> = {
	field: [400, 0, 1],
	library: [430, 3.5, -6],
	harbour: [1250, 4, 0],
	valley: [320, 5, -3],
	nursery: [240, 2, -6],
	circus: [820, 5, 1],
	winter: [180, -4, -2],
	mirror: [2500, 3.5, 3],
	last: [115, 4, -3],
};
/**
 * Where each fader stands, so that one that is always there never fills the
 * room that a blow needs.
 */
const BASE: Partial<Record<Bus, number>> = { end: 0.66, low: 0.75, keys: 1.05 };
/** Set a fader, softly. */
const aim = (p: AudioParam, v: number, at: number, tau: number) => {
	p.setTargetAtTime(v, at, Math.max(0.001, tau));
};

export class Engine {
	readonly bank: Bank;
	readonly bus = {} as Record<Bus, GainNode>;
	private readonly own = {} as Record<Bus, GainNode>;
	/**
	 * What a single sound gives to the room beyond what its fader does: it has to
	 * go up and down with that fader.
	 */
	private readonly wet = {} as Record<Bus, GainNode>;
	private readonly ownWet = {} as Record<Bus, GainNode>;
	private readonly floor: BiquadFilterNode;
	private all = 1;
	private on = 1;
	private readonly up = {} as Record<Bus, number>;
	private readonly master: GainNode;
	private readonly pre: GainNode;
	private readonly water: BiquadFilterNode;
	private readonly lid: BiquadFilterNode;
	private readonly glove: BiquadFilterNode;
	private gloveAt = 20000;
	private readonly dry: GainNode;
	private readonly send: GainNode;
	private readonly gateway: GainNode;
	private readonly swing: GainNode;
	private space: Space | null = null;
	private leaving: Space[] = [];
	private readonly rooms = new Map<string, Space>();
	private toBuild: string[] = [];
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
		const filter = (type: BiquadFilterType, f: number, q = 0.4, gain = 0) => {
			const n = ctx.createBiquadFilter();
			n.type = type;
			n.frequency.value = f;
			n.Q.value = q;
			n.gain.value = gain;
			return n;
		};
		this.master = g((o.volume ?? 1) * 0.9);
		this.pre = g(1);
		const shape = ctx.createWaveShaper();
		const curve = new Float32Array(16385);
		for (let i = 0; i < curve.length; i++) {
			const x = (i / 8192 - 1) * 4;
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
		 * a little air at the top, a little less in the range that tires, and
		 * nothing nobody can play
		 */
		const presence = filter("peaking", 155, 0.7, -2);
		const top = filter("highshelf", 1700, 0.35, 4);
		const floor = filter("highpass", 27, 0.6);
		this.floor = filter("lowshelf", 110, 0.5, 0);
		const hollow = filter("peaking", 400, 0.8, 0);
		const roof = filter("highshelf", 3000, 0.5, 0);
		this.tints = [hollow, roof];
		this.pre.connect(hollow);
		hollow.connect(roof);
		roof.connect(floor);
		floor.connect(this.floor);
		this.floor.connect(presence);
		presence.connect(top);
		top.connect(quarter);
		quarter.connect(shape);
		/* corners that the rounding leaves would overshoot between two samples */
		const file = filter("lowpass", 14500, -3);
		(o.raw ? quarter : shape).connect(file);
		if (o.raw) {
			const four = g(4);
			file.connect(four);
			four.connect(this.master);
		} else {
			file.connect(this.master);
		}
		this.master.connect(o.out ?? ctx.destination);
		this.water = filter("lowpass", 20000);
		this.water.connect(this.pre);
		this.lid = filter("lowpass", 18000);
		this.lid.connect(this.water);
		this.glove = filter("lowpass", 20000);
		this.glove.connect(this.water);
		this.dry = g(0);
		this.dry.connect(this.pre);
		this.swing = g(1);
		this.swing.connect(this.lid);
		this.send = g(1);
		this.gateway = g(1);
		this.send.connect(this.gateway);
		for (const b of BUSES) {
			this.up[b] = live.includes(b) ? (b === "deep" && o.calm ? 0 : 1) : 0;
			const n = g(this.up[b]);
			const own = g(1);
			let tail: AudioNode = n;
			for (const [kind, f, d, q] of TONE[b] ?? []) {
				const t = filter(kind, f, q ?? 0.5, d);
				tail.connect(t);
				tail = t;
			}
			tail.connect(own);
			this.own[b] = own;
			own.connect(
				b === "deep"
					? this.pre
					: b === "music"
						? this.swing
						: b === "drums" || b === "low"
							? this.lid
							: b === "keys"
								? this.glove
								: this.water,
			);
			if (b === "keys") {
				own.connect(this.dry);
			}
			if (SEND[b]) {
				const s = g(SEND[b]);
				own.connect(s);
				if (b === "keys") {
					const h = filter("highpass", 200, 0.6);
					const l = filter("lowpass", 2400, 0.4);
					s.connect(h);
					h.connect(l);
					l.connect(this.send);
				} else {
					s.connect(this.send);
				}
			}
			const w = g(this.up[b]);
			const ow = g(1);
			w.connect(ow);
			if (b === "keys") {
				/*
				 * the place answers to what is broken and not to the weight: a hundred
				 * thuds in a room are a rumble
				 */
				const h = filter("highpass", 200, 0.6);
				const l = filter("lowpass", 2400, 0.4);
				ow.connect(h);
				h.connect(l);
				l.connect(this.send);
			} else {
				ow.connect(this.send);
			}
			this.wet[b] = w;
			this.ownWet[b] = ow;
			this.bus[b] = n;
		}
		this.options(o.sound ?? {});
	}
	get now() {
		return this.ctx.currentTime;
	}
	private get offline() {
		return this.ctx instanceof OfflineAudioContext;
	}
	/**
	 * A real context that isn't running would save everything up and play it at
	 * once.
	 */
	get awake() {
		return !this.dead && (this.offline || this.ctx.state === "running");
	}
	private loud() {
		aim(this.master.gain, this.on * this.all * 0.9, this.now, 0.02);
	}
	/** On and off, and anything between. */
	volume(v: number) {
		this.on = clamp(v, 0, 1);
		this.loud();
	}
	private tints: [BiquadFilterNode, BiquadFilterNode] | null = null;
	/** Into the colour of another place, as slowly as the picture. */
	tint(id: string) {
		if (!this.tints) {
			return;
		}
		const [f, d, t] = TINT[id] ?? TINT.field;
		const [a, b] = this.tints;
		const first = this.now < 0.05;
		const tau = first ? 0.001 : 0.5;
		aim(a.frequency, f, this.now, tau);
		aim(a.gain, d, this.now, tau);
		aim(b.gain, t, this.now, tau);
	}
	/** So that no place is louder than the next. */
	trim(v: number) {
		aim(this.pre.gain, v * 0.72, this.now, 0.4);
	}
	/** What the player has set. Heard at once. */
	options(o: SoundOptions) {
		this.all = byEar(o.all, USUAL.all);
		for (const b of BUSES) {
			const k = GROUP[b];
			const to =
				(BASE[b] ?? 1) * byEar(o[k], USUAL[k]) * (o.night ? NIGHT[b] : 1);
			for (const n of [this.own[b], this.ownWet[b]]) {
				const g = n.gain;
				g.cancelScheduledValues(this.now);
				aim(g, to, this.now, 0.03);
				/*
				 * and there it is, also where nothing sounds just now and nobody has
				 * been counting
				 */
				g.setValueAtTime(to, this.now + 0.25);
			}
		}
		aim(this.floor.gain, o.night ? -7 : 0, this.now, 0.05);
		this.master.channelCountMode = o.mono ? "explicit" : "max";
		this.master.channelCount = o.mono ? 1 : 2;
		this.loud();
	}

	// ---- the room
	/**
	 * Get a place's room ready, a piece at every call. True when all of it is.
	 */
	build(id: string, all = this.offline): boolean {
		let s = this.rooms.get(id);
		const c = this.ctx;
		if (!s) {
			const k = this.bank.get(`room ${id}`);
			if (!k) {
				return false;
			}
			const into = c.createGain();
			const out = c.createGain();
			s = {
				id,
				b: k.b,
				made: 0,
				all: Math.ceil(k.b.duration / PIECE),
				in: into,
				out,
				gone: 0,
				on: false,
			};
			this.rooms.set(id, s);
			if (!all) {
				return false;
			}
		}
		while (s.made < s.all) {
			const n = Math.floor(PIECE * s.b.sampleRate);
			const from = s.made * n;
			const len = Math.min(n, s.b.length - from);
			const part = new AudioBuffer({
				length: Math.max(1, len),
				numberOfChannels: 2,
				sampleRate: s.b.sampleRate,
			});
			for (let i = 0; i < 2; i++) {
				part.copyToChannel(s.b.getChannelData(i).subarray(from, from + len), i);
			}
			const v = c.createConvolver();
			v.normalize = false;
			v.buffer = part;
			if (s.made) {
				const d = c.createDelay(8);
				d.delayTime.value = s.made * PIECE;
				s.in.connect(d);
				d.connect(v);
			} else {
				s.in.connect(v);
			}
			v.connect(s.out);
			s.made++;
			if (!all) {
				return s.made >= s.all;
			}
		}
		return true;
	}
	/** Rooms that will be wanted: one piece of one of them in every frame. */
	soon(id: string) {
		if (!this.toBuild.includes(id)) {
			this.toBuild.push(id);
		}
	}
	/** Once a frame. */
	tick() {
		const id = this.toBuild[0];
		if (id && this.build(id)) {
			this.toBuild.shift();
		}
		for (const s of [...this.leaving]) {
			if (s.gone < this.now) {
				this.away(s);
			}
		}
	}
	/** False while the room asked for has not been made: ask again. */
	roomed = true;
	/**
	 * Into another room. What was said in the old one goes on ringing there while
	 * the new one opens.
	 */
	enter(id: string, wet: number, echo: number, over = 0.5) {
		const t = this.now;
		this.roomed = this.build(id);
		this.wetTo = wet;
		const old = this.space;
		const s = this.rooms.get(id);
		if (this.roomed && s && old !== s) {
			this.leaving = this.leaving.filter((x) => x !== s);
			if (!s.on) {
				s.on = true;
				this.gateway.connect(s.in);
				s.out.connect(this.water);
			}
			for (const g of [s.in.gain, s.out.gain]) {
				g.cancelScheduledValues(t);
			}
			if (old) {
				s.in.gain.setValueAtTime(0, t);
				aim(s.in.gain, 1, t, over / 3);
				s.out.gain.setValueAtTime(wet, t);
				old.in.gain.cancelScheduledValues(t);
				aim(old.in.gain, 0, t, over / 4);
				old.gone = t + 6;
				this.leaving.push(old);
			} else {
				s.in.gain.value = 1;
				s.out.gain.value = wet;
			}
			this.space = s;
			while (this.leaving.length > 2) {
				this.away(this.leaving[0]);
			}
		} else if (this.space) {
			aim(this.space.out.gain, wet, t, 0.1);
		}
		if (echo > 0 && !this.echo) {
			const d = this.ctx.createDelay(1.2);
			d.delayTime.value = 0.72;
			const f = this.ctx.createBiquadFilter();
			f.type = "lowpass";
			f.frequency.value = 1500;
			f.Q.value = 0.3;
			const fb = this.ctx.createGain();
			fb.gain.value = 0.46;
			const g = this.ctx.createGain();
			g.gain.value = 0;
			const p = this.ctx.createStereoPanner();
			p.pan.value = -0.6;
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
				for (const b of ["keys", "body", "words"] as const) {
					if (this.echoing) {
						this.own[b].connect(this.echo.g);
					} else {
						this.own[b].disconnect(this.echo.g);
					}
				}
			}
		}
	}
	private away(s: Space) {
		this.leaving = this.leaving.filter((x) => x !== s);
		if (!s.on) {
			return;
		}
		s.on = false;
		s.out.disconnect();
		this.gateway.disconnect(s.in);
	}
	/**
	 * Shut the room for a moment: every tail is cut, and comes back only for what
	 * follows.
	 */
	gate(at: number, s: number) {
		for (const r of [this.space, ...this.leaving]) {
			if (r) {
				const g = r.out.gain;
				g.cancelScheduledValues(at);
				g.setTargetAtTime(0, at, 0.012);
				if (r === this.space) {
					g.setTargetAtTime(this.wetTo, at + s, 0.05);
				}
			}
		}
	}
	/** The top of the drums and the music, in Hz. */
	cover(f: number, tau = 0.12) {
		if (Math.abs(f - this.lidAt) / this.lidAt < 0.02) {
			return;
		}
		this.lidAt = f;
		aim(this.lid.frequency, f, this.now, tau);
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
	sink(f: number, tau = 0.07) {
		if (Math.abs(f - this.waterAt) / this.waterAt < 0.02) {
			return;
		}
		this.waterAt = f;
		aim(this.water.frequency, f, this.now, tau);
		aim(this.dry.gain, f < 4000 ? 0.32 : 0, this.now, tau);
	}
	/**
	 * What is held steps aside for a stroke, and comes back before the next: it
	 * breathes with the hands.
	 */
	pump(k: number, back: number, wait = 0) {
		const g = this.swing.gain;
		const t = this.now + wait;
		g.cancelScheduledValues(t);
		g.setTargetAtTime(1 - k, t, 0.006);
		g.setTargetAtTime(1, t + 0.035, back / 3);
	}

	// ---- one sound
	play(name: string, o: Play = {}): Voice | null {
		if (!this.awake) {
			return null;
		}
		const bus = o.bus ?? "music";
		const gain0 = o.gain ?? 0.5;
		if (gain0 < 0.004 || (bus === "deep" && this.o.calm)) {
			return null;
		}
		const k = this.bank.get(name, o.must);
		if (!k) {
			this.stats.dropped++;
			return null;
		}
		const now = this.now;
		const from = now + Math.max(0, o.in ?? 0);
		const rate = clamp(o.rate ?? 1, 0.25, 4);
		if (now !== this.at) {
			this.at = now;
			this.burst = 0;
		}
		if (++this.burst > 48) {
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
		const far = bus === "deep" ? 1 : Math.max(0.2, o.far ?? 1);
		/*
		 * sound grows weaker by a half for each time further; a picture would lose
		 * him by then, so it is less here
		 */
		const gain = gain0 * (far > 1 ? far ** -0.42 : 1);
		const amp = ctx.createGain();
		if (o.up) {
			amp.gain.value = 0;
			amp.gain.setValueAtTime(0, from);
			amp.gain.linearRampToValueAtTime(gain, from + o.up);
		} else {
			amp.gain.value = gain;
		}
		src.connect(amp);
		let last: AudioNode = amp;
		if (o.thin) {
			const f = ctx.createBiquadFilter();
			f.type = "lowshelf";
			f.frequency.value = 150;
			f.gain.value = -o.thin;
			last.connect(f);
			last = f;
		}
		if (o.top) {
			const f = ctx.createBiquadFilter();
			f.type = "lowpass";
			f.Q.value = 0.3;
			f.frequency.value = o.top;
			last.connect(f);
			last = f;
		}
		if (far > 1.5) {
			const f = ctx.createBiquadFilter();
			f.type = "lowpass";
			f.Q.value = 0.2;
			f.frequency.value = clamp(21000 / far ** 0.85, 900, 18000);
			last.connect(f);
			last = f;
		}
		const pan = clamp(o.pan ?? 0, -1, 1);
		if (o.by) {
			const p = ctx.createStereoPanner();
			p.pan.value = pan;
			p.pan.setValueAtTime(pan, from);
			p.pan.linearRampToValueAtTime(o.by.to, from + o.by.over);
			last.connect(p);
			last = p;
			const b = o.by.bend ?? 0.06;
			src.playbackRate.setValueAtTime(rate * (1 + b), from);
			src.playbackRate.setValueAtTime(rate * (1 + b), from + o.by.over * 0.35);
			src.playbackRate.linearRampToValueAtTime(
				rate * (1 - b),
				from + o.by.over * 0.65,
			);
		} else if (Math.abs(pan) > 0.02) {
			if (
				Math.abs(pan) > 0.2 &&
				k.b.numberOfChannels === 1 &&
				bus !== "keys" &&
				bus !== "drums"
			) {
				last = this.beside(last, pan);
			} else {
				const p = ctx.createStereoPanner();
				p.pan.value = pan;
				last.connect(p);
				last = p;
			}
		}
		last.connect(this.bus[bus]);
		const more =
			o.room !== undefined
				? o.room - SEND[bus]
				: far > 1.5
					? 0.16 * Math.log2(far)
					: 0;
		if (more > 0.03 && bus !== "deep") {
			const s = ctx.createGain();
			s.gain.value = more;
			last.connect(s);
			s.connect(this.wet[bus]);
		}
		src.start(from, o.from ?? 0);
		/* what nobody can hear any more is not played to its end */
		let n = k.e.length;
		while (n > 2 && k.e[n - 1] * gain < 0.0016) {
			n--;
		}
		const whole = Math.min(k.b.duration, n * 0.04 + 0.04);
		const to = from + Math.max(0.05, whole - (o.from ?? 0)) / rate;
		if (whole < k.b.duration) {
			src.stop(to);
		}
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
		const out = last;
		src.onended = () => {
			out.disconnect();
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
	/**
	 * To one side as a head hears it: the far ear gets it a little later, weaker,
	 * and without its top.
	 */
	private beside(x: AudioNode, pan: number): AudioNode {
		const c = this.ctx;
		const k = Math.abs(pan);
		const near = c.createGain();
		const far = c.createGain();
		const d = c.createDelay(0.01);
		const f = c.createBiquadFilter();
		const m = c.createChannelMerger(2);
		near.gain.value = 0.72 + 0.26 * k;
		far.gain.value = 0.72 * (1 - 0.72 * k);
		d.delayTime.value = 0.00062 * k;
		f.type = "lowpass";
		f.Q.value = 0.2;
		f.frequency.value = 9000 - 6800 * k;
		x.connect(near);
		x.connect(d);
		d.connect(f);
		f.connect(far);
		near.connect(m, 0, pan < 0 ? 0 : 1);
		far.connect(m, 0, pan < 0 ? 1 : 0);
		return m;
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
	/**
	 * Bring what is left of a sound down to a part of itself, but never before it
	 * has had its first `whole` seconds.
	 */
	lower(v: Voice, to: number, over: number, whole: number) {
		const at = Math.max(this.now, v.from + whole);
		if (v.to <= at || v.going) {
			return;
		}
		v.amp.gain.setTargetAtTime(v.gain * to, at, over / 3);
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
		const l = this.up[bus];
		if (!l) {
			return;
		}
		const t = Math.max(at, this.now);
		for (const g of [this.bus[bus].gain, this.wet[bus].gain]) {
			g.cancelScheduledValues(t);
			g.setTargetAtTime(l * to, t, 0.012);
			g.setTargetAtTime(l, t + hold, Math.max(0.004, back / 3));
		}
	}
	/** Leave a fader where it is put. */
	set(bus: Bus, to: number, over: number) {
		const l = this.up[bus];
		for (const g of [this.bus[bus].gain, this.wet[bus].gain]) {
			g.cancelScheduledValues(this.now);
			g.setTargetAtTime(l * to, this.now, over / 3);
		}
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
			/** Seconds for this one to come and the last one to go. */
			over?: number;
		} = { gain: 0 },
	) {
		if (!this.awake) {
			return;
		}
		const t = this.now;
		const tau = o.tau ?? 0.1;
		const over = o.over ?? 0.36;
		let l = this.loops.get(slot);
		if (l && l.name !== name) {
			if (name && o.gain >= 0.002 && !this.bank.ready(name)) {
				name = l.name;
			} else {
				aim(l.amp.gain, 0, t, over / 3);
				l.src.stop(t + over * 1.5);
				l.off = t + over * 1.5;
				this.ending.push(l);
				this.loops.delete(slot);
				l = undefined;
			}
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
			/* not always at its beginning */
			src.start(t, (t * 0.61803) % k.b.duration);
			src.onended = () => {
				amp.disconnect();
			};
			l = { name, src, amp, f, gain: 0, hz: o.f ?? 20000, rate: 1, off: 0 };
			this.loops.set(slot, l);
			if (o.over) {
				l.gain = o.gain;
				aim(amp.gain, o.gain, t, o.over / 3);
			}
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
		if (o.gain < 0.002 && slot !== "air" && slot !== "move") {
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
		if (!this.offline) {
			setTimeout(() => {
				this.master.disconnect();
				for (const s of [this.space, ...this.leaving]) {
					if (s) {
						this.away(s);
					}
				}
			}, 600);
		}
	}
}
