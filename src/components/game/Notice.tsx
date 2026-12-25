import { For, Show } from "solid-js";
import type { Notice as Told } from "@/lib/game/notices";

/** One thing said over the world, set as the road is set: a stone for each
 * letter. */
export default function Notice(props: { now: Told | null }) {
	return (
		<Show when={props.now} keyed>
			{({ kind, title, text }) => (
				<p
					data-testid="game-notice"
					class="pointer-events-none absolute inset-x-0 top-[7vh] grid justify-items-center gap-3 font-display motion-safe:animate-[notice-in_0.32s_cubic-bezier(0.3,1.5,0.5,1)]"
				>
					<Stones
						text={title}
						size={kind === "news" ? 46 : 34}
						isGold={kind === "commas"}
					/>
					<Show when={text}>
						<Stones text={text} size={23} />
					</Show>
				</p>
			)}
		</Show>
	);
}

function Stones(props: { text: string; size: number; isGold?: boolean }) {
	return (
		<span
			class="stones"
			classList={{ gold: props.isGold }}
			style={{
				"font-size": `min(${props.size}px, ${(props.size / 9).toFixed(2)}vw)`,
			}}
		>
			<span class="sr-only">{props.text}</span>
			<For each={props.text.split(" ")}>
				{(word) => (
					<span aria-hidden="true">
						<For each={[...word]}>{(letter) => <i>{letter}</i>}</For>
					</span>
				)}
			</For>
		</span>
	);
}
