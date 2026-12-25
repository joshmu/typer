import { type InstrumentName, makeNote, noteStep } from "./instruments";
import { makeTexture, type TextureName } from "./textures";
import type { Samples } from "./waveforms";

/**
 * Draws sounds once and keeps them. Drawing all of them takes far longer than a
 * frame, so what will be needed is asked for early and drawn a little at a time.
 * A sound that is needed before its turn is drawn on the spot.
 */
export class SoundBank {
	private readonly buffers = new Map<string, AudioBuffer>();
	private readonly waiting: (() => void)[] = [];
	private readonly asked = new Set<string>();

	constructor(private readonly ctx: BaseAudioContext) {}

	/** A note, as the nearest one that is drawn and the speed that bends it into tune. */
	note(name: InstrumentName, midi: number) {
		const step = noteStep(name);
		const drawn = Math.round(midi / step) * step;
		const buffer = this.get(`${name}${drawn}`, () =>
			makeNote(name, drawn, this.ctx.sampleRate),
		);
		return { buffer, rate: 2 ** ((midi - drawn) / 12) };
	}

	texture(name: TextureName, take: number): AudioBuffer {
		return this.get(`~${name}${take}`, () => ({
			samples: makeTexture(name, take, this.ctx.sampleRate),
			sampleRate: this.ctx.sampleRate,
		}));
	}

	/** Ask for the notes from `low` to `high`. `first` puts them at the front of the queue. */
	wantNotes(name: InstrumentName, low: number, high: number, first = false) {
		const step = noteStep(name);
		const jobs: (() => void)[] = [];
		for (
			let midi = Math.round(low / step) * step;
			midi <= high + step / 2;
			midi += step
		) {
			const key = `${name}${midi}`;
			if (this.asked.has(key)) {
				continue;
			}
			this.asked.add(key);
			jobs.push(() => {
				this.note(name, midi);
			});
		}
		if (first) {
			this.waiting.unshift(...jobs);
		} else {
			this.waiting.push(...jobs);
		}
	}

	wantTexture(name: TextureName, takes = 1) {
		for (let take = 0; take < takes; take++) {
			this.waiting.push(() => {
				this.texture(name, take);
			});
		}
	}

	/** Draw waiting sounds until `ms` have gone. At least one, so it always gets there. */
	drawWaiting(ms: number) {
		if (this.waiting.length === 0) {
			return;
		}
		const started = performance.now();
		do {
			this.drawNext();
		} while (this.waiting.length > 0 && performance.now() - started < ms);
	}

	/** Skips what was already drawn because it was needed sooner. */
	private drawNext() {
		const drawn = this.buffers.size;
		while (this.waiting.length > 0 && this.buffers.size === drawn) {
			this.waiting.shift()?.();
		}
	}

	private get(
		key: string,
		draw: () => { samples: Samples; sampleRate: number },
	): AudioBuffer {
		const known = this.buffers.get(key);
		if (known) {
			return known;
		}
		const { samples, sampleRate } = draw();
		const buffer = this.ctx.createBuffer(1, samples.length, sampleRate);
		buffer.copyToChannel(samples, 0);
		this.buffers.set(key, buffer);
		return buffer;
	}
}
