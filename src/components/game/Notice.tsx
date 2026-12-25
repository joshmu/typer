import { Show } from "solid-js";
import type { Notice as Told } from "@/lib/game/notices";
import Stones from "./Stones";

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
