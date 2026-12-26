/**
 * Everybody who can stand on the road, and where their body is. Each is code of
 * its own that is fetched when they are first needed. To bring one in: add its
 * line, run scripts/game/port, and bodies.test.ts holds it to what a body has
 * to do.
 */
import type { Told } from "./bodies";

type Make = () => Told;

export const CREATURES: Record<string, () => Promise<Make>> = {
	boar: async () => {
		const { Boar } = await import("../made/bodies/boar");
		return () => new Boar();
	},
	bridge: async () => {
		const { Bridge } = await import("../made/bodies/bridge");
		return () => new Bridge();
	},
	demon: async () => {
		const { Demon } = await import("../made/bodies/demon");
		return () => new Demon();
	},
	dragon: async () => {
		const { Dragon } = await import("../made/bodies/dragon");
		return () => new Dragon();
	},
	editor: async () => {
		const { Editor } = await import("../made/bodies/editor");
		return () => new Editor();
	},
	firefly: async () => {
		const { Firefly } = await import("../made/bodies/firefly");
		return () => new Firefly();
	},
	ghost: async () => {
		const { Ghost } = await import("../made/bodies/ghost");
		return () => new Ghost();
	},
	harpy: async () => {
		const { Harpy } = await import("../made/bodies/harpy");
		return () => new Harpy();
	},
	hill: async () => {
		const { Hill } = await import("../made/bodies/hill");
		return () => new Hill();
	},
	hornet: async () => {
		const { Hornet } = await import("../made/bodies/hornet");
		return () => new Hornet();
	},
	kite: async () => {
		const { Kite } = await import("../made/bodies/kite");
		return () => new Kite();
	},
	lantern: async () => {
		const { Lantern } = await import("../made/bodies/lantern");
		return () => new Lantern();
	},
	mech: async () => {
		const { Mech } = await import("../made/bodies/mech");
		return () => new Mech();
	},
	moon: async () => {
		const { Moon } = await import("../made/bodies/moon");
		return () => new Moon();
	},
	river: async () => {
		const { River } = await import("../made/bodies/river");
		return () => new River();
	},
	samurai: async () => {
		const { Samurai } = await import("../made/bodies/samurai");
		return () => new Samurai();
	},
	scarecrow: async () => {
		const { Scarecrow } = await import("../made/bodies/scarecrow");
		return () => new Scarecrow();
	},
	shark: async () => {
		const { Shark } = await import("../made/bodies/shark");
		return () => new Shark();
	},
	shrine: async () => {
		const { Shrine } = await import("../made/bodies/shrine");
		return () => new Shrine();
	},
	slime: async () => {
		const { Slime } = await import("../made/bodies/slime");
		return () => new Slime();
	},
	spider: async () => {
		const { Spider } = await import("../made/bodies/spider");
		return () => new Spider();
	},
	train: async () => {
		const { Train } = await import("../made/bodies/train");
		return () => new Train();
	},
	tree: async () => {
		const { Tree } = await import("../made/bodies/tree");
		return () => new Tree();
	},
	whale: async () => {
		const { Whale } = await import("../made/bodies/whale");
		return () => new Whale();
	},
	wisp: async () => {
		const { Wisp } = await import("../made/bodies/wisp");
		return () => new Wisp();
	},
	wolf: async () => {
		const { Wolf } = await import("../made/bodies/wolf");
		return () => new Wolf();
	},
	yeti: async () => {
		const { Yeti } = await import("../made/bodies/yeti");
		return () => new Yeti();
	},
};
