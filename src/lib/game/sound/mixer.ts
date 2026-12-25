import { makeRoom } from "./room";

/** keys: the player's hands. music: what goes with them. words: what comes true. end: what is behind. */
export type Fader = "keys" | "music" | "words" | "end";

const FADERS: Fader[] = ["keys", "music", "words", "end"];

/** How much of each fader the room hears. */
const ROOM_SHARE: Record<Fader, number> = {
	keys: 0.8,
	music: 0.7,
	words: 1.1,
	end: 0.9,
};

/** Loudness is clean up to the knee, then rounds off towards the ceiling. */
const KNEE = 0.62;
const CEILING = 0.84;

/** `setTargetAtTime` is 95% there after three time constants: 50 ms in all, slow enough not to click. */
const VOLUME_TIME_CONSTANT = 0.05 / 3;
const STOP_TIME_CONSTANT = 0.05;
/** By now the fade of `stop` is far below hearing, so the last nodes can go. */
const RELEASE_AFTER = 1;

/** The rounding off, for inputs from -2 to 2. */
function softLimit(): Float32Array<ArrayBuffer> {
	const curve = new Float32Array(4097);
	for (let i = 0; i < 4097; i++) {
		const input = (i / 2048 - 1) * 2;
		const size = Math.abs(input);
		curve[i] =
			Math.sign(input) *
			(size < KNEE
				? size
				: KNEE +
					(CEILING - KNEE) * Math.tanh((size - KNEE) / (CEILING - KNEE)));
	}
	return curve;
}

/**
 * Four faders and a small room, into one volume. A soft limit and not a
 * compressor, because that would delay every key by 6 ms.
 */
export class Mixer {
	private readonly faders = {} as Record<Fader, GainNode>;
	private readonly master: GainNode;
	private readonly toRoom: GainNode;
	private readonly nodes = new Set<AudioNode>();

	constructor(
		readonly ctx: BaseAudioContext,
		/** 0 to 1. */
		volume: number,
	) {
		this.master = this.own(ctx.createGain());
		this.master.gain.value = volume;
		const sum = this.own(ctx.createGain());
		sum.gain.value = 0.6;
		const limit = this.own(ctx.createWaveShaper());
		limit.curve = softLimit();
		sum.connect(limit);
		limit.connect(this.master);
		this.master.connect(ctx.destination);
		const room = this.createRoom();
		this.toRoom = this.own(ctx.createGain());
		this.toRoom.gain.value = 0.2;
		this.toRoom.connect(room);
		room.connect(sum);
		for (const name of FADERS) {
			const fader = this.own(ctx.createGain());
			fader.connect(sum);
			const share = this.own(ctx.createGain());
			share.gain.value = ROOM_SHARE[name];
			fader.connect(share);
			share.connect(this.toRoom);
			this.faders[name] = fader;
		}
	}

	private createRoom(): ConvolverNode {
		const { ctx } = this;
		const room = this.own(ctx.createConvolver());
		room.normalize = false;
		const echo = ctx.createBuffer(
			2,
			Math.floor(ctx.sampleRate * 1.5),
			ctx.sampleRate,
		);
		// a different room in each ear, for width
		echo.copyToChannel(makeRoom(ctx.sampleRate, 1.5, 5), 0);
		echo.copyToChannel(makeRoom(ctx.sampleRate, 1.5, 6), 1);
		room.buffer = echo;
		return room;
	}

	get now() {
		return this.ctx.currentTime;
	}

	/**
	 * Whether time is moving. A real context that is not running would save up
	 * every sound and play them all at once. An offline one is always drawing.
	 */
	get awake() {
		return "startRendering" in this.ctx || this.ctx.state === "running";
	}

	fader(name: Fader): AudioNode {
		return this.faders[name];
	}

	/** Take charge of a node: it is let go when the mixer closes. */
	own<T extends AudioNode>(node: T): T {
		this.nodes.add(node);
		return node;
	}

	disown(node: AudioNode) {
		node.disconnect();
		this.nodes.delete(node);
	}

	/** 0 to 1. */
	setVolume(level: number) {
		this.master.gain.setTargetAtTime(level, this.now, VOLUME_TIME_CONSTANT);
	}

	setReverb(level: number) {
		this.toRoom.gain.setTargetAtTime(level, this.now, 0.4);
	}

	/** Step one fader back for a moment, to make room. */
	duck(name: Fader, to: number, hold: number, back: number) {
		const { gain } = this.faders[name];
		const { now } = this;
		gain.cancelScheduledValues(now);
		gain.setTargetAtTime(to, now, 0.025);
		gain.setTargetAtTime(1, now + hold, back / 3);
	}

	/**
	 * Fade everything out, then let every node go. An audio node lives as long as
	 * it is connected to a running context, so each ride would leave a room behind.
	 */
	close() {
		if (!this.awake) {
			this.release();
			return;
		}
		const { ctx, now } = this;
		this.master.gain.setTargetAtTime(0, now, STOP_TIME_CONSTANT);
		// a silent source is the only clock that keeps the context's own time
		const timer = this.own(ctx.createConstantSource());
		timer.offset.value = 0;
		timer.connect(this.master);
		timer.onended = () => this.release();
		timer.start(now);
		timer.stop(now + RELEASE_AFTER);
	}

	private release() {
		for (const node of this.nodes) {
			if ("onended" in node) {
				node.onended = null;
			}
			node.disconnect();
		}
		this.nodes.clear();
	}
}
