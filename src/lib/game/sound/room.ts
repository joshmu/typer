import { lerp } from "./maths";
import { SeededRandom } from "./seeded-random";
import type { Samples } from "./waveforms";

/** The echo of a small wooden room, for the reverb. */
export function makeRoom(
	sampleRate: number,
	seconds: number,
	seed: number,
): Samples {
	const count = Math.floor(sampleRate * seconds);
	const samples = new Float32Array(count);
	const random = new SeededRandom(seed);
	let smoothed = 0;
	for (let i = 0; i < count; i++) {
		const progress = i / count;
		// wood swallows the high end first, so the echo darkens as it dies
		const brightness = lerp(0.42, 0.06, Math.sqrt(progress));
		smoothed += (random.next() * 2 - 1 - smoothed) * brightness;
		samples[i] =
			smoothed *
			Math.exp(-5.2 * progress) *
			Math.min(1, i / (sampleRate * 0.012));
	}
	let energy = 0;
	for (const sample of samples) {
		energy += sample * sample;
	}
	const gain = 1 / Math.sqrt(energy);
	for (let i = 0; i < count; i++) {
		samples[i] *= gain;
	}
	return samples;
}
