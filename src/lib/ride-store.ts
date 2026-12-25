import { db, type TyperDB } from "./db";
import type { RideProgress } from "./game/progress";
import type { RideRecord } from "./game/recorder";
import { within } from "./utils/deadline";

/** Rides kept key by key, the newest ones. */
export const RECORDS_KEPT = 30;

export interface RideStore {
	/** False once the browser has refused to keep something. */
	keeping(): boolean;
	progress(): Promise<RideProgress | null>;
	/** Changes what is kept. `edit` is given what is there now, which another tab
	 * may have changed, and gives back what should be. */
	change(
		edit: (was: RideProgress | null) => RideProgress,
	): Promise<RideProgress>;
	/** Keeps a ride key by key, letting the oldest go. */
	record(record: RideRecord): Promise<void>;
	/** The rides still kept, oldest first. */
	records(): Promise<RideRecord[]>;
}

const ID = "come-true";
/** Seconds. A browser that neither keeps nor refuses isn't waited for. */
const ANSWERS = 5;

/**
 * Where Come True keeps what a person has done. A browser that blocks storage,
 * or has no room, only makes it forget when the page closes: everything works
 * from memory until then, and `keeping` says so.
 */
export function createRideStore(database: TyperDB = db): RideStore {
	let kept = true;
	let held: RideProgress | null = null;
	const heldRecords: RideRecord[] = [];

	async function attempt<T>(
		work: () => Promise<T>,
		otherwise: () => T,
	): Promise<T> {
		if (!kept) return otherwise();
		try {
			return await within(ANSWERS, work(), "the storage");
		} catch (error) {
			console.warn("Come True cannot save in this browser:", error);
			kept = false;
			return otherwise();
		}
	}

	return {
		keeping: () => kept,
		async progress() {
			held = await attempt(
				async () => (await database.rideProgress.get(ID)) ?? held,
				() => held,
			);
			return held;
		},
		async change(edit) {
			// read and written in one go, so that two tabs can't cross
			const now = await attempt(
				() =>
					database.transaction("rw", database.rideProgress, async () => {
						const next = edit((await database.rideProgress.get(ID)) ?? held);
						await database.rideProgress.put(next);
						return next;
					}),
				() => edit(held),
			);
			held = now;
			return now;
		},
		async record(record) {
			const keep = () => {
				const at = heldRecords.findIndex((r) => r.began === record.began);
				if (at >= 0) heldRecords.splice(at, 1);
				heldRecords.push(record);
				heldRecords.splice(0, heldRecords.length - RECORDS_KEPT);
			};
			await attempt(
				() =>
					database.transaction("rw", database.rideRecords, async () => {
						const was = await database.rideRecords
							.where("began")
							.equals(record.began)
							.first();
						await database.rideRecords.put(
							was ? { ...record, id: was.id } : { ...record },
						);
						const extra = (await database.rideRecords.count()) - RECORDS_KEPT;
						if (extra <= 0) return;
						const oldest = await database.rideRecords
							.orderBy("began")
							.limit(extra)
							.primaryKeys();
						await database.rideRecords.bulkDelete(oldest);
					}),
				keep,
			);
		},
		records: () =>
			attempt(
				() => database.rideRecords.orderBy("began").toArray(),
				() => [...heldRecords],
			),
	};
}
