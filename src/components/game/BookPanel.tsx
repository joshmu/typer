import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { BOOK_SERIF } from "@/components/books/typography";
import type { Page } from "@/lib/come-true/made/rules/ride";
import type { RideRecord } from "@/lib/come-true/recorder";
import type { RideSetup } from "@/lib/come-true/scene/ride-brain";
import { copyRecord, recordOf, saveRecords } from "./records";

interface BookPanelProps {
	/** Oldest first, as they were ridden. */
	pages: readonly Page[];
	records: readonly RideRecord[];
	keeping: boolean;
	onClose: () => void;
	/** Ride a page again, from the setup it had if that is still kept. */
	onRide: (page: Page, first?: RideSetup) => void;
}

const LINK =
	"underline underline-offset-4 outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-primary disabled:no-underline disabled:opacity-60";

/** Every sentence there has been, finished or caught, to read or to ride again. */
export default function BookPanel(props: BookPanelProps) {
	let dialog: HTMLDialogElement | undefined;
	const newestFirst = () => [...props.pages].reverse();
	const [chosen, setChosen] = createSignal(0);
	const [told, setTold] = createSignal("");
	const page = () => newestFirst()[chosen()] as Page | undefined;
	const record = () => {
		const now = page();
		return now && recordOf(now, props.records);
	};

	onMount(() => {
		const before = document.activeElement;
		// A click outside closes it, in browsers that know how.
		dialog?.setAttribute("closedby", "any");
		dialog?.showModal();
		onCleanup(() => {
			if (before instanceof HTMLElement) before.focus({ preventScroll: true });
		});
	});

	return (
		<dialog
			ref={dialog}
			data-testid="game-book-panel"
			aria-labelledby="game-book-title"
			class="m-auto h-[min(46rem,92dvh)] w-[min(64rem,94vw)] max-w-none overflow-hidden rounded-2xl bg-bg p-0 text-text shadow-2xl ring-1 ring-text/10 backdrop:bg-[#1d1714]/60 backdrop:backdrop-blur-[3px]"
			onClose={() => props.onClose()}
		>
			<div class="flex h-full flex-col">
				<header class="flex items-baseline justify-between gap-4 border-b border-text/10 px-6 py-4 font-display">
					<h2 id="game-book-title" class="text-xl font-extrabold lowercase">
						the book
					</h2>
					<button
						type="button"
						class={`text-sm text-text-sub ${LINK}`}
						onClick={() => dialog?.close()}
					>
						close
					</button>
				</header>
				<Show
					when={page()}
					fallback={
						<p class="m-auto max-w-sm px-6 text-center font-display text-text-sub">
							Nothing in it yet. Every ride ends up here as one sentence,
							finished or not.
						</p>
					}
				>
					{(open) => (
						<div class="grid min-h-0 flex-1 max-sm:grid-rows-[minmax(0,2fr)_minmax(0,3fr)] sm:grid-cols-[17rem_1fr]">
							<ol
								reversed
								class="overflow-y-auto border-text/10 p-2 max-sm:border-b sm:border-r"
							>
								<For each={newestFirst()}>
									{(entry, i) => (
										<li>
											<button
												type="button"
												aria-current={chosen() === i() ? "true" : undefined}
												class="w-full rounded-lg px-4 py-2.5 text-left outline-none hover:bg-text/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary aria-[current]:bg-bg-secondary"
												onClick={() => setChosen(i())}
											>
												<span
													class={`${BOOK_SERIF} block text-[0.98rem] leading-snug text-text`}
												>
													{entry.title}
												</span>
												<span class="mt-0.5 block font-display text-xs text-text-sub">
													{entry.won ? "finished" : "caught"}, {length(entry)}
													{entry.date ? `, ${entry.date}` : ""}
												</span>
											</button>
										</li>
									)}
								</For>
							</ol>
							<article class="flex min-h-0 flex-col overflow-y-auto px-8 py-7">
								<h3 class={`${BOOK_SERIF} text-2xl leading-tight`}>
									{open().title}
								</h3>
								<div
									data-testid="game-page-text"
									class={`${BOOK_SERIF} mt-5 max-w-[38rem] space-y-3 text-[1.05rem] leading-relaxed`}
								>
									<For each={open().text}>
										{(paragraph) => <p>{paragraph}</p>}
									</For>
								</div>
								<Show when={!open().won}>
									<p class="mt-4 font-display text-sm text-text-sub">
										{open().why}
									</p>
								</Show>
								<div class="mt-auto pt-8 font-display">
									<button
										type="button"
										data-testid="game-ride-again"
										class="rounded-lg bg-primary px-5 py-2 font-semibold text-on-primary outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
										onClick={() => props.onRide(open(), record()?.setup)}
									>
										Ride it again
									</button>
								</div>
							</article>
						</div>
					)}
				</Show>
				<Show when={props.records.length}>
					<footer class="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-text/10 px-6 py-3 font-display text-xs text-text-sub">
						<span>
							{props.keeping
								? "The keys of your last rides are kept in this browser and sent nowhere."
								: "This browser isn't letting us save: this is all gone when the page closes."}
						</span>
						<button
							type="button"
							class={LINK}
							disabled={!record()}
							onClick={() => {
								const now = record();
								if (now) void copyRecord(now).then(setTold);
							}}
						>
							copy this ride
						</button>
						<button
							type="button"
							class={LINK}
							onClick={() => setTold(saveRecords(props.records))}
						>
							save them all as a file
						</button>
						<span role="status">{told()}</span>
					</footer>
				</Show>
			</div>
		</dialog>
	);
}

function length(page: Page): string {
	const minutes = Math.floor(page.seconds / 60);
	const seconds = String(page.seconds % 60).padStart(2, "0");
	return `${minutes}:${seconds}`;
}
