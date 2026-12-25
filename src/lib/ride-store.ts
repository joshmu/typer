import { db, type TyperDB } from "./db";
import {
	addRide,
	PROGRESS_VERSION,
	type RideProgress,
	readProgress,
} from "./game/progress";
import type { RideRecord } from "./game/recorder";
import type { FriendPage, Saved, Setup } from "./game/ride/ride";

/** Rides kept key by key, the newest ones. */
export const RECORDS_KEPT = 30;

export interface FinishedRide {
	/** What the ride began from, and what it ended with. */
	before: Saved;
	after: Saved;
	friend?: FriendPage;
}

export interface RideStore {
	/** False once the browser has refused to keep something. */
	keeping(): boolean;
	progress(): Promise<RideProgress | null>;
	/** Adds a ride that has ended, and gives back all that is known now. */
	finish(ride: FinishedRide): Promise<RideProgress>;
	/** Remembers the ride chosen on the last page until it begins. */
	setNext(next: Setup | undefined): Promise<void>;
	/** Keeps a ride key by key, letting the oldest go. */
	record(record: RideRecord): Promise<void>;
	/** The rides still kept, oldest first. */
	records(): Promise<RideRecord[]>;
}

const ID = "come-true";

/**
 * Where Come True keeps what a person has done. A browser that blocks storage,
 * or has no room, only makes it forget when the page closes: everything works
 * from memory until then, and `keeping` says so.
 */
export function createRideStore(
	empty: () => Saved,
	database: TyperDB = db,
): RideStore {
	let kept = true;
	let held: RideProgress | null = null;
	const heldRecords: RideRecord[] = [];

	async function attempt<T>(
		work: () => Promise<T>,
		otherwise: () => T,
	): Promise<T> {
		if (!kept) return otherwise();
		try {
			return await work();
		} catch (error) {
			console.warn("Come True cannot save in this browser:", error);
			kept = false;
			return otherwise();
		}
	}

	/** Reads, changes and writes the one row, so that two tabs can't cross. */
	async function change(
		edit: (was: RideProgress) => RideProgress,
	): Promise<RideProgress> {
		const fresh = (): RideProgress => ({
			id: ID,
			version: PROGRESS_VERSION,
			saved: empty(),
		});
		held = await attempt(
			() =>
				database.transaction("rw", database.rideProgress, async () => {
					const row = await database.rideProgress.get(ID);
					// A newer build has been here. Play on, and leave its row alone.
					if (row && !readProgress(row)) return edit(held ?? fresh());
					const next = edit(readProgress(row) ?? held ?? fresh());
					await database.rideProgress.put(next);
					return next;
				}),
			() => edit(held ?? fresh()),
		);
		return held;
	}

	return {
		keeping: () => kept,
		async progress() {
			held = await attempt(
				async () => readProgress(await database.rideProgress.get(ID)) ?? held,
				() => held,
			);
			return held;
		},
		finish: ({ before, after, friend }) =>
			change((was) => ({
				...was,
				saved: addRide(was.saved, before, after),
				...(friend ? { friend } : {}),
				next: undefined,
			})),
		async setNext(next) {
			await change((was) => ({ ...was, next }));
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
