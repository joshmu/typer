import { clamp, damp, lerp } from "./maths";
import type { Mixer } from "./mixer";
import { noteHz } from "./waveforms";

/** Semitones above the root. The first two are a half step apart, which is what makes it uneasy. */
const STRINGS = [
	{ above: 0, gain: 0.5 },
	{ above: 1, gain: 0.4 },
	{ above: 12.1, gain: 0.4 },
	{ above: 18, gain: 0.22 },
];

/**
 * The end coming closer: low strings, trembling. The tremble is too soft at the
 * edges to be a beat that the player could be late for.
 */
export class Rumble {
	private readonly level: GainNode;
	private readonly filter: BiquadFilterNode;
	private readonly strings: OscillatorNode[];
	private readonly tremble: OscillatorNode;
	/** The danger that ears have got used to. */
	private usedTo = 0;
	private breath = 0;

	constructor(private readonly mixer: Mixer) {
		const { ctx } = mixer;
		this.level = mixer.own(ctx.createGain());
		this.level.gain.value = 0;
		this.filter = mixer.own(ctx.createBiquadFilter());
		this.filter.type = "lowpass";
		this.filter.frequency.value = 260;
		this.filter.Q.value = 0.6;
		const trembling = mixer.own(ctx.createGain());
		trembling.gain.value = 0.62;
		this.tremble = mixer.own(ctx.createOscillator());
		this.tremble.type = "triangle";
		this.tremble.frequency.value = 5;
		const depth = mixer.own(ctx.createGain());
		depth.gain.value = 0.38;
		this.tremble.connect(depth);
		depth.connect(trembling.gain);
		this.strings = STRINGS.map(({ above, gain }) => {
			const string = mixer.own(ctx.createOscillator());
			string.type = "sawtooth";
			string.frequency.value = noteHz(38 + above);
			const share = mixer.own(ctx.createGain());
			share.gain.value = gain;
			string.connect(share);
			share.connect(this.filter);
			string.start();
			return string;
		});
		this.filter.connect(trembling);
		trembling.connect(this.level);
		this.level.connect(mixer.fader("end"));
		this.tremble.start();
	}

	/** Tune the strings to the key note of the place. */
	tune(tonic: number) {
		const root = 34 + ((tonic - 34) % 12);
		this.strings.forEach((string, i) => {
			string.frequency.setTargetAtTime(
				noteHz(root + STRINGS[i].above),
				this.mixer.now,
				0.2,
			);
		});
	}

	/**
	 * Ears get used to a steady threat, so it is loudest while it grows, and it
	 * comes and goes like breathing.
	 */
	advance(dt: number, fear: number, silent: boolean) {
		this.usedTo = damp(this.usedTo, fear, 0.16, dt);
		this.breath += dt;
		if (!this.mixer.awake) {
			// on a clock that stands still, a change every frame would only pile up
			return;
		}
		const near = silent ? 0 : clamp((fear - 0.2) / 0.8, 0, 1);
		const swell = 0.62 + 0.38 * Math.sin(this.breath * lerp(0.9, 2.1, near));
		const growing = clamp((fear - this.usedTo) * 1.6, 0, 1);
		const { now } = this.mixer;
		this.level.gain.setTargetAtTime(
			0.24 * (near ** 1.2 * 0.6 + growing * 0.6) * (near > 0 ? swell : 0),
			now,
			silent ? 0.05 : 0.18,
		);
		this.filter.frequency.setTargetAtTime(lerp(320, 1100, near), now, 0.2);
		this.tremble.frequency.setTargetAtTime(lerp(4.5, 9, near), now, 0.3);
	}

	stop() {
		const at = this.mixer.now + 0.35;
		for (const string of [...this.strings, this.tremble]) {
			string.stop(at);
		}
	}
}
