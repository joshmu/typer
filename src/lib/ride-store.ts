import { db, type TyperDB } from "./db";
import type { RideProgress } from "./game/progress";
import type { RideRecord } from "./game/recorder";
import { within } from "./utils/deadline";

/** Rides kept key by key, the newest ones. */
export const RECORDS_KEPT = 30;

type Edit = (was: RideProgress | null) => RideProgress;

export interface RideStore {
	/** False while the browser refuses to keep anything. */
	keeping(): boolean;
	progress(): Promise<RideProgress | null>;
	/** Changes what is kept. `edit` is given what is there now, which another tab
	 * may have changed, and gives back what should be. */
	change(edit: Edit): Promise<RideProgress>;
	/** Keeps a ride key by key, letting the oldest go. */
	record(record: RideRecord): Promise<void>;
	/** The rides still kept, oldest first. */
	records(): Promise<RideRecord[]>;
}

/** The game's first name. Rows already kept are found by it, so it stays. */
const ID = "come-true";
/** Seconds. A browser that neither keeps nor refuses isn't waited for, and
 * hardly at all once it has failed. */
const ANSWERS = 5;
const ANSWERS_AGAIN = 1;

/**
 * Where Full Stop keeps what a person has done. A browser that blocks storage,
 * or has no room, only makes it forget when the page closes: everything works
 * from memory until then, and `keeping` says so. It can also have been one bad
 * moment, so whatever is written next is tried again, with what was missed.
 */
export function createRideStore(database: TyperDB = db): RideStore {
	let kept = true;
	let held: RideProgress | null = null;
	/** What was changed and not kept, oldest first. It is done again on what the
	 * browser has, which can be more than was ever read. */
	const missed: Edit[] = [];
	let turn: Promise<unknown> = Promise.resolve();
	/** Rides that were not kept, oldest first. */
	const heldRecords: RideRecord[] = [];

	async function attempt<T>(
		work: (inTime: () => void) => Promise<T>,
		otherwise: () => T,
	): Promise<T> {
		let isLate = false;
		const inTime = () => {
			// it has been given up, and is going to be done again
			if (isLate) throw new Error("the storage answered too late");
		};
		try {
			const seconds = kept ? ANSWERS : ANSWERS_AGAIN;
			const done = await within(seconds, work(inTime), "the storage");
			kept = true;
			return done;
		} catch (error) {
			isLate = true;
			if (kept) console.warn("Full Stop cannot save in this browser:", error);
			kept = false;
			return otherwise();
		}
	}
	/** Reading proves nothing about writing, so it waits for the next write. */
	const read = async <T>(work: () => Promise<T>, otherwise: () => T) =>
		kept ? attempt(work, otherwise) : otherwise();

	async function put(record: RideRecord) {
		const was = await database.rideRecords
			.where("began")
			.equals(record.began)
			.first();
		await database.rideRecords.put(
			was ? { ...record, id: was.id } : { ...record },
		);
	}

	async function change(edit: Edit) {
		// read and written in one go, so that two tabs can't cross
		const again = [...missed];
		const now = await attempt(
			(inTime) =>
				database.transaction("rw", database.rideProgress, async () => {
					const stored = await database.rideProgress.get(ID);
					let was = stored ?? (again.length ? null : held);
					for (const one of again) was = one(was);
					const next = edit(was);
					inTime();
					await database.rideProgress.put(next);
					return next;
				}),
			() => null,
		);
		if (now) missed.splice(0, again.length);
		else missed.push(edit);
		held = now ?? edit(held);
		return held;
	}

	return {
		keeping: () => kept && !missed.length,
		async progress() {
			if (missed.length) return held;
			held = await read(
				async () => (await database.rideProgress.get(ID)) ?? held,
				() => held,
			);
			return held;
		},
		change(edit) {
			// one after another, so that what was missed is done again only once
			const now = turn.then(() => change(edit));
			turn = now.catch(() => {});
			return now;
		},
		async record(record) {
			const at = heldRecords.findIndex((r) => r.began === record.began);
			if (at >= 0) heldRecords.splice(at, 1);
			heldRecords.push(record);
			const extra = heldRecords.length - RECORDS_KEPT;
			if (extra > 0) heldRecords.splice(0, extra);
			const writing = [...heldRecords];
			const isWritten = await attempt(
				() =>
					database.transaction("rw", database.rideRecords, async () => {
						for (const one of writing) await put(one);
						const extra = (await database.rideRecords.count()) - RECORDS_KEPT;
						if (extra <= 0) return true;
						const oldest = await database.rideRecords
							.orderBy("began")
							.limit(extra)
							.primaryKeys();
						await database.rideRecords.bulkDelete(oldest);
						return true;
					}),
				() => false,
			);
			if (!isWritten) return;
			for (const one of writing) {
				const index = heldRecords.indexOf(one);
				if (index >= 0) heldRecords.splice(index, 1);
			}
		},
		records: () =>
			read(
				() => database.rideRecords.orderBy("began").toArray(),
				() => [...heldRecords],
			),
	};
}
