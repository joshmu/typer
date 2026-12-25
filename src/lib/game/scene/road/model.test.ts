import { Model } from "./kit";

const tintOf = (model: Model) => model.build().getAttribute("tint");

describe("Model", () => {
	it("bevels a box with 44 triangles", () => {
		const box = new Model().box(1, 1, 1, 0xffffff).build();
		expect(box.index?.count).toBe(44 * 3);
	});

	it("turns every triangle of a box outwards", () => {
		const box = new Model(null).box(2, 1, 0.5, 0xffffff).build();
		const position = box.getAttribute("position");
		const index = box.index?.array ?? [];
		for (let i = 0; i < index.length; i += 3) {
			const [a, b, c] = [0, 1, 2].map((k) => {
				const v = index[i + k];
				return [position.getX(v), position.getY(v), position.getZ(v)];
			});
			const volume =
				a[0] * (b[1] * c[2] - b[2] * c[1]) -
				a[1] * (b[0] * c[2] - b[2] * c[0]) +
				a[2] * (b[0] * c[1] - b[1] * c[0]);
			expect(volume).toBeGreaterThan(0);
		}
	});

	it("keeps colours as written and fades to the top colour", () => {
		const tint = tintOf(new Model().slab(1, 1, 1, 0x000000, { top: 0xff8000 }));
		const colours = new Set<string>();
		for (let i = 0; i < tint.count; i++) {
			const at = i * 4;
			colours.add(Array.from(tint.array.slice(at, at + 3)).join());
		}
		expect([...colours].sort()).toEqual(["0,0,0", "255,128,0"]);
	});

	it("darkens what is near the ground, unless it glows or is in the air", () => {
		const darkest = (tint: ReturnType<typeof tintOf>) =>
			Math.min(...Array.from(tint.array).filter((_, i) => i % 4 === 3));
		const slab = (floor: number | null, glow?: number) =>
			darkest(tintOf(new Model(floor).slab(1, 1, 1, 0xffffff, { glow })));
		expect(slab(0)).toBeLessThan(200);
		expect(slab(null)).toBe(255);
		expect(slab(0, 1)).toBe(255);
	});
});
