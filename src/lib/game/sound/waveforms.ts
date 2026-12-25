/**
 * The few ways a sound is drawn, sample by sample. Pure arithmetic: no
 * AudioContext, no clock and only seeded random numbers, so a sound comes out
 * the same every time.
 */
import { clamp } from "./maths";
import type { SeededRandom } from "./seeded-random";

export type Samples = Float32Array<ArrayBuffer>;

/** A stretch of sound being drawn. */
export interface Clip {
	readonly samples: Samples;
	readonly sampleRate: number;
}

/** A value that changes over a sound. `progress` runs from 0 to 1. */
export type Curve = (progress: number) => number;

const TURN = Math.PI * 2;

export const noteHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export const silence = (seconds: number, sampleRate: number): Clip => ({
	samples: new Float32Array(Math.floor(sampleRate * seconds)),
	sampleRate,
});

interface Ring {
	hz: number;
	amp: number;
	/** Seconds to fall to about a third. */
	decay: number;
	at?: number;
}

/** Add a struck, dying sine. Worked out by recursion: two multiplies a sample. */
export function addRing(clip: Clip, { hz, amp, decay, at = 0 }: Ring) {
	const { samples, sampleRate } = clip;
	if (hz > sampleRate * 0.42) {
		return;
	}
	const shrink = Math.exp(-1 / (decay * sampleRate));
	const feedback = 2 * shrink * Math.cos((TURN * hz) / sampleRate);
	const shrinkSquared = shrink * shrink;
	const from = Math.floor(at * sampleRate);
	const end = Math.min(
		samples.length,
		from + Math.ceil(decay * sampleRate * 7),
	);
	let previous = 0;
	let beforeThat = (-amp * Math.sin((TURN * hz) / sampleRate)) / shrink;
	for (let i = from; i < end; i++) {
		const sample = feedback * previous - shrinkSquared * beforeThat;
		beforeThat = previous;
		previous = sample;
		samples[i] += sample;
	}
}

interface Noise {
	at?: number;
	seconds: number;
	/** Centre of the filter. */
	hz: Curve;
	/** How narrow the filter is. */
	q?: number;
	amp: Curve;
	/** "band" keeps what is near `hz`, "low" keeps what is under it. */
	keep?: "band" | "low";
}

/**
 * Add noise through a state variable filter whose centre can move. The curves
 * are read every 32 samples, which is often enough not to be heard.
 */
export function addNoise(
	clip: Clip,
	random: SeededRandom,
	{ at = 0, seconds, hz, q = 1.2, amp, keep = "band" }: Noise,
) {
	const { samples, sampleRate } = clip;
	const from = Math.floor(at * sampleRate);
	const count = Math.min(
		samples.length - from,
		Math.floor(seconds * sampleRate),
	);
	const damping = 1 / q;
	let low = 0;
	let band = 0;
	let gain = 0;
	let targetGain = 0;
	let tuning = 0;
	for (let i = 0; i < count; i++) {
		if (i % 32 === 0) {
			const progress = i / count;
			// above a seventh of the sample rate this filter stops being stable
			const centre = clamp(hz(progress), 20, sampleRate / 7);
			tuning = 2 * Math.sin((Math.PI * centre) / sampleRate);
			targetGain = amp(progress);
		}
		gain += (targetGain - gain) * 0.03;
		const high = random.next() * 2 - 1 - low - damping * band;
		band += tuning * high;
		low += tuning * band;
		samples[from + i] += (keep === "low" ? low : band * damping) * gain;
	}
}

interface Glide {
	at?: number;
	seconds: number;
	hz: Curve;
	amp: Curve;
	/** Push the sine towards a square, for weight. */
	drive?: number;
}

/** Add a sine whose pitch moves: bubbles, squeaks, gulps and drums. */
export function addGlide(
	clip: Clip,
	{ at = 0, seconds, hz, amp, drive }: Glide,
) {
	const { samples, sampleRate } = clip;
	const from = Math.floor(at * sampleRate);
	const count = Math.min(
		samples.length - from,
		Math.floor(seconds * sampleRate),
	);
	const makeUp = drive ? 1 / Math.tanh(drive) : 1;
	let phase = 0;
	let phaseStep = 0;
	let gain = 0;
	let targetGain = 0;
	for (let i = 0; i < count; i++) {
		if (i % 24 === 0) {
			const progress = i / count;
			phaseStep = (TURN * hz(progress)) / sampleRate;
			targetGain = amp(progress) * (count - i < 48 ? 0 : 1);
		}
		gain += (targetGain - gain) * 0.06;
		phase += phaseStep;
		const sine = Math.sin(phase);
		samples[from + i] +=
			(drive ? Math.tanh(sine * drive) * makeUp : sine) * gain;
	}
}

interface HeldTone {
	hz: number;
	seconds: number;
	/** Strength of each harmonic, the note itself first. */
	harmonics: number[];
	/** Seconds to full strength. */
	attack: number;
	/** Strength over time, in seconds. */
	envelope?: (time: number) => number;
	vibrato?: number;
	/** How far the second copy is out of tune. */
	detune?: number;
	/** Harmonics above this many hertz are left out. */
	brightest?: number;
}

const CYCLE = 2048;

function drawCycle(harmonics: number[], hz: number, highestHz: number) {
	const cycle = new Float32Array(CYCLE + 1);
	harmonics.forEach((strength, k) => {
		if (strength && hz * (k + 1) < highestHz) {
			for (let i = 0; i <= CYCLE; i++) {
				cycle[i] += strength * Math.sin((TURN * (k + 1) * i) / CYCLE + k * 0.7);
			}
		}
	});
	return cycle;
}

/** A held note: one drawn cycle read by two slightly mistuned copies. */
export function heldTone(
	sampleRate: number,
	{
		hz,
		seconds,
		harmonics,
		attack,
		envelope,
		vibrato = 0,
		detune = 0.0012,
		brightest = 9000,
	}: HeldTone,
): Samples {
	const cycle = drawCycle(
		harmonics,
		hz,
		Math.min(sampleRate * 0.45, brightest),
	);
	const read = (phase: number) => {
		const place = phase * CYCLE;
		const i = place | 0;
		return cycle[i] + (cycle[i + 1] - cycle[i]) * (place - i);
	};
	const out = new Float32Array(Math.floor(seconds * sampleRate));
	const phaseStep = hz / sampleRate;
	const mistuning = 1 + detune;
	let phase = 0;
	let copyPhase = 0.37;
	let bend = 1;
	let gain = 0;
	let targetGain = 0;
	for (let i = 0; i < out.length; i++) {
		if (i % 32 === 0) {
			const time = i / sampleRate;
			bend =
				1 +
				vibrato * clamp((time - 0.18) * 3, 0, 1) * Math.sin(TURN * 5.1 * time);
			targetGain =
				Math.min(1, time / attack) *
				(envelope ? envelope(time) : 1) *
				clamp((seconds - time) / 0.05, 0, 1);
		}
		gain += (targetGain - gain) * 0.03;
		phase += phaseStep * bend;
		if (phase >= 1) {
			phase -= 1;
		}
		copyPhase += phaseStep * bend * mistuning;
		if (copyPhase >= 1) {
			copyPhase -= 1;
		}
		out[i] = (read(phase) + read(copyPhase)) * 0.5 * gain;
	}
	return out;
}

interface PluckedString {
	hz: number;
	seconds: number;
	/** 0 to 1. Lower is a softer pluck. */
	pluck: number;
	/** Seconds until the string is 60 dB down. */
	sustain: number;
}

/** A plucked string (Karplus and Strong): a burst of noise going round a loop that softens it. */
export function pluckedString(
	sampleRate: number,
	random: SeededRandom,
	{ hz, seconds, pluck, sustain }: PluckedString,
): Samples {
	const out = new Float32Array(Math.floor(seconds * sampleRate));
	const loopLength = sampleRate / hz - 0.5;
	const whole = Math.floor(loopLength);
	const fraction = loopLength - whole;
	const loop = new Float32Array(whole + 1);
	let smoothed = 0;
	for (let i = 0; i <= whole; i++) {
		smoothed += (random.next() * 2 - 1 - smoothed) * pluck;
		loop[i] = smoothed;
	}
	// an offset would go round for ever and end in a click
	const mean = loop.reduce((sum, sample) => sum + sample, 0) / loop.length;
	for (let i = 0; i <= whole; i++) {
		loop[i] -= mean;
	}
	const loss = 0.001 ** (1 / (hz * sustain));
	let head = 0;
	let last = 0;
	for (let i = 0; i < out.length; i++) {
		const next = (head + 1) % (whole + 1);
		const sample = loop[head] * (1 - fraction) + loop[next] * fraction;
		loop[head] = (sample + last) * 0.5 * loss;
		last = sample;
		out[i] = sample;
		head = next;
	}
	return out;
}

const EVEN_LOUDNESS = 0.22;

/**
 * Make the loudest 60 ms of every sound equally strong, so a gain in the score
 * means the same thing for all of them. Also rounds off both ends.
 */
export function evenOut(samples: Samples, sampleRate: number): Samples {
	const window = Math.floor(sampleRate * 0.06);
	let energy = 0;
	let loudest = 0;
	for (let i = 0; i < samples.length; i++) {
		energy += samples[i] * samples[i];
		if (i >= window) {
			energy -= samples[i - window] * samples[i - window];
		}
		if (energy > loudest) {
			loudest = energy;
		}
	}
	const gain = EVEN_LOUDNESS / Math.sqrt(loudest / window || 1);
	for (let i = 0; i < samples.length; i++) {
		samples[i] *= gain;
	}
	const fadeOut = Math.min(samples.length, Math.floor(sampleRate * 0.012));
	for (let i = 0; i < fadeOut; i++) {
		samples[samples.length - 1 - i] *= i / fadeOut;
	}
	for (let i = 0; i < 32; i++) {
		samples[i] *= i / 32;
	}
	return samples;
}
