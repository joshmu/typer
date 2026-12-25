import { describe, expect, it } from "vitest";
import type { State } from "../../contract";
import { Hearing } from "./hearing";
import { moodShares, stuffOf, weigh } from "./weights";

const PLAIN: State = {
	size: 0,
	heat: 0,
	noise: 0,
	heart: 0,
	body: 0,
	water: 0,
};
const sum = (shares: Record<string, number>) =>
	Object.values(shares).reduce((total, share) => total + share, 0);

describe("what a body shows of its state", () => {
	it("is nothing at all of what it is by nature", () => {
		const whale = { ...PLAIN, size: 2, water: 1 };
		const { huge, tiny } = weigh(whale, whale);
		expect([huge, tiny]).toEqual([0, 0]);
	});

	it("goes further when a word is said twice", () => {
		expect(weigh({ ...PLAIN, noise: 1 }, PLAIN)).toMatchObject({
			loud: 1,
			loud2: 0,
		});
		expect(weigh({ ...PLAIN, noise: 2 }, PLAIN)).toMatchObject({
			loud: 1,
			loud2: 1,
		});
	});

	it("is shared out among its moods, and comes to one", () => {
		const nature = { natural: PLAIN };
		const weights = weigh({ ...PLAIN, noise: 1, heart: -1 }, PLAIN);
		const shares = moodShares(weights, nature, 0);
		expect(sum(shares)).toBeCloseTo(1);
		expect(shares.idle).toBe(0);
		expect(shares.hungry).toBeGreaterThan(shares.loud);
		expect(moodShares(weigh(PLAIN, PLAIN), nature, 0).idle).toBe(1);
	});
});

describe("what a body hears", () => {
	it("looks wet and frozen as itself in a block of ice, and not as iron", () => {
		const hearing = new Hearing(PLAIN);
		hearing.hear({ ...PLAIN, water: 1 });
		hearing.hear({ ...PLAIN, heat: -2, body: 1 });
		expect(stuffOf(hearing.target)).toBe("flesh");
		expect(hearing.target.ice).toBe(1);
	});

	it("is iron when that is what was said", () => {
		const hearing = new Hearing(PLAIN);
		hearing.hear({ ...PLAIN, body: 1 });
		expect(stuffOf(hearing.target)).toBe("iron");
	});

	it("still shows that it heard a word that could not change it", () => {
		const bee = { ...PLAIN, size: -2 };
		const hearing = new Hearing(bee);
		const before = hearing.sizeIn(bee, 1);
		const heard = hearing.hear(bee, "size");
		expect(heard).toMatchObject({ isAgain: true, isChanged: false });
		expect(hearing.sizeIn(bee, 1)).toBeLessThan(before);
		hearing.hear({ ...bee, size: -1 });
		hearing.hear(bee);
		expect(hearing.sizeIn(bee, 1)).toBe(before);
	});
});
