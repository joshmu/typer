import * as THREE from "three";

/** Everything the shader of a body is told. A state is a number here and never another material. */
export interface SkinUniforms {
	/** Its own clock, in seconds. */
	uTime: { value: number };
	/** What it is made of: paper, iron, ice, wet. Each 0 to 1. */
	uStuff: { value: THREE.Vector4 };
	/** What is happening to it: burning, melted, burnt away, each 0 to 1; and seconds since it broke apart, or -1. */
	uFate: { value: THREE.Vector4 };
	/** While one skin takes over from another: how far along the body the change is, which side of that to show (0: both), and its glow. */
	uWipe: { value: THREE.Vector3 };
	uMiddle: { value: THREE.Vector3 };
	/** How tall it is at rest, in the file's units. */
	uHeight: { value: number };
	/** One unit of the file in the world, so that patterns do not grow with the body. */
	uUnit: { value: number };
	/** A hole torn through it along the road: height of its middle, half its width, half its height, and how far it is turned. */
	uTear: { value: THREE.Vector4 };
	/** Torn in two along its length: how far the halves have fallen open, 0 to 1. */
	uSplit: { value: number };
	uLoud: { value: number };
	/** Up to 1 the eyes redden, and up to 2 they glow. */
	uAngry: { value: number };
	uAsleep: { value: number };
	uKind: { value: number };
	/** A word said twice: ice, fire, water, paper. */
	uTwice: { value: THREE.Vector4 };
	/** Dry, drier still, and gone out, for something hot by nature that no longer is. */
	uDryness: { value: THREE.Vector3 };
	/** The middle of its face and how big that is. Ice is clear there. */
	uFace: { value: THREE.Vector4 };
}

/**
 * The uniforms of one body. Given those of another skin on the same body, shares all of them but what the skin is made of and how much
 * of it to show.
 */
export const skinUniforms = (shared?: SkinUniforms): SkinUniforms => ({
	...(shared ?? {
		uTime: { value: 0 },
		uFate: { value: new THREE.Vector4(0, 0, 0, -1) },
		uMiddle: { value: new THREE.Vector3(0, 1, 0) },
		uHeight: { value: 2 },
		uUnit: { value: 1 },
		uTear: { value: new THREE.Vector4() },
		uSplit: { value: 0 },
		uLoud: { value: 0 },
		uAngry: { value: 0 },
		uAsleep: { value: 0 },
		uKind: { value: 0 },
		uTwice: { value: new THREE.Vector4() },
		uDryness: { value: new THREE.Vector3() },
		uFace: { value: new THREE.Vector4(0, 1, 0, 0.5) },
	}),
	uStuff: { value: new THREE.Vector4() },
	uWipe: { value: new THREE.Vector3() },
});
