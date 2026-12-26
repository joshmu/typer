import { describe, expect, it } from "vitest";
import { type KeyPress, typedLetter } from "./typed-letter";

const press = (over: Partial<KeyPress>): KeyPress => ({
	key: "a",
	code: "KeyA",
	repeat: false,
	ctrlKey: false,
	metaKey: false,
	altKey: false,
	...over,
});

describe("typedLetter", () => {
	it("takes letters and spaces, whatever the case", () => {
		expect(typedLetter(press({ key: "w", code: "KeyW" }))).toBe("w");
		expect(typedLetter(press({ key: "W", code: "KeyW" }))).toBe("w");
		expect(typedLetter(press({ key: " ", code: "Space" }))).toBe(" ");
	});

	it("follows the character on other Latin layouts, not the position", () => {
		// AZERTY prints an a where QWERTY has q; Dvorak an o where QWERTY has s
		expect(typedLetter(press({ key: "a", code: "KeyQ" }))).toBe("a");
		expect(typedLetter(press({ key: "o", code: "KeyS" }))).toBe("o");
	});

	it("falls back to the position when the layout has no Latin letters", () => {
		expect(typedLetter(press({ key: "ф", code: "KeyA" }))).toBe("a");
		expect(typedLetter(press({ key: "ω", code: "KeyV" }))).toBe("v");
		expect(typedLetter(press({ key: "Process", code: "KeyG" }))).toBe("g");
	});

	it("does not guess for accented Latin letters or anything else", () => {
		expect(typedLetter(press({ key: "é", code: "Digit2" }))).toBeNull();
		expect(typedLetter(press({ key: "ä", code: "Quote" }))).toBeNull();
		expect(typedLetter(press({ key: "1", code: "Digit1" }))).toBeNull();
		expect(typedLetter(press({ key: "Enter", code: "Enter" }))).toBeNull();
		expect(typedLetter(press({ key: "Dead", code: "KeyE" }))).toBeNull();
	});

	it("ignores held keys and shortcuts", () => {
		expect(typedLetter(press({ repeat: true }))).toBeNull();
		expect(typedLetter(press({ ctrlKey: true }))).toBeNull();
		expect(typedLetter(press({ metaKey: true }))).toBeNull();
		expect(typedLetter(press({ altKey: true }))).toBeNull();
	});
});
