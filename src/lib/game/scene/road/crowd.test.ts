import * as THREE from "three";
import { Crowd, disposePropMaterials } from "./kit";

const crowdOf = (max: number) => new Crowd(new THREE.BoxGeometry(), max, false);
const stand = (crowd: Crowd, slot: number, own = 0.5) =>
	crowd.put(slot, slot, 0, 0, [1, 1, 1], 0, own);
/** The x of everything drawn. `stand` puts slot n at x = n. */
const drawn = (crowd: Crowd) =>
	Array.from(
		{ length: crowd.mesh.count },
		(_, seat) => crowd.mesh.instanceMatrix.array[seat * 16 + 12],
	).sort((a, b) => a - b);

describe("Crowd", () => {
	it("draws exactly the ones that stand", () => {
		const crowd = crowdOf(8);
		expect(crowd.mesh.visible).toBe(false);
		for (const slot of [0, 1, 2, 3, 4]) {
			stand(crowd, slot, slot / 5);
		}
		crowd.hide(1);
		crowd.hide(4);
		crowd.hide(4);
		expect(drawn(crowd)).toEqual([0, 2, 3]);
		stand(crowd, 1);
		expect(drawn(crowd)).toEqual([0, 1, 2, 3]);
	});

	it("moves the one already in a slot", () => {
		const crowd = crowdOf(4);
		stand(crowd, 0);
		crowd.put(0, 9, 0, 0, [1, 1, 1], 0, 0.5);
		expect(drawn(crowd)).toEqual([9]);
	});

	it("thins out what is drawn, not what stands", () => {
		const crowd = crowdOf(10);
		for (let slot = 0; slot < 10; slot++) {
			stand(crowd, slot);
		}
		crowd.thin = 0.35;
		expect(crowd.mesh.count).toBe(4);
		expect(crowd.live).toBe(10);
	});

	it("shows an empty crowd for warming up, then hides it again", () => {
		const crowd = crowdOf(4);
		crowd.show(true);
		expect([crowd.mesh.visible, crowd.mesh.count]).toEqual([true, 1]);
		crowd.show(false);
		expect([crowd.mesh.visible, crowd.mesh.count]).toEqual([false, 0]);
	});

	it("shares its materials until they are disposed, then makes new ones", () => {
		const first = crowdOf(1).mesh;
		expect(crowdOf(1).mesh.material).toBe(first.material);
		const freed = vi.fn();
		(first.material as THREE.Material).addEventListener("dispose", freed);
		first.customDepthMaterial?.addEventListener("dispose", freed);
		disposePropMaterials();
		disposePropMaterials();
		expect(freed).toHaveBeenCalledTimes(2);
		expect(crowdOf(1).mesh.material).not.toBe(first.material);
	});
});
