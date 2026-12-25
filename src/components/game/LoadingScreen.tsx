import { createSignal, type JSX, onCleanup, onMount, Show } from "solid-js";

type State = "loading" | "failed" | "no-picture" | "lost";

interface LoadingScreenProps {
	state: State;
	/** 0 to 1. */
	share: number;
	onRetry: () => void;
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
	const percent = () => Math.round(props.share * 100);

	const messages: Record<State, () => JSX.Element> = {
		loading: () => (
			<>
				<div
					role="progressbar"
					aria-label="Making the world"
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={percent()}
					class="h-1.5 w-64 overflow-hidden rounded-full bg-text/10"
				>
					<div
						class="h-full origin-left rounded-full bg-primary transition-transform duration-200 motion-reduce:transition-none"
						style={{ transform: `scaleX(${Math.max(0.02, props.share)})` }}
					/>
				</div>
				<p class="text-sm text-text-sub">
					{waited()
						? "Still coming. It is a whole world."
						: "type what the road says"}
				</p>
			</>
		),
		failed: () => (
			<>
				<p class="max-w-sm text-text">
					The world didn't arrive. The connection may have dropped.
				</p>
				<Action onClick={props.onRetry}>Try again</Action>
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
					<Action onClick={() => window.location.reload()}>
						Open it again
					</Action>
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

function Action(props: { onClick: () => void; children: JSX.Element }) {
	return (
		<button
			type="button"
			onClick={() => props.onClick()}
			class="rounded-lg bg-primary px-5 py-2 font-semibold text-on-primary outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
		>
			{props.children}
		</button>
	);
}
