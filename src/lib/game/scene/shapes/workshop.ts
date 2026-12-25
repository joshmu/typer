/** Has shapes made beside the page, so that the page never waits for one. */
import { unpack } from "../../made/road/shaped";
import type { Made } from "./maker";
import Maker from "./maker?worker";
import { fetchFor, type Job, make } from "./making";

/** One processor is left to the page. */
const MOST = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));

/** A job is a second or two of work. A worker that says nothing for this long,
 * even on a very busy machine, is not coming back: the system took it, or it
 * hangs. */
const SILENT_MS = 25_000;
const HEARD_MS = 1000;

interface Order {
	job: Job;
	done: () => void;
	failed: (error: unknown) => void;
}
const asked = new Map<Job, Promise<void>>();
const line: Order[] = [];
const idle: Worker[] = [];
let hired = 0;
/** A worker failed or could not be had, so the rest is made in the page. */
let alone = typeof Worker === "undefined";

/** Has a thing's shapes made and its code fetched, if nobody has asked for it
 * before. `soon` puts it before everything else that is waiting. */
export function want(job: Job, soon = false): Promise<void> {
	const at = soon ? line.findIndex((order) => order.job === job) : -1;
	if (at > 0) line.unshift(...line.splice(at, 1));
	let promise = asked.get(job);
	if (!promise) {
		const shaped = new Promise<void>((done, failed) => {
			line[soon ? "unshift" : "push"]({ job, done, failed });
		});
		promise = Promise.all([shaped, fetchFor(job)]).then(() => {});
		asked.set(job, promise);
		// whoever asks again after it has failed gets another try
		promise.catch(() => asked.delete(job));
		handOut();
	}
	return promise;
}

function handOut() {
	while (line.length) {
		const worker = idle.pop() ?? hire();
		if (!worker) {
			if (hired) return;
			makeHere(line.shift() as Order);
			continue;
		}
		give(worker, line.shift() as Order);
	}
	void letGo();
}

function hire(): Worker | undefined {
	if (alone || hired === MOST) return undefined;
	try {
		const worker = new Maker();
		hired++;
		return worker;
	} catch {
		alone = true;
		return undefined;
	}
}

function give(worker: Worker, order: Order) {
	/** Whatever is wrong with the worker, the page can do its work. */
	const giveUp = () => {
		clearTimeout(silent);
		worker.onmessage = worker.onerror = null;
		worker.terminate();
		hired--;
		alone = true;
		makeHere(order);
		handOut();
	};
	// a page that stood still itself hears an answer that is there already first
	let silent = setTimeout(() => {
		silent = setTimeout(giveUp, HEARD_MS);
	}, SILENT_MS);
	worker.onmessage = ({ data }: MessageEvent<Made | null>) => {
		clearTimeout(silent);
		if (!data) {
			// a file didn't come, perhaps: that is no fault of the worker's
			idle.push(worker);
			makeHere(order);
			return handOut();
		}
		unpack(data.flat);
		// for whoever measures how the page opens
		const end = performance.now();
		performance.measure(order.job, { start: end - data.milliseconds, end });
		idle.push(worker);
		order.done();
		handOut();
	};
	worker.onerror = (event) => {
		event.preventDefault();
		giveUp();
	};
	worker.postMessage(order.job);
}

const makeHere = ({ job, done, failed }: Order) =>
	void make(job).then(done, failed);

/** Workers that have nothing left to do give their memory back. */
async function letGo() {
	await Promise.allSettled(asked.values());
	if (line.length || idle.length !== hired) return;
	for (const worker of idle.splice(0)) worker.terminate();
	hired = 0;
}
