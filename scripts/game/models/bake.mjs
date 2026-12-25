/**
 * node scripts/game/models/bake.mjs wolf
 *
 * build/wolf.glb -> public/game/cast/wolf.body
 *
 * Turns the model that Blender wrote into what the game loads. Everything that can be worked out ahead of time is worked out here, so
 * that the first use of a body costs a few milliseconds. `src/lib/game/scene/cast/format.ts` reads the result.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { spreadOver } from "./bake/anchors.mjs";
import { bakeClips } from "./bake/clips.mjs";
import { Packer } from "./bake/pack.mjs";
import { reachOfPupils, readBones } from "./bake/skeleton.mjs";
import { bakeSkins } from "./bake/skins.mjs";
import { notesFor } from "./notes.mjs";

const HERE = import.meta.dirname;
const BODIES = join(HERE, "../../../public/game/cast");

/** Positions are stored as shares of this many units. No body reaches further from its middle. */
const SPAN = 5;

const round = (digits) => (value) => +value.toFixed(digits);

async function readModel(name) {
	const file = readFileSync(join(HERE, "build", `${name}.glb`));
	const { scene, animations } = await new GLTFLoader().parseAsync(
		file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
		"",
	);
	scene.updateMatrixWorld(true);
	const meshes = {};
	scene.traverse((node) => {
		if (node.isSkinnedMesh) {
			meshes[node.name] = node;
		}
	});
	return { meshes, animations };
}

/** How much room the skin takes at rest. Nightcaps and blown bubbles do not count. */
function boxAround({ position }, list) {
	const box = new THREE.Box3();
	for (const i of list) {
		box.expandByPoint(new THREE.Vector3(...position.slice(i * 3, i * 3 + 3)));
	}
	return [box.min, box.max].map((corner) => corner.toArray().map(round(3)));
}

/** Everything but the arrays, as JSON. The keys are read by name in `format.ts`. */
function describe({ name, notes, bones, skins, clips, arrays }) {
	const reach = reachOfPupils(bones, skins.points);
	const { flames, drips, flame, drip } = notes;
	return {
		name,
		span: SPAN,
		loose: skins.loose,
		bones: bones.map(({ name: bone, parent, at }, i) => [
			bone,
			parent,
			...at.toArray().map(round(4)),
			...(reach[i] ?? []),
		]),
		clips,
		arrays,
		box: boxAround(skins.points, skins.lists.flesh),
		flames: spreadOver(skins.flesh, bones, flames, flame),
		drips: spreadOver(skins.flesh, bones, drips, drip),
		turn: notes.turn,
		blaze: notes.blaze,
		pool: notes.pool,
		scale: notes.scale,
		mouth: notes.mouth,
		mouthBone: notes.mouthBone,
		...(notes.maw ? { maw: notes.maw, mawBone: notes.mawBone } : {}),
	};
}

/** Four bytes that say how long the header is, the header, and then the arrays one after another; all of it zipped. */
function seal(header, arrays) {
	const text = Buffer.from(JSON.stringify(header));
	const length = Buffer.alloc(4);
	length.writeUInt32LE(text.length);
	return gzipSync(Buffer.concat([length, text, ...arrays]), { level: 9 });
}

async function bake(name) {
	const notes = notesFor(name);
	const { meshes, animations } = await readModel(name);
	const bones = readBones(meshes.flesh.skeleton);
	const skins = bakeSkins(meshes, bones);
	const { clips, track } = bakeClips(animations, bones, notes.loops);

	const packer = new Packer(SPAN);
	packer.points("", skins.points);
	packer.points("ice.", skins.ice);
	for (const [key, list] of Object.entries(skins.lists)) {
		packer.put(`list.${key}`, list, Int16Array, 1);
	}
	packer.put("clips", track, Int16Array, 1);

	const header = describe({
		name,
		notes,
		bones,
		skins,
		clips,
		arrays: packer.contents,
	});
	const body = seal(header, packer.chunks);
	mkdirSync(BODIES, { recursive: true });
	writeFileSync(join(BODIES, `${name}.body`), body);

	const triangles = Object.entries(skins.lists)
		.map(([key, list]) => `${key} ${list.length / 3}`)
		.join(", ");
	console.log(
		`${name}: ${(body.length / 1024).toFixed(0)} KB, ${skins.points.position.length / 3} points; triangles: ${triangles}, ice ${skins.ice.position.length / 9}`,
	);
}

const [name] = process.argv.slice(2);
if (!name) {
	throw new Error("which body? For example: node bake.mjs wolf");
}
await bake(name);
