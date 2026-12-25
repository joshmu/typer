/**
 * For tests: an audio context that makes no sound, and writes down what it is
 * asked to do. Time only moves when a test moves it.
 */

/** Something that was put on the clock. */
export interface Scheduled {
	/** The clock when it was asked for, and the time it was asked for. */
	askedAt: number;
	at: number;
	what: string;
}

export class FakeParam {
	readonly changes: { target: number; at: number; timeConstant: number }[] = [];
	value = 0;

	constructor(
		private readonly ctx: FakeAudioContext,
		private readonly name: string,
	) {}

	setTargetAtTime(target: number, at: number, timeConstant: number) {
		this.changes.push({ target, at, timeConstant });
		this.ctx.schedule(at, `${this.name} to ${target} over ${timeConstant}`);
	}

	cancelScheduledValues(at: number) {
		this.ctx.schedule(at, `${this.name} cancelled`);
	}
}

export class FakeNode {
	readonly inputs = new Set<FakeNode>();
	private readonly outputs = new Set<FakeNode>();

	constructor(
		protected readonly ctx: FakeAudioContext,
		readonly kind: string,
	) {}

	connect(to: FakeNode | FakeParam) {
		if (to instanceof FakeNode) {
			this.outputs.add(to);
			to.inputs.add(this);
		}
	}

	disconnect() {
		for (const output of this.outputs) {
			output.inputs.delete(this);
		}
		this.outputs.clear();
	}

	get isConnected() {
		return this.outputs.size > 0;
	}
}

export class FakeGain extends FakeNode {
	readonly gain = new FakeParam(this.ctx, "gain");

	constructor(ctx: FakeAudioContext) {
		super(ctx, "gain");
		this.gain.value = 1;
	}
}

class FakeFilter extends FakeNode {
	readonly frequency = new FakeParam(this.ctx, "filter");
	readonly Q = new FakeParam(this.ctx, "Q");
	type = "";
}

class FakePanner extends FakeNode {
	readonly pan = new FakeParam(this.ctx, "pan");
}

class FakeBuffer {
	private readonly channels: Float32Array[];

	constructor(
		channels: number,
		readonly length: number,
		readonly sampleRate: number,
	) {
		this.channels = Array.from(
			{ length: channels },
			() => new Float32Array(length),
		);
	}

	get duration() {
		return this.length / this.sampleRate;
	}

	getChannelData(channel: number) {
		return this.channels[channel];
	}

	copyToChannel(samples: Float32Array, channel: number) {
		this.channels[channel].set(samples);
	}
}

/** Anything that starts, stops and says when it has ended. */
export class FakeSource extends FakeNode {
	readonly offset = new FakeParam(this.ctx, "offset");
	readonly frequency = new FakeParam(this.ctx, "pitch");
	readonly playbackRate = new FakeParam(this.ctx, "rate");
	buffer: FakeBuffer | null = null;
	loop = false;
	loopStart = 0;
	type = "";
	onended: (() => void) | null = null;
	startsAt = Number.POSITIVE_INFINITY;
	private stopsAt = Number.POSITIVE_INFINITY;
	private ended = false;

	start(at = this.ctx.currentTime) {
		this.startsAt = at;
		const length = this.buffer?.length ?? 0;
		this.ctx.schedule(
			at,
			`${this.kind} of ${length} starts at rate ${this.playbackRate.value}`,
		);
	}

	stop(at = this.ctx.currentTime) {
		this.stopsAt = at;
		this.ctx.schedule(at, `${this.kind} stops`);
	}

	get endsAt() {
		const runsOut =
			this.buffer && !this.loop
				? this.startsAt + this.buffer.duration / this.playbackRate.value
				: Number.POSITIVE_INFINITY;
		return Math.min(this.stopsAt, runsOut);
	}

	/** Started, and neither finished nor stopped. */
	get isRunning() {
		return !this.ended && this.startsAt !== Number.POSITIVE_INFINITY;
	}

	finish() {
		this.ended = true;
		this.onended?.();
	}
}

export class FakeAudioContext {
	// low, so that drawing every sound stays quick
	readonly sampleRate = 8000;
	readonly nodes: FakeNode[] = [];
	readonly scheduled: Scheduled[] = [];
	readonly destination = new FakeNode(this, "destination");
	currentTime = 0;
	state: AudioContextState = "running";

	/** The context as the code under test takes it. */
	get asContext() {
		return this as unknown as BaseAudioContext;
	}

	/** Every source that was made, in order. */
	get sources() {
		return this.nodes.filter((node) => node instanceof FakeSource);
	}

	/** Notes and textures: sources that play a buffer once. */
	get voices() {
		return this.sources.filter((source) => source.buffer && !source.loop);
	}

	get runningSources() {
		return this.sources.filter((source) => source.isRunning);
	}

	get connectedNodes() {
		return this.nodes.filter((node) => node.isConnected);
	}

	/** Move the clock, ending what ends on the way. */
	advanceTo(time: number) {
		const ending = this.runningSources
			.filter((source) => source.endsAt <= time)
			.sort((a, b) => a.endsAt - b.endsAt);
		for (const source of ending) {
			this.currentTime = Math.max(this.currentTime, source.endsAt);
			source.finish();
		}
		this.currentTime = time;
	}

	schedule(at: number, what: string) {
		this.scheduled.push({ askedAt: this.currentTime, at, what });
	}

	createGain = () => this.add(new FakeGain(this));
	createStereoPanner = () => this.add(new FakePanner(this, "panner"));
	createBiquadFilter = () => this.add(new FakeFilter(this, "filter"));
	createConvolver = () => this.add(new FakeNode(this, "convolver"));
	createWaveShaper = () => this.add(new FakeNode(this, "shaper"));
	createOscillator = () => this.add(new FakeSource(this, "oscillator"));
	createConstantSource = () => this.add(new FakeSource(this, "constant"));
	createBuffer = (channels: number, length: number, sampleRate: number) =>
		new FakeBuffer(channels, length, sampleRate);

	createBufferSource = () => {
		const source = this.add(new FakeSource(this, "buffer"));
		source.playbackRate.value = 1;
		return source;
	};

	private add<T extends FakeNode>(node: T): T {
		this.nodes.push(node);
		return node;
	}
}
