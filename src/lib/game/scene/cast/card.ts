import * as THREE from "three";
import type { Actor } from "./actor";
import { STUFFS } from "./format";
import { inPieces, inTurn } from "./frame-budget";
import { type Held, held, makeBody } from "./library";

/** The renderer that has been warmed, and the one body that stays so that three.js does not forget the shaders. */
let warmed: THREE.WebGLRenderer | null = null;
let keeper: Actor | null = null;

/** Draws one geometry at a time into a picture of a single point, which is enough for three.js to send it. */
const picture = new THREE.WebGLRenderTarget(1, 1);
const courier = new THREE.Mesh(
	new THREE.BufferGeometry(),
	new THREE.MeshBasicMaterial(),
);
courier.frustumCulled = false;
const backstage = new THREE.Scene().add(courier);
const camera = new THREE.Camera();
const nothing = courier.geometry;

/**
 * Compiles every shader once, and sends whoever has been loaded since the last time to the graphics card, a piece a frame. The shaders
 * depend on the lights and the fog, so pass the real scene, drawn to the real screen. The first call takes a while: make it before
 * play. A renderer it has not seen before is warmed from the beginning.
 */
export async function warm(
	renderer: THREE.WebGLRenderer,
	scene: THREE.Scene,
	view: THREE.Camera,
	{ budget = 4 }: { budget?: number } = {},
) {
	if (warmed !== renderer) {
		forgetCard();
		warmed = renderer;
	}
	if (!keeper && held.size) {
		const actor = await compile(renderer, scene, view);
		// another call may have got there first
		if (keeper) {
			actor.dispose();
		} else {
			keeper = actor;
		}
	}
	await inTurn(async () => {
		for (const body of held.values()) {
			if (!body.isSent) {
				body.isSent = true;
				await inPieces(send(renderer, body), budget);
			}
		}
	});
}

/**
 * Call it when the graphics card has lost everything, as when the page gets its WebGL context back. The next `warm` then compiles and
 * sends all of it again.
 */
export function forgetCard() {
	keeper?.dispose();
	keeper = null;
	for (const body of held.values()) {
		body.isSent = false;
	}
}

/** Draws one body with everything about it visible. three.js forgets a shader with the last material that wears it, so it is kept. */
async function compile(
	renderer: THREE.WebGLRenderer,
	scene: THREE.Scene,
	view: THREE.Camera,
) {
	const [noun] = held.keys();
	const actor = makeBody(noun);
	actor.set({ ...actor.now, heat: -1, noise: -1, water: 1 }, true);
	actor.root.position.y = -500;
	scene.add(actor.root);
	actor.root.traverse((node) => {
		node.visible = true;
	});
	await renderer.compileAsync(scene, view);
	// one point of the real screen: for a render target three.js would compile a different set
	const scissor = renderer.getScissor(new THREE.Vector4());
	const hadScissor = renderer.getScissorTest();
	renderer.setScissorTest(true);
	renderer.setScissor(0, 0, 1, 1);
	renderer.render(scene, view);
	renderer.setScissor(scissor);
	renderer.setScissorTest(hadScissor);
	actor.retire();
	return actor;
}

function* send(
	renderer: THREE.WebGLRenderer,
	{ baked, shapes }: Held,
): Generator<void, void> {
	const all = [
		...STUFFS.map((stuff) => baked.skins[stuff].geometry),
		baked.ice,
		shapes.geometry,
	];
	for (const geometry of all) {
		courier.geometry = geometry;
		const { start, count } = geometry.drawRange;
		const target = renderer.getRenderTarget();
		const { autoUpdate } = renderer.shadowMap;
		renderer.shadowMap.autoUpdate = false;
		geometry.setDrawRange(0, 3);
		renderer.setRenderTarget(picture);
		renderer.render(backstage, camera);
		renderer.setRenderTarget(target);
		renderer.shadowMap.autoUpdate = autoUpdate;
		geometry.setDrawRange(start, count);
		yield;
	}
	courier.geometry = nothing;
}
