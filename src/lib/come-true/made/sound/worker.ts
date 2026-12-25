// Written by scripts/game/port. The next run writes over any change made here.
/** Makes sounds where nobody has to wait for them. */
import { make } from "./make";

const me = self as unknown as {
	onmessage: ((e: MessageEvent<string>) => void) | null;
	postMessage(m: unknown, move: Transferable[]): void;
};
me.onmessage = (e) => {
	const s = make(e.data);
	me.postMessage(
		{ name: e.data, s },
		s.ch.map((c) => c.buffer),
	);
};
