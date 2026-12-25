import { clamp, damp, lerp, Rng } from "./util";

describe("Rng", () => {
	it("gives the same row for the same seed", () => {
		const rng = new Rng(7);
		expect([rng.next(), rng.next(), rng.next()]).toEqual([
			0.011704753153026104, 0.06195825757458806, 0.97690763277933,
		]);
	});

	it("draws once for a range", () => {
		const ranged = new Rng(3);
		const plain = new Rng(3);
		expect(ranged.range(10, 20)).toBe(10 + plain.next() * 10);
		expect(ranged.next()).toBe(plain.next());
	});
});

describe("easing", () => {
	it("clamps and blends", () => {
		expect(clamp(5, 0, 3)).toBe(3);
		expect(clamp(-1, 0, 3)).toBe(0);
		expect(lerp(2, 4, 0.25)).toBe(2.5);
	});

	it("lands in the same place however time is cut up", () => {
		const once = damp(0, 10, 4, 0.1);
		const twice = damp(damp(0, 10, 4, 0.05), 10, 4, 0.05);
		expect(twice).toBeCloseTo(once, 10);
	});
});
