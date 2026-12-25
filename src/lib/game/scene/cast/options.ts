import type * as THREE from "three";

export const OPTIONS: {
	/** Nightcaps, blue bows and butterflies. Turn it off and the acting does it alone. */
	dress: boolean;
	/**
	 * Called once on every body made, before it is drawn, for a scene that adds something to the materials. Set it before the first
	 * `warm`, which makes a body too: then nothing is compiled twice.
	 */
	made: ((root: THREE.Object3D) => void) | null;
} = {
	dress: true,
	made: null,
};
