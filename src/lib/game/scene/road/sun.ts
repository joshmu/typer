import * as THREE from "three";
import { SHADOW_ONLY } from "./road";

/** Half the width of the ground that shadows fall on, in metres. */
const REACH = 25;

/** The key light, and the light of the sky and the ground that fills its shadows. */
export class Sun {
	readonly light = new THREE.DirectionalLight(0xffe2bd, 2.6);
	readonly fill = new THREE.HemisphereLight(0xfff0d8, 0x2a221a, 1.15);

	/** `size` is the width of the shadow map in pixels. */
	constructor(size = 2048) {
		const { shadow } = this.light;
		this.light.castShadow = true;
		shadow.mapSize.set(size, size);
		Object.assign(shadow.camera, {
			left: -REACH,
			right: REACH,
			top: REACH * 0.72,
			bottom: -REACH * 0.72,
			near: 1,
			far: 70,
		});
		shadow.bias = -0.0007;
		shadow.normalBias = 0.035;
		shadow.radius = 2.2;
		shadow.camera.layers.enable(SHADOW_ONLY);
	}

	add(scene: THREE.Scene) {
		scene.add(this.light, this.light.target, this.fill);
	}

	/** Keep the rider in the shadow map. It moves in steps of eight whole pixels, so shadows stand still while the road moves. */
	follow(x: number, y: number, z: number) {
		const pixel = (2 * REACH) / this.light.shadow.mapSize.x;
		const snap = (v: number) => Math.round(v / (pixel * 8)) * pixel * 8;
		const targetX = snap(x + 7);
		const targetY = snap(y);
		const targetZ = snap(z - 5);
		this.light.target.position.set(targetX, targetY, targetZ);
		this.light.position.set(targetX - 16, targetY + 27, targetZ + 15);
		this.light.updateMatrixWorld();
		this.light.target.updateMatrixWorld();
	}

	/** Take both lights out of the scene and free the shadow map. */
	dispose() {
		this.light.removeFromParent();
		this.light.target.removeFromParent();
		this.fill.removeFromParent();
		this.light.dispose();
		this.fill.dispose();
	}
}
