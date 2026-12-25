/** The worker: is told a job, does it, and hands the shapes over. */
import { pack } from "../../made/road/shaped";
import { type Job, make } from "./making";

const post = self.postMessage as (
	message: unknown,
	give: Transferable[],
) => void;

self.onmessage = async ({ data: job }: MessageEvent<Job>) => {
	const began = performance.now();
	await make(job);
	const milliseconds = Math.round(performance.now() - began);
	const { flat, hands } = pack();
	post({ flat, milliseconds }, hands);
};
