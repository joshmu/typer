import { render } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { TestMode } from "@/lib/core/types";
import { PreferencesProvider } from "@/lib/preferences-context";
import { themes } from "@/lib/themes";
import { pageSurfaces, unreadableText } from "@/test-contrast";
import ModeSelector from "./ModeSelector";
import StatsBar from "./StatsBar";

vi.mock("@/lib/utils/reduced-motion", () => ({
	prefersReducedMotion: () => true,
}));

const modes: TestMode[] = [
	{ type: "time", seconds: 30 },
	{ type: "words", count: 25 },
	{ type: "quote", length: "short" },
];

describe.each(Object.values(themes))("$label typing controls", (theme) => {
	it.each(modes)("every $type mode label reads", (mode) => {
		const { container } = render(() => (
			<ModeSelector
				mode={mode}
				onModeChange={() => {}}
				wordListSize="200"
				onWordListSizeChange={() => {}}
			/>
		));
		expect(
			container.querySelectorAll('[aria-pressed="false"]').length,
		).toBeGreaterThan(4);
		const surfaces = [...pageSurfaces(theme), theme.bgSecondary];
		expect(unreadableText(container, theme, surfaces)).toEqual([]);
	});

	it("every live stat reads", () => {
		const { container } = render(() => (
			<PreferencesProvider>
				<StatsBar wpm={64} accuracy={97} elapsed={12_000} typed={60} />
			</PreferencesProvider>
		));
		expect(container).toHaveTextContent("64wpm97% acc12s");
		expect(unreadableText(container, theme, pageSurfaces(theme))).toEqual([]);
	});
});
