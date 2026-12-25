import type { InstrumentName } from "./instruments";
import { clamp } from "./maths";
import type { Fader, Mixer } from "./mixer";
import type { SoundBank } from "./sound-bank";
import type { TextureName } from "./textures";

interface HowToPlay {
	gain?: number;
	/** -1 is left, 1 is right. */
	pan?: number;
	/** Seconds from now. */
	delay?: number;
	fader?: Fader;
	/** Fade out after this many seconds. */
	length?: number;
	/** Speed, and so pitch too. */
	rate?: number;
}

/** One sound that is playing, or about to. */
export interface Voice {
	source: AudioBufferSourceNode;
	gain: GainNode;
	fader: Fader;
	startsAt: number;
	endsAt: number;
}

/** No more than this many sounds at once: the oldest gives way. */
const MOST_SOUNDING = 44;
/** The same, counting sounds that are still to come. */
const MOST_PLANNED = MOST_SOUNDING * 3;
/** No more than this many starting at one moment. */
const MOST_AT_ONCE = 24;

/** Plays notes and textures through the mixer, and keeps track of what is sounding. */
export class Player {
	private voices: Voice[] = [];
	private lastMoment = -1;
	private startedThisMoment = 0;

	constructor(
		private readonly mixer: Mixer,
		private readonly bank: SoundBank,
	) {}

	/** Seconds on the clock that sounds are played by. */
	get now() {
		return this.mixer.now;
	}

	note(name: InstrumentName, midi: number, how: HowToPlay = {}): Voice | null {
		const { buffer, rate } = this.bank.note(name, midi);
		return this.play(buffer, { ...how, rate: rate * (how.rate ?? 1) });
	}

	/** `take` picks between drawings of the same texture, so that a repeat doesn't sound like one. */
	texture(
		name: TextureName,
		{ take = 0, ...how }: HowToPlay & { take?: number } = {},
	): Voice | null {
		return this.play(this.bank.texture(name, take), how);
	}

	fade(voice: Voice | null, seconds: number, at = this.mixer.now) {
		const { now } = this.mixer;
		if (!voice || voice.endsAt <= now) {
			return;
		}
		const from = Math.max(at, now);
		voice.gain.gain.setTargetAtTime(0, from, seconds / 2);
		voice.endsAt = Math.min(voice.endsAt, from + seconds * 3);
		voice.source.stop(from + seconds * 3);
	}

	/** Silence one fader: what is ringing on it, and what is still to come. */
	hush(fader: Fader, seconds: number) {
		for (const voice of this.voices) {
			if (voice.fader === fader) {
				this.fade(voice, seconds);
			}
		}
	}

	stop() {
		const at = this.mixer.now + 0.3;
		for (const { source } of this.voices) {
			source.stop(at);
		}
		this.voices = [];
	}

	private play(
		buffer: AudioBuffer,
		{
			gain = 0.5,
			pan = 0,
			delay = 0,
			fader = "music",
			length,
			rate = 1,
		}: HowToPlay,
	): Voice | null {
		const { now } = this.mixer;
		const startsAt = now + Math.max(0, delay);
		if (!this.mixer.awake || !this.makeRoomAt(now, startsAt)) {
			return null;
		}
		const voice = {
			...this.connect(buffer, { gain, pan, fader, rate }),
			fader,
			startsAt,
			endsAt: startsAt + buffer.duration / rate,
		};
		voice.source.start(startsAt);
		if (length && length < buffer.duration) {
			this.fade(voice, 0.06, startsAt + length);
		}
		this.voices.push(voice);
		return voice;
	}

	/** Whether there is room for one more sound. Takes the oldest away if that is what it needs. */
	private makeRoomAt(now: number, startsAt: number): boolean {
		if (now !== this.lastMoment) {
			this.lastMoment = now;
			this.startedThisMoment = 0;
		}
		// many at one moment means time stands still, or the game is running ahead of the ear
		if (startsAt < now + 0.02 && ++this.startedThisMoment > MOST_AT_ONCE) {
			return false;
		}
		this.voices = this.voices.filter((voice) => voice.endsAt > now);
		if (this.voices.length >= MOST_PLANNED) {
			return false;
		}
		const sounding = this.voices.filter((voice) => voice.startsAt <= now);
		if (sounding.length >= MOST_SOUNDING) {
			const [oldest] = sounding;
			this.voices = this.voices.filter((voice) => voice !== oldest);
			this.fade(oldest, 0.04);
		}
		return true;
	}

	private connect(
		buffer: AudioBuffer,
		{ gain, pan, fader, rate }: Required<Omit<HowToPlay, "delay" | "length">>,
	): Pick<Voice, "source" | "gain"> {
		const { mixer } = this;
		const { ctx } = mixer;
		const source = mixer.own(ctx.createBufferSource());
		source.buffer = buffer;
		source.playbackRate.value = rate;
		const level = mixer.own(ctx.createGain());
		level.gain.value = gain;
		const panner = mixer.own(ctx.createStereoPanner());
		panner.pan.value = clamp(pan, -1, 1);
		source.connect(level);
		level.connect(panner);
		panner.connect(mixer.fader(fader));
		source.onended = () => {
			for (const node of [panner, level, source]) {
				mixer.disown(node);
			}
		};
		return { source, gain: level };
	}
}
