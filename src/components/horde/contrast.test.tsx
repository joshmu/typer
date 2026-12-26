import { render } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { contrastRatio, mixHex } from "@/lib/contrast";
import { createInitialState, type GameState } from "@/lib/horde/sim/state";
import { arenaPalette, frameFor } from "@/lib/horde/view";
import { THEME_CSS_VARS, type Theme, themes } from "@/lib/themes";
import { unreadableText } from "@/test-contrast";
import DeathScreen from "./DeathScreen";
import Hud from "./Hud";
import PerkDraft from "./PerkDraft";
import StartScreen from "./StartScreen";

vi.mock("motion", () => ({
	animate: () => Promise.resolve(),
	spring: {},
	stagger: () => 0,
}));
vi.mock("@/lib/utils/reduced-motion", () => ({
	prefersReducedMotion: () => true,
}));

const AA = 4.5;
/** The arena's clear colour (scene.ts): what shows behind HUD tints. */
const ARENA = "#05050a";

const paletteOf = (theme: Theme) =>
	arenaPalette((name) => {
		const key = THEME_CSS_VARS.find(([, cssVar]) => cssVar === name)?.[0];
		return key ? theme[key] : "";
	});

const playing: GameState = {
	...createInitialState(1),
	wave: 3,
	wavePhase: "active",
	combo: 30,
	comboTicksLeft: 60,
	perks: ["plating", "plating"],
};

describe.each(Object.values(themes))("$label in the Horde arena", (theme) => {
	const p = paletteOf(theme);
	/** The theme as the shell's CSS variables leave it. */
	const arena: Theme = {
		...theme,
		bg: p.plate,
		text: p.ink,
		textSub: p.hint,
		primaryText: p.accent,
		error: p.error,
	};
	const washed = (colour: string) =>
		mixHex(colour, mixHex(p.plate, ARENA, 0.55), 0.2);

	it.each([
		["main text", contrastRatio(p.ink, p.plate), AA],
		["hints", contrastRatio(p.hint, p.plate), AA],
		["accent text", contrastRatio(p.accent, p.plate), AA],
		["errors", contrastRatio(p.error, p.plate), AA],
		["accent text on its wash", contrastRatio(p.accent, washed(p.primary)), AA],
		["errors on their wash", contrastRatio(p.error, washed(p.error)), AA],
		// large, bold plate text
		["typed letters on a plate", contrastRatio(p.primary, p.plate), 3],
	])("%s: %f is at least %f", (_role, ratio, min) => {
		expect(ratio).toBeGreaterThanOrEqual(min);
	});

	it.each([
		[
			"start",
			() => (
				<StartScreen
					bestRun={{
						score: 900,
						wave: 4,
						kills: 20,
						wpm: 60,
						accuracy: 97,
						durationSeconds: 90,
						seed: 1,
						timestamp: 1,
					}}
					onStart={() => {}}
				/>
			),
		],
		["play", () => <Hud state={playing} frame={frameFor(1440, 900)} />],
		[
			"perk",
			() => (
				<PerkDraft
					wave={1}
					offer={["plating", "chain-arc", "overclock"]}
					onPick={() => {}}
				/>
			),
		],
		[
			"death",
			() => (
				<DeathScreen
					stats={{
						score: 900,
						wave: 4,
						kills: 20,
						wpm: 60,
						accuracy: 97,
						durationSeconds: 90,
					}}
					isNewBest
					previousBest={800}
					onRestart={() => {}}
				/>
			),
		],
	])("all text on the %s screen reads", (_screen, view) => {
		const { container } = render(view);
		expect(container.textContent).not.toBe("");
		expect(unreadableText(container, arena, [p.plate])).toEqual([]);
	});
});
