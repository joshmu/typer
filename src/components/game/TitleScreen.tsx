import { createSignal, For, Show } from "solid-js";
import SoundControl from "./SoundControl";
import { WORLD_INK, WORLD_PLATE } from "./world-ink";

interface Unlock {
	id: string;
	opens: string;
	hint: string;
}

interface TitleScreenProps {
	unlocks: readonly Unlock[];
	/** Ids of the spines that have been opened. */
	opened: readonly string[];
	pages: number;
	quiet: boolean;
	sound: boolean;
	volume: number;
	/** Drawn without a graphics card. */
	plain: boolean;
	/** The browser is keeping what is done here. */
	keeping: boolean;
	noKeyboard: boolean;
	onBook: () => void;
	onQuiet: (quiet: boolean) => void;
	onSound: (on: boolean) => void;
	onVolume: (volume: number) => void;
	onSpine: (id: string) => void;
	friendLink: () => string | null;
}

/** Book cloth, in the order the spines stand. */
const CLOTH = ["#7c3430", "#2f5a4f", "#6b4a1f", "#3d4a73", "#5d3560"];
/** Uneven, as books are. */
const HEIGHTS = [58, 66, 54, 62, 70, 56, 64, 60, 52, 68];

/**
 * The front door: the world is already there with the first letters of the
 * road waiting, and typing them begins. Everything else keeps to the edge.
 */
export default function TitleScreen(props: TitleScreenProps) {
	const [told, setTold] = createSignal("");
	const isOpen = (id: string) => props.opened.includes(id);
	const label = (unlock: Unlock) =>
		isOpen(unlock.id) ? unlock.opens : unlock.hint;

	async function choose(unlock: Unlock) {
		if (!isOpen(unlock.id)) return;
		if (unlock.id !== "friend") return props.onSpine(unlock.id);
		const link = props.friendLink();
		if (!link) return setTold("ride once more, then there is a page to send");
		try {
			await navigator.clipboard.writeText(link);
			setTold("copied: a link to a page for a friend");
		} catch {
			setTold(link);
		}
	}

	return (
		<div class="pointer-events-none absolute inset-0 font-display">
			<div
				class={`absolute inset-x-0 top-[13vh] flex flex-col items-center gap-2 px-6 text-center ${WORLD_INK}`}
			>
				<h1 class="text-7xl font-extrabold lowercase leading-none tracking-tight sm:text-8xl">
					come true
				</h1>
				<p class="text-xl font-semibold">
					<Show when={props.noKeyboard} fallback="type what the road says">
						this one needs a keyboard
					</Show>
				</p>
				<Show when={props.noKeyboard}>
					<p class="max-w-xs text-base font-medium">
						So here it is, riding by itself. Come back to it on a computer.
					</p>
				</Show>
			</div>

			<nav
				aria-label="Come True"
				class={`pointer-events-auto absolute top-20 right-4 flex w-52 flex-col gap-3 rounded-xl p-3 text-sm sm:right-8 ${WORLD_PLATE}`}
				classList={{ "max-sm:hidden": true }}
			>
				<div class="flex flex-col items-start">
					<DoorButton onClick={() => props.onBook()} testId="game-book">
						the book
						<Show when={props.pages}>
							<span class="ml-1.5 tabular-nums opacity-70">{props.pages}</span>
						</Show>
					</DoorButton>
					<Show when={isOpen("today")}>
						<DoorButton onClick={() => props.onSpine("today")}>
							today's page
						</DoorButton>
					</Show>
					<button
						type="button"
						aria-pressed={props.quiet}
						data-testid="game-quiet"
						class="rounded-md px-2 py-1 outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-current"
						onClick={() => props.onQuiet(!props.quiet)}
					>
						{props.quiet ? "nobody is behind you" : "the end is behind you"}
					</button>
					<SoundControl
						on={props.sound}
						volume={props.volume}
						onToggle={props.onSound}
						onVolume={props.onVolume}
					/>
				</div>
				<div>
					<ul class="flex h-[72px] items-end gap-[3px] border-b-2 border-[#fbf0d6]/40 px-1">
						<For each={props.unlocks}>
							{(unlock, i) => (
								<li class="flex-1">
									<button
										type="button"
										data-testid={`spine-${unlock.id}`}
										aria-disabled={!isOpen(unlock.id)}
										aria-label={
											isOpen(unlock.id)
												? unlock.opens
												: `Not opened yet. A hint: ${unlock.hint}`
										}
										class="block w-full rounded-t-[2px] outline-none transition-transform hover:-translate-y-1 focus-visible:-translate-y-1 focus-visible:ring-2 focus-visible:ring-[#fbf0d6] motion-reduce:transition-none"
										classList={{ "opacity-45": !isOpen(unlock.id) }}
										style={{
											height: `${HEIGHTS[i() % HEIGHTS.length]}px`,
											background: isOpen(unlock.id)
												? CLOTH[i() % CLOTH.length]
												: "#8d8271",
											"box-shadow":
												"inset 0 9px 0 -7px #fbf0d6aa, inset 2px 0 0 #ffffff1f",
										}}
										onPointerEnter={() => setTold(label(unlock))}
										onFocus={() => setTold(label(unlock))}
										onClick={() => void choose(unlock)}
									/>
								</li>
							)}
						</For>
					</ul>
					<p class="mt-2 min-h-10 text-xs leading-snug [overflow-wrap:anywhere]">
						{told() || "other ways to tell it, once you find them"}
					</p>
				</div>
			</nav>

			<Show when={props.plain || !props.keeping}>
				<p
					role="note"
					class={`absolute bottom-4 left-1/2 max-w-xl -translate-x-1/2 rounded-xl px-4 py-2.5 text-center text-sm ${WORLD_PLATE}`}
				>
					<Show when={props.plain}>
						This computer is drawing without a graphics card, so the picture is
						simpler. Typing works just the same.{" "}
					</Show>
					<Show when={!props.keeping}>
						This browser isn't letting us save, so the book will be empty next
						time.
					</Show>
				</p>
			</Show>
		</div>
	);
}

function DoorButton(props: {
	onClick: () => void;
	testId?: string;
	children: import("solid-js").JSX.Element;
}) {
	return (
		<button
			type="button"
			data-testid={props.testId}
			class="rounded-md px-2 py-1 outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-current"
			onClick={() => props.onClick()}
		>
			{props.children}
		</button>
	);
}
