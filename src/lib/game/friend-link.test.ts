import { describe, expect, it } from "vitest";
import { readFriendPage, writeFriendPage } from "./friend-link";
import { settle, tell, thing } from "./made/rules/world";

describe("a page for a friend", () => {
	it("comes back as it was sent", () => {
		const wolf = thing("wolf");
		tell(wolf, ["body", 1]);
		const harpy = thing("harpy");
		const text = writeFriendPage({
			things: [wolf, harpy],
			words: ["iron", "tiny"],
		});
		expect(text).toBe(encodeURIComponent(text));
		expect(readFriendPage(text)).toEqual({
			things: [wolf, harpy],
			words: ["iron", "tiny"],
		});
	});

	it("remembers what ice was before it froze", () => {
		const whale = thing("whale");
		tell(whale, ["heat", -1]);
		settle([whale]);
		expect(whale.thaws).toBe(0);
		const text = writeFriendPage({ things: [whale], words: [] });
		expect(readFriendPage(text)?.things).toEqual([whale]);
	});

	it("takes nothing it does not know", () => {
		expect(readFriendPage("")).toBeNull();
		expect(readFriendPage("kettle.0.0.0.0.0.0.0")).toBeNull();
		expect(readFriendPage("constructor.0.0.0.0.0.0.0")).toBeNull();
		expect(readFriendPage("wolf.0.0.0.0.99.0.0")).toBeNull();
		expect(readFriendPage("wolf.0.0.0.0.0.5.0")).toBeNull();
		expect(readFriendPage("wolf.0.0.0.0.0.0.9")).toBeNull();
		expect(readFriendPage("wolf.0.0")).toBeNull();
		expect(readFriendPage("iron~tiny")).toBeNull();
		expect(readFriendPage("wolf.0.0.0.0.-1.0.4~<script>~iron")?.words).toEqual([
			"iron",
		]);
	});

	it("takes no more than a page holds", () => {
		const many = "wolf.0.0.0.0.-1.0.4~boar.1.0.0.-1.-1.0.3~harpy.0.0.0.1.0.0.3";
		expect(readFriendPage(many)?.things.map((t) => t.noun)).toEqual([
			"wolf",
			"boar",
		]);
	});
});
