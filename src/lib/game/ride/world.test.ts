import { describe, expect, it } from "vitest";
import { AXES, NOUNS } from "./content";
import { HOLDING } from "./holding";
import { MEETING } from "./meeting";
import { createRandom, nextInt, pick } from "./random";
import { RULES, settle, tell, thing } from "./world";

describe("the rules", () => {
	it("settle from any state", () => {
		const random = createRandom(4);
		const nouns = Object.keys(NOUNS);
		for (let i = 0; i < 8000; i++) {
			const row = Array.from({ length: 2 + nextInt(random, 4) }, () => {
				const it = thing(pick(random, nouns));
				for (const axis of AXES) {
					it[axis] = nextInt(random, 5) - 2;
				}
				return it;
			});
			expect(settle(row).length).toBeLessThan(40);
			expect(settle(row)).toEqual([]);
		}
	});

	it("have names of their own", () => {
		const ids = [...RULES, ...MEETING, ...HOLDING].map(({ id }) => id);
		expect(new Set(ids).size).toBe(ids.length);
	});
});

describe("ice is only hard while it is ice", () => {
	const iced = (noun: string) => {
		const it = thing(noun);
		tell(it, ["water", 1]);
		tell(it, ["heat", -1]);
		settle([it]);
		return it;
	};

	it("is hard when wet and frozen", () => {
		const { heat, body, water } = iced("whale");
		expect({ heat, body, water }).toEqual({ heat: -2, body: 1, water: 0 });
	});

	it("thaws next to something hot, back to what it was", () => {
		const whale = iced("whale");
		settle([thing("kettle"), whale]);
		expect(whale.heat).toBeGreaterThanOrEqual(0);
		expect(whale.body).toBe(0);
	});

	it("thaws when it is said to burn", () => {
		const wolf = iced("wolf");
		tell(wolf, ["heat", 1]);
		settle([wolf]);
		expect(wolf.body).toBe(0);
	});

	it("stays iron if it was iron before", () => {
		const kettle = iced("kettle");
		tell(kettle, ["heat", 1]);
		settle([kettle]);
		expect(kettle.body).toBe(1);
	});

	it("stays iron if that was said of the ice", () => {
		const wolf = iced("wolf");
		tell(wolf, ["body", 1]);
		tell(wolf, ["heat", 1]);
		settle([wolf]);
		expect(wolf.body).toBeGreaterThan(0);
	});
});
