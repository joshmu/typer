import type { Page } from "@/lib/come-true/made/rules/ride";
import type { RideRecord } from "@/lib/come-true/recorder";

/** The ride behind a page, key by key, if it is recent enough to be kept. */
export function recordOf(
	page: Page,
	records: readonly RideRecord[],
): RideRecord | undefined {
	return records.findLast(
		(record) =>
			record.seed === page.seed && record.sentence === page.text.join("\n\n"),
	);
}

export async function copyRecord(record: RideRecord): Promise<string> {
	try {
		await navigator.clipboard.writeText(JSON.stringify(record));
		return "copied";
	} catch {
		return saveRecords([record]);
	}
}

export function saveRecords(records: readonly RideRecord[]): string {
	const text = JSON.stringify(records, null, "\t");
	const url = URL.createObjectURL(
		new Blob([text], { type: "application/json" }),
	);
	const link = document.createElement("a");
	link.href = url;
	link.download = `come-true-rides-${new Date().toISOString().slice(0, 10)}.json`;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
	return "saved";
}
