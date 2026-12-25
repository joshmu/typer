import { type Notice, NoticeBoard } from "./notices";

const STEP = 0.1;

function board() {
	const shown: (string | null)[] = [];
	const notices = new NoticeBoard((now: Notice | null) =>
		shown.push(now?.title ?? null),
	);
	const wait = (seconds: number) => {
		for (let t = 0; t < seconds; t += STEP) notices.tick(STEP, null, false);
	};
	return { notices, shown, wait };
}

describe("the notices", () => {
	it("come one at a time, with a breath between them", () => {
		const { notices, shown, wait } = board();
		notices.say("the library", "all of it is paper");
		notices.say("a marching song", "every fourth beat");
		wait(1);
		expect(shown).toEqual(["the library"]);
		wait(2);
		expect(shown).toEqual(["the library", null]);
		wait(1);
		expect(shown).toEqual(["the library", null, "a marching song"]);
	});

	it("leave out what has waited too long", () => {
		const { notices, shown, wait } = board();
		notices.say("the library");
		notices.say("a second heart", "", "find");
		wait(10);
		expect(shown).toEqual(["the library", null]);
	});

	it("wait for a quiet moment, and let others go first", () => {
		const { notices, shown, wait } = board();
		let isQuiet = false;
		notices.sayWhen(() => isQuiet, "the library");
		notices.say("a marching song");
		wait(10);
		isQuiet = true;
		wait(1);
		expect(shown).toEqual(["a marching song", null, "the library"]);
	});

	it("say nothing of the ride before", () => {
		const { notices, shown, wait } = board();
		notices.say("the library");
		notices.say("the circus");
		wait(1);
		notices.clear();
		wait(5);
		expect(shown).toEqual(["the library", null]);
	});
});
