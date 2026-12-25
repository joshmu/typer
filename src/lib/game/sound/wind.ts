import type { Mixer } from "./mixer";
import type { Wind as WindShape } from "./places";

const LOOP_SECONDS = 3.1;
const SEAM_SECONDS = 0.05;

/** Noise whose end fades into its start, so the loop has no seam to hear. */
function loopedNoise(ctx: BaseAudioContext): AudioBuffer {
	const { sampleRate } = ctx;
	const count = Math.floor(sampleRate * LOOP_SECONDS);
	const buffer = ctx.createBuffer(1, count, sampleRate);
	const samples = buffer.getChannelData(0);
	let state = 12345;
	for (let i = 0; i < count; i++) {
		state = (Math.imul(state, 1103515245) + 12345) | 0;
		samples[i] = state / 2147483648;
	}
	const seam = Math.floor(sampleRate * SEAM_SECONDS);
	for (let i = 0; i < seam; i++) {
		const end = count - seam + i;
		samples[end] = samples[end] * (1 - i / seam) + samples[i] * (i / seam);
	}
	return buffer;
}

/** The air of a place: one looped noise, very low, breathing slowly. */
export class Wind {
	private readonly noise: AudioBufferSourceNode;
	private readonly filter: BiquadFilterNode;
	private readonly level: GainNode;
	private readonly breath: OscillatorNode;
	private readonly breathDepth: GainNode;

	constructor(private readonly mixer: Mixer) {
		const { ctx } = mixer;
		this.noise = mixer.own(ctx.createBufferSource());
		this.noise.buffer = loopedNoise(ctx);
		this.noise.loop = true;
		this.noise.loopStart = SEAM_SECONDS;
		this.filter = mixer.own(ctx.createBiquadFilter());
		this.filter.type = "bandpass";
		this.level = mixer.own(ctx.createGain());
		this.level.gain.value = 0;
		this.breath = mixer.own(ctx.createOscillator());
		this.breathDepth = mixer.own(ctx.createGain());
		this.breathDepth.gain.value = 0;
		this.breath.connect(this.breathDepth);
		this.breathDepth.connect(this.level.gain);
		this.noise.connect(this.filter);
		this.filter.connect(this.level);
		this.level.connect(mixer.fader("music"));
		this.noise.start();
		this.breath.start();
	}

	/** Turn slowly into the wind of another place. */
	blow({ hz, q, gain, breath }: WindShape) {
		const { now } = this.mixer;
		this.filter.frequency.setTargetAtTime(hz, now, 0.5);
		this.filter.Q.setTargetAtTime(q, now, 0.5);
		this.level.gain.setTargetAtTime(gain, now, 0.8);
		this.breathDepth.gain.setTargetAtTime(gain * 0.7, now, 0.8);
		this.breath.frequency.setTargetAtTime(1 / breath, now, 0.5);
	}

	stop() {
		const at = this.mixer.now + 0.35;
		this.noise.stop(at);
		this.breath.stop(at);
	}
}
