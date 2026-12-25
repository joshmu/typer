import { describe, expect, it } from "vitest";
import { INSTRUMENT_NAMES, makeNote } from "./instruments";
import { makeRoom } from "./room";
import { makeTexture, TEXTURE_NAMES } from "./textures";
import type { Samples } from "./waveforms";

const SAMPLE_RATE = 24000;

/** Strength of the loudest 60 ms, which every sound should share. */
function loudness(samples: Samples, sampleRate: number) {
	const window = Math.floor(sampleRate * 0.06);
	let energy = 0;
	let loudest = 0;
	samples.forEach((sample, i) => {
		energy += sample ** 2 - (i >= window ? samples[i - window] ** 2 : 0);
		loudest = Math.max(loudest, energy);
	});
	return Math.sqrt(loudest / window);
}

function expectGoodSound(samples: Samples, sampleRate: number) {
	expect(samples.every(Number.isFinite)).toBe(true);
	expect(loudness(samples, sampleRate)).toBeGreaterThan(0.15);
	expect(loudness(samples, sampleRate)).toBeLessThan(0.23);
	// starting or ending anywhere but silence would click
	expect(Math.abs(samples[0])).toBe(0);
	expect(Math.abs(samples[samples.length - 1])).toBe(0);
}

describe("drawn sounds", () => {
	it.each(INSTRUMENT_NAMES)(
		"%s is as loud as the rest and clean at both ends",
		(name) => {
			for (const midi of [40, 60, 88]) {
				const { samples, sampleRate } = makeNote(name, midi, SAMPLE_RATE);
				expectGoodSound(samples, sampleRate);
			}
		},
	);

	it.each(TEXTURE_NAMES)(
		"%s is as loud as the rest and clean at both ends",
		(name) => {
			expectGoodSound(makeTexture(name, 0, SAMPLE_RATE), SAMPLE_RATE);
		},
	);

	it("draws the same sound every time, and another for another take", () => {
		const draw = (take: number) => makeTexture("burning", take, SAMPLE_RATE);
		expect(draw(1)).toEqual(draw(1));
		expect(draw(1)).not.toEqual(draw(2));
		expect(makeNote("harp", 64, SAMPLE_RATE)).toEqual(
			makeNote("harp", 64, SAMPLE_RATE),
		);
	});

	it("makes a room of unit energy that dies away", () => {
		const room = makeRoom(SAMPLE_RATE, 1.5, 5);
		const energy = (samples: Samples) =>
			samples.reduce((sum, sample) => sum + sample * sample, 0);
		expect(energy(room)).toBeCloseTo(1, 4);
		expect(energy(room.slice(room.length / 2))).toBeLessThan(0.05);
	});
});
