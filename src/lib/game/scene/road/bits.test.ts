import * as THREE from "three";
import { Bits } from "./bits";

const HERE = new THREE.Vector3(1, 2, 3);
const row = (bits: Bits, name: string, chip: number) =>
	Array.from(
		bits.mesh.geometry.getAttribute(name).array.slice(chip * 4, chip * 4 + 4),
	);

describe("Bits", () => {
	it("is in the picture only while a burst is flying", () => {
		const bits = new Bits(8);
		bits.update(0.1);
		expect(bits.mesh.visible).toBe(false);
		bits.burst(HERE, 0xffffff, 3);
		bits.update(1.3);
		expect(bits.mesh.visible).toBe(true);
		bits.update(0.2);
		expect(bits.mesh.visible).toBe(false);
	});

	it("uses the oldest chips again when it runs out", () => {
		const bits = new Bits(4);
		bits.burst(HERE, 0xffffff, 3);
		bits.update(1);
		bits.burst(HERE, 0xffffff, 2);
		const thrownAt = [0, 1, 2, 3].map((chip) => row(bits, "from", chip)[3]);
		expect(thrownAt).toEqual([1, 0, 0, 1]);
	});

	it("lands on the floor it is given, or a little below the throw", () => {
		const onFloor = new Bits(1, (x, z) => x + z);
		onFloor.burst(HERE, 0xffffff, 1);
		expect(row(onFloor, "fly", 0)[3]).toBeCloseTo(4.08, 5);
		const without = new Bits(1);
		without.burst(HERE, 0xffffff, 1);
		expect(row(without, "fly", 0)[3]).toBeCloseTo(-0.92, 5);
	});
});
