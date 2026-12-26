import { For, Show } from "solid-js";
import { BOOK_SERIF } from "@/components/books/typography";
import type { Ending } from "@/lib/game";
import type { LastLine } from "@/lib/game/scene/ride-brain";

interface LastPageProps {
	ending: Ending;
	/** What this ride has opened, in a line, or "". */
	news: string;
	line?: LastLine;
	keeping: boolean;
	onBook: () => void;
}

/**
 * The whole ride as one sentence, and under it the last gap, which is typed
 * like every other and begins the next ride.
 */
export default function LastPage(props: LastPageProps) {
	const page = () => props.ending.page;
	return (
		<div
			data-testid="game-ended"
			class="absolute inset-0 z-10 overflow-y-auto bg-[#1d1714]/70 px-4 pt-20 pb-6 backdrop-blur-[3px]"
		>
			<article
				aria-labelledby="last-page-title"
				class="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center gap-6"
			>
				<div class="rounded-2xl bg-bg px-7 py-7 shadow-2xl ring-1 ring-text/10 sm:px-10">
					<h2
						id="last-page-title"
						class={`${BOOK_SERIF} text-3xl leading-tight text-text`}
					>
						{page()?.title}
					</h2>
					<p
						data-testid="game-why"
						class="mt-2 font-display text-sm font-medium text-text-sub"
					>
						{props.ending.won
							? "You got away, in the middle of a sentence."
							: page()?.why}
						<Show when={props.ending.pressure}>
							{(pressure) => <> The end was {pressure()}.</>}
						</Show>
					</p>
					<Show when={props.news}>
						<p
							data-testid="game-news"
							class="mt-1 font-display text-sm font-medium text-text-sub first-letter:uppercase"
						>
							{props.news}.
						</p>
					</Show>
					<div
						class={`${BOOK_SERIF} mt-5 max-h-[32vh] space-y-3 overflow-y-auto pr-2 text-lg leading-relaxed text-text`}
					>
						<For each={page()?.text}>{(paragraph) => <p>{paragraph}</p>}</For>
					</div>
					<p class="mt-5 flex flex-wrap gap-x-4 border-t border-text/10 pt-4 font-display text-xs text-text-sub">
						<Show
							when={props.keeping}
							fallback="This browser isn't letting us save, so it is only here until you close the page."
						>
							It is in{" "}
							<button
								type="button"
								class="-mx-3 underline underline-offset-4 outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-primary"
								onClick={() => props.onBook()}
							>
								the book
							</button>
						</Show>
					</p>
				</div>
				<Show when={props.line}>{(line) => <TypedLine line={line()} />}</Show>
			</article>
		</div>
	);
}

/** Drawn like the road: what is typed fades, and the next letter is lit. */
function TypedLine(props: { line: LastLine }) {
	return (
		<div
			data-testid="last-line"
			class="px-2 font-display text-3xl font-bold leading-snug text-[#fbf0d6]"
		>
			<Show
				when={!props.line.key}
				fallback={
					<kbd class="rounded-lg border-2 border-current px-5 py-1 text-xl">
						{props.line.key}
					</kbd>
				}
			>
				<p>
					<span class="opacity-50">{props.line.typed}</span>
					<span class="text-[#ffb35c]">{props.line.next}</span>
					<span>{props.line.rest}</span>
				</p>
				<ul class="mt-3 flex flex-col items-start gap-1.5">
					<For each={props.line.options}>
						{(option) => (
							<li
								class="rounded-lg bg-[#e9dcbd] px-3.5 py-0.5 text-[#1d1714]"
								classList={{ "opacity-25": option.passed }}
							>
								<span class="opacity-50">{option.typed}</span>
								<span class="text-[#a83a08]">{option.next}</span>
								<span>{option.rest}</span>
							</li>
						)}
					</For>
				</ul>
			</Show>
		</div>
	);
}
