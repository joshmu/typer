import { createSignal, onCleanup, onMount } from "solid-js";
import type { Game, Phase } from "@/lib/come-true";
import { typedLetter } from "@/lib/game/typed-letter";
import { useReducedMotion } from "@/lib/utils/reduced-motion";

/** The first country that is held to the limits. */
const FIRST_HELD = "nursery";

/**
 * The new game with nothing round it, on `/game?testMode=1&new`. It is here so
 * that the game's checks can hold it while it is put together; GameShell takes
 * it over when it is whole. Nothing of these rides is kept.
 */
export default function NewGame() {
	let host!: HTMLDivElement;
	let game: Game | undefined;
	let closed = false;
	const calm = useReducedMotion();
	const [phase, setPhase] = createSignal<Phase | "loading">("loading");

	async function open() {
		const { openGame } = await import("@/lib/come-true");
		const params = new URLSearchParams(window.location.search);
		const opened = await openGame(host, {
			first: { seed: Number(params.get("seed") ?? 7) },
			place: params.get("place") ?? FIRST_HELD,
			calm: calm(),
			onPhase: setPhase,
		});
		if (closed) return opened.close();
		game = opened;
		const { createTestHandle } = await import("@/lib/come-true/testing/handle");
		Object.assign(window, { __comeTrue: createTestHandle(opened) });
		setPhase(opened.phase);
	}

	function onKeyDown(event: KeyboardEvent) {
		const letter = typedLetter(event);
		if (letter === null || !game) return;
		event.preventDefault();
		game.press(letter);
	}

	onMount(() => {
		void open();
		window.addEventListener("keydown", onKeyDown);
		const resized = new ResizeObserver(() => game?.resize());
		resized.observe(host);
		onCleanup(() => {
			closed = true;
			window.removeEventListener("keydown", onKeyDown);
			resized.disconnect();
			game?.close();
			window.__comeTrue = undefined;
		});
	});

	return (
		<main
			class="relative h-dvh w-full overflow-hidden bg-bg"
			data-testid="game-shell"
			data-phase={phase()}
			aria-label="Come True"
		>
			<div
				ref={host}
				data-testid="game-world"
				class="absolute inset-0 [&>canvas]:block [&>canvas]:size-full"
			/>
		</main>
	);
}
