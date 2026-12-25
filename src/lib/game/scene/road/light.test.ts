import * as THREE from "three";
import { Contacts, Dome, Halos, installLight, Sun } from "./light";

describe("installLight", () => {
	it("writes the mist and the grade, and leaves everything alone the second time", () => {
		const chunks: Record<string, string> = THREE.ShaderChunk;
		const before = { ...chunks };
		installLight();
		const once = { ...chunks };
		const changed = Object.keys(once).filter((k) => once[k] !== before[k]);
		expect(changed.sort()).toEqual([
			"fog_fragment",
			"fog_pars_fragment",
			"fog_pars_vertex",
			"fog_vertex",
			"tonemapping_pars_fragment",
		]);

		// Other code adds to the chunks after us, and that must survive too.
		chunks.fog_vertex += "// added later";
		const added = { ...chunks };
		installLight();
		expect({ ...chunks }).toEqual(added);
	});
});

describe("Sun", () => {
	it("moves its shadow in whole steps, so that shadows stand still", () => {
		const sun = new Sun(2048);
		const step = (50 / 2048) * 8;
		for (const x of [0.03, 1.7, 93.21]) {
			sun.follow(x, 0, 0);
			const steps = sun.light.target.position.x / step;
			expect(steps).toBeCloseTo(Math.round(steps), 8);
			expect(sun.light.target.position.x).toBeCloseTo(x + 7, 0);
		}
	});

	it("leaves an empty scene behind", () => {
		const scene = new THREE.Scene();
		const sun = new Sun();
		sun.add(scene);
		expect(scene.children).toHaveLength(3);
		sun.dispose();
		expect(scene.children).toHaveLength(0);
	});
});

describe.each([
	["Contacts", () => new Contacts(2)],
	["Halos", () => new Halos(2)],
])("%s", (_name, make) => {
	it("hands out each number once and takes it back", () => {
		const cards = make();
		expect([cards.take(), cards.take(), cards.take()]).toEqual([0, 1, -1]);
		cards.give(1);
		cards.give(-1);
		expect([cards.take(), cards.take()]).toEqual([1, -1]);
	});
});

describe.each([
	["Contacts", () => new Contacts(2)],
	["Dome", () => new Dome()],
	["Halos", () => new Halos(2)],
])("%s.dispose", (_name, make) => {
	it("frees the geometry and the material and leaves the scene", () => {
		const owner = make();
		const scene = new THREE.Scene().add(owner.mesh);
		const freed = vi.fn();
		owner.mesh.geometry.addEventListener("dispose", freed);
		owner.mesh.material.addEventListener("dispose", freed);
		owner.dispose();
		expect(freed).toHaveBeenCalledTimes(2);
		expect(scene.children).toHaveLength(0);
	});
});
