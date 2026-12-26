import { For, onMount, Show } from "solid-js";
import type { Pockets } from "@/lib/game/pockets";
import RoadMap from "./RoadMap";
import SoundControl from "./SoundControl";

interface PausePanelProps {
	pockets: Pockets | null;
	sound: boolean;
	onSound: (on: boolean) => void;
	onOptions: () => void;
	onResume: () => void;
	onAgain: () => void;
	/** Somebody else rides. */
	onWho: () => void;
	onBook: () => void;
}

/** The ride waits, and there is time to look at the road and at what I carry.
 * Esc or the next letter goes on; leaving is one step away. */
export default function PausePanel(props: PausePanelProps) {
	let dialog: HTMLDialogElement | undefined;
	let resumeRef: HTMLButtonElement | undefined;
	onMount(() => {
		dialog?.showModal();
		resumeRef?.focus();
	});
	const quietButton =
		"rounded-md px-2 py-1 outline-none hover:text-text hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-primary";

	return (
		<dialog
			ref={dialog}
			data-testid="game-paused"
			aria-labelledby="game-paused-title"
			class="m-0 grid size-full max-h-none max-w-none place-items-center overflow-y-auto bg-[#1d1714]/55 p-4 outline-none backdrop-blur-[3px] backdrop:bg-transparent"
			onClose={() => props.onResume()}
		>
			<div class="flex w-full max-w-4xl flex-col gap-6 rounded-2xl bg-bg px-8 py-7 font-display shadow-2xl ring-1 ring-text/10">
				<div>
					<h2
						id="game-paused-title"
						class="text-3xl font-extrabold lowercase text-text"
					>
						the ride waits
					</h2>
					<p class="mt-1 text-sm text-text-sub">
						Press Esc, or type the next letter, to go on.
					</p>
				</div>
				<Show when={props.pockets}>
					{(pockets) => (
						<>
							<div>
								<p class="text-text">{pockets().where}</p>
								<div class="mt-2 overflow-x-auto">
									<RoadMap pockets={pockets()} />
								</div>
							</div>
							<Finds pockets={pockets()} />
						</>
					)}
				</Show>
				<div class="flex items-center gap-3">
					<button
						ref={resumeRef}
						type="button"
						onClick={() => props.onResume()}
						class="rounded-lg bg-primary px-5 py-2 font-semibold text-on-primary outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
					>
						Ride on
					</button>
					<a
						href="/"
						data-testid="game-leave"
						class="rounded-lg px-4 py-2 font-medium text-text no-underline outline-none ring-1 ring-text/20 hover:bg-text/5 focus-visible:ring-2 focus-visible:ring-primary"
					>
						Leave
					</a>
				</div>
				<div class="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-text/10 pt-4 text-sm text-text-sub">
					<button
						type="button"
						class={quietButton}
						onClick={() => props.onAgain()}
					>
						start again
					</button>
					<button
						type="button"
						data-testid="game-who"
						class={quietButton}
						onClick={() => props.onWho()}
					>
						be somebody else
					</button>
					<button
						type="button"
						class={quietButton}
						onClick={() => props.onBook()}
					>
						the book
					</button>
					<SoundControl
						on={props.sound}
						onToggle={props.onSound}
						onOptions={props.onOptions}
					/>
				</div>
			</div>
		</dialog>
	);
}

function Finds(props: { pockets: Pockets }) {
	return (
		<div data-testid="game-finds">
			<Show
				when={props.pockets.finds.length}
				fallback={
					<p class="text-sm text-text-sub">Nothing in my pockets yet.</p>
				}
			>
				<ul class="grid gap-x-8 gap-y-4 sm:grid-cols-2">
					<For each={props.pockets.finds}>
						{({ name, line, curse, struck }) => (
							<li classList={{ "line-through opacity-60": struck }}>
								<b class="block text-lg font-bold text-text">{name}</b>
								<span class="text-text-sub">{line}</span>
								<Show when={curse}>
									<i class="block text-error">{curse}</i>
								</Show>
							</li>
						)}
					</For>
				</ul>
			</Show>
			<Show when={props.pockets.tier}>
				<p class="mt-4 text-sm text-text-sub">{props.pockets.tier}</p>
			</Show>
		</div>
	);
}
