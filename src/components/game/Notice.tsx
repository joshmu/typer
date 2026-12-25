import { Show } from "solid-js";
import type { Notice as Told } from "@/lib/come-true/notices";
import Letters from "./Letters";
import { WORLD_INK } from "./world-ink";

/** One thing said over the world: a place, a new word, or what a find did. */
export default function Notice(props: { now: Told | null }) {
	return (
		<Show when={props.now} keyed>
			{({ title, text, big }) => (
				<p
					data-testid="game-notice"
					class={`pointer-events-none absolute inset-x-0 top-[8vh] px-6 text-center font-display motion-safe:animate-[caption-in_2.6s_ease-out_both] ${WORLD_INK}`}
				>
					<b class={`block ${big ? "text-5xl" : "text-2xl"}`}>
						<Letters text={title} class="drop-shadow-[0_2px_6px_#1d1714]" />
					</b>
					<span class={`font-semibold ${big ? "text-xl" : "text-base"}`}>
						{text}
					</span>
				</p>
			)}
		</Show>
	);
}

/** As many commas as this are drawn. More are counted. */
const DRAWN = 12;

/** The commas in hand, which are what finds are paid with. */
export function Commas(props: { count: number | null }) {
	const drawn = () => Math.min(DRAWN, props.count ?? 0);
	return (
		<Show when={props.count}>
			{(count) => (
				<p
					data-testid="game-commas"
					class={`pointer-events-none absolute top-[4vh] left-[3vw] flex items-baseline gap-2 font-display text-3xl font-bold ${WORLD_INK}`}
				>
					<span class="sr-only">{count()} commas</span>
					<Letters text={",".repeat(drawn())} class="text-4xl" />
					<Show when={count() > DRAWN}>
						<span aria-hidden="true">{count()}</span>
					</Show>
				</p>
			)}
		</Show>
	);
}
