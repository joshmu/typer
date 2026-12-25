import { Rng } from "../util";
import { Model } from "./kit";
import { type Kind, PLACES, type PlaceId, spot } from "./places";

const kindOf = (place: PlaceId, name: string) =>
	PLACES[place].kinds.find((kind) => kind.name === name) as Kind;

const EVERY_KIND = Object.values(PLACES).flatMap((place) =>
	place.kinds.map((kind) => [`${place.id}: ${kind.name}`, kind] as const),
);

// These numbers are the country players already know. If one changes, every prop after it has moved.
describe("spot", () => {
	it.each([
		{
			place: "field",
			name: "barley",
			n: 12,
			seed: 1,
			x: 2.421348422018811,
			z: -3.414499322255142,
			size: 1.010978815983981,
			yaw: 0.4683778982143849,
			air: 0,
			own: 0.281103502959013,
		},
		{
			place: "field",
			name: "fence",
			n: -3,
			seed: 2,
			x: -13.2,
			z: -9.232499843230471,
			size: 1,
			yaw: 0.0037955157458782196,
			air: 0,
			own: 0.8752879470121115,
		},
		{
			place: "library",
			name: "pages",
			n: 4,
			seed: 3,
			x: 9.625478146245703,
			z: -7.618594568222761,
			size: 1.000905705941841,
			yaw: 4.794104254691005,
			air: 5.81638096650131,
			own: 0.48672957462258637,
		},
		{
			place: "harbour",
			name: "crane",
			n: 1,
			seed: 4,
			x: 55.59003062855452,
			z: -28.33218351751566,
			size: 1.7886671603657305,
			yaw: -0.2894024815177545,
			air: 0,
			own: 0.5084968542214483,
		},
	] as const)("puts $name $n of seed $seed where it always was", (golden) => {
		const { place, name, n, seed, ...numbers } = golden;
		const found = spot(kindOf(place, name), n, new Rng(seed));
		for (const [key, value] of Object.entries(numbers)) {
			expect(found[key as keyof typeof numbers], key).toBeCloseTo(value, 10);
		}
		expect(found.tall).toBe(1);
		expect(found.here).toBe(true);
	});

	it("draws the same number of times whether or not a yaw is given", () => {
		const free = new Rng(9);
		const turned = new Rng(9);
		const kind = kindOf("harbour", "piles");
		spot(kind, 0, free);
		spot({ ...kind, yaw: undefined }, 0, turned);
		expect(free.next()).toBe(turned.next());
	});

	it("leaves out about as many as the chance says", () => {
		const fence = kindOf("field", "fence");
		const rng = new Rng(1);
		const standing = Array.from({ length: 2000 }, (_, n) =>
			spot(fence, n, rng),
		).filter((found) => found.here).length;
		expect(standing / 2000).toBeCloseTo(0.72, 1);
	});
});

describe("land", () => {
	it.each([
		["field", 12.5, -9, -3.040524071200067, 13674073, [1, 0, 0, 0]],
		["library", -40, -18, -3.1052311359240665, 14272415, [0, 1, 0, 0]],
		["library", 3, 5, -3.8255013531206963, 12561284, [0, 1, 0, 0]],
		["harbour", 20, -10, -3.62, 4811359, [0, 0, 1, 0]],
		["harbour", 8, -80, 2.6621896480530127, 7043678, [0, 0, 0, 0]],
	] as const)(
		"of the %s at %d, %d is as it was",
		(id, x, z, y, colour, marks) => {
			const land = PLACES[id].land(x, z, z);
			expect(land.y).toBeCloseTo(y, 10);
			expect(land.colour).toBe(colour);
			expect(land.marks).toEqual(marks);
		},
	);
});

describe("models", () => {
	it.each(EVERY_KIND)("%s builds into sound geometry", (_name, kind) => {
		const model = new Model(kind.floor === undefined ? 0 : kind.floor);
		kind.model(model);
		const geometry = model.build();
		const position = geometry.getAttribute("position");
		const index = Array.from(geometry.index?.array ?? []);
		// Indices are 16 bits wide.
		expect(position.count).toBeLessThan(65536);
		expect(Math.max(...index)).toBe(position.count - 1);
		expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
	});
});
