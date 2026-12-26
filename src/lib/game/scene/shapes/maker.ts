/** The worker: is told a job, does it, and hands the shapes over. */
import { pack } from "../../made/road/shaped";
import { type Job, make } from "./making";

export interface Made {
	flat: ReturnType<typeof pack>["flat"];
	milliseconds: number;
}

/** Null when it could not be done here. An error in work that is waited for
 * reaches nobody outside a worker by itself. */
const post = self.postMessage as (
	message: Made | null,
	give?: Transferable[],
) => void;

self.onmessage = async ({ data: job }: MessageEvent<Job>) => {
	const began = performance.now();
	try {
		await make(job);
	} catch {
		return post(null);
	}
	const milliseconds = Math.round(performance.now() - began);
	const { flat, hands } = pack();
	post({ flat, milliseconds }, hands);
};
