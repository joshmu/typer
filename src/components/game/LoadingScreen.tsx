import { createSignal, type JSX, onCleanup, onMount, Show } from "solid-js";
import { WORLD_PLATE } from "./world-ink";

type State = "loading" | "failed" | "no-picture" | "lost";

interface LoadingScreenProps {
	state: State;
	/** It has taken so long that it may never come. */
	isLate?: boolean;
	onRetry?: () => void;
	/** Begins the whole page again. */
	onAgain: () => void;
}

/** After this long without a picture, offer a way out as well. */
const PATIENCE_MS = 6000;

/** The page before there is a world, or when there can't be one. */
export default function LoadingScreen(props: LoadingScreenProps) {
	const [waited, setWaited] = createSignal(false);
	onMount(() => {
		const timer = setTimeout(() => setWaited(true), PATIENCE_MS);
		onCleanup(() => clearTimeout(timer));
	});

	const messages: Record<State, () => JSX.Element> = {
		loading: () => (
			<Show
				when={!props.isLate}
				fallback={<Wait isLate onAgain={props.onAgain} />}
			>
				<p class="text-sm text-text-sub">
					{waited()
						? "Still coming. It is a whole world."
						: "type what the road says"}
				</p>
			</Show>
		),
		failed: () => (
			<>
				<p class="max-w-sm text-text">
					The world didn't arrive. The connection may have dropped, or the
					computer is very busy.
				</p>
				<Action onClick={() => props.onRetry?.()}>Try again</Action>
			</>
		),
		"no-picture": () => (
			<>
				<p class="max-w-md text-text">
					This browser can't draw the world: it needs WebGL 2. Turning on
					hardware acceleration in the browser's settings usually brings it
					back.
				</p>
				<a
					href="/"
					class="font-semibold text-primary underline underline-offset-4"
				>
					Type something else meanwhile
				</a>
			</>
		),
		lost: () => (
			<>
				<p class="max-w-sm text-text">
					The computer took the picture away for a moment. Your ride is waiting
					where you left it.
				</p>
				<Show when={waited()}>
					<Action onClick={props.onAgain}>Open it again</Action>
				</Show>
			</>
		),
	};

	return (
		<div
			data-testid={`game-${props.state}`}
			class="absolute inset-0 z-10 grid place-items-center bg-bg px-6"
		>
			<div class="flex flex-col items-center gap-6 text-center font-display">
				<h1 class="text-6xl font-extrabold lowercase tracking-tight text-primary sm:text-7xl">
					come true
				</h1>
				{messages[props.state]()}
			</div>
		</div>
	);
}

/** What to say while the picture takes its time, and a way out once it has
 * taken too long. */
export function Wait(props: { isLate: boolean; onAgain: () => void }) {
	return (
		<div data-testid="game-wait" class="pb-3 text-base font-medium">
			<Show
				when={props.isLate}
				fallback="This browser draws without a graphics card, so the picture comes slowly and looks simpler."
			>
				<p class="pb-2">
					The picture takes longer than it should. Wait a little, or begin
					again.
				</p>
				<Action onClick={props.onAgain}>Open it again</Action>
			</Show>
		</div>
	);
}

/** A part of the page that was asked for, and is not there without a
 * connection. The ride is, and goes on. */
export function Gone(props: { onClose: () => void }) {
	return (
		<div
			data-testid="game-gone"
			role="alert"
			class={`absolute inset-x-4 top-20 z-20 mx-auto grid max-w-sm justify-items-center gap-3 rounded-xl px-6 py-5 text-center font-display ${WORLD_PLATE}`}
		>
			<p>This part didn't arrive. The connection may have dropped.</p>
			<Action onClick={props.onClose}>Go on</Action>
		</div>
	);
}

function Action(props: { onClick: () => void; children: JSX.Element }) {
	return (
		<button
			type="button"
			onClick={() => props.onClick()}
			class="pointer-events-auto rounded-lg bg-primary px-5 py-2 font-semibold text-on-primary outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
		>
			{props.children}
		</button>
	);
}
