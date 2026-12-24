import { fireEvent } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allowStrayKeys, swallowStrayKeys } from "./stray-keys";

/** Whether the page still acts on the key, e.g. Space scrolling it. */
const reachesPage = (key: string, init: KeyboardEventInit = {}) =>
	fireEvent.keyDown(document.activeElement ?? document.body, { key, ...init });

function addFocused(tag: "div" | "button") {
	const el = document.createElement(tag);
	el.tabIndex = 0;
	document.body.append(el);
	el.focus();
	return el;
}

describe("swallowStrayKeys", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		allowStrayKeys();
		document.body.replaceChildren();
		vi.useRealTimers();
	});

	it("swallows typing keys for a second", () => {
		swallowStrayKeys();
		expect(reachesPage(" ")).toBe(false);
		expect(reachesPage("a")).toBe(false);
		expect(reachesPage("Backspace")).toBe(false);
		vi.advanceTimersByTime(1000);
		expect(reachesPage(" ")).toBe(true);
	});

	it("lasts while the typist has not noticed, then stops", () => {
		swallowStrayKeys();
		for (let i = 0; i < 5; i++) {
			vi.advanceTimersByTime(800);
			expect(reachesPage(" ")).toBe(false);
		}
		vi.advanceTimersByTime(1000);
		expect(reachesPage(" ")).toBe(true);
	});

	it("leaves navigation keys and browser shortcuts alone", () => {
		swallowStrayKeys();
		for (const key of ["Tab", "Enter", "Escape", "ArrowDown", "PageDown"]) {
			expect(reachesPage(key)).toBe(true);
		}
		expect(reachesPage("r", { metaKey: true })).toBe(true);
	});

	it("leaves a focused control its keys", () => {
		swallowStrayKeys();
		addFocused("button");
		expect(reachesPage(" ")).toBe(true);
	});

	it("swallows in the finished typing area while it is still shown", () => {
		swallowStrayKeys(addFocused("div"));
		expect(reachesPage(" ")).toBe(false);
	});

	it("stops at once when a new test starts", () => {
		swallowStrayKeys();
		allowStrayKeys();
		expect(reachesPage(" ")).toBe(true);
	});
});
