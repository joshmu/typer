/** Pictures of a recorded ride at given seconds, as a player would see them. */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { install } from "./in-page.mjs";
import { FLASH, STANDS } from "./limits.mjs";
import { FRAMES_A_SECOND, openReplay, stepTo } from "./replay.mjs";

const WHO = ["rider", "pursuer", "ahead"];

/**
 * `times` are `{ name, second }`. With `shapes` there is also `<name>-shapes`,
 * the rider, the pursuer and the thing ahead in black on white. Gives back the
 * files it wrote.
 */
export async function takeStills({
	url,
	recording,
	folder,
	times,
	calm,
	shapes = false,
}) {
	if (!times.length) return [];
	const { page, close } = await openReplay({ url, recording, calm });
	const files = [];
	try {
		if (shapes) await page.evaluate(install, { flash: FLASH, stands: STANDS });
		const inOrder = times.toSorted((a, b) => a.second - b.second);
		for (const { name, second } of inOrder) {
			await stepTo(page, Math.round(second * FRAMES_A_SECOND));
			const file = join(folder, `${name}.jpg`);
			await page.screenshot({ path: file, type: "jpeg", quality: 92 });
			files.push(file);
			if (!shapes) continue;
			const black = await page.evaluate((who) => __look.shapes(who), WHO);
			const blackFile = join(folder, `${name}-shapes.png`);
			writeFileSync(blackFile, Buffer.from(black, "base64"));
			files.push(blackFile);
		}
		return files;
	} finally {
		await close();
	}
}
