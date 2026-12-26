import {
	createMemo,
	createSignal,
	For,
	onCleanup,
	onMount,
	Show,
} from "solid-js";
import type { Name, Names } from "@/lib/game/choosing/names";
import { along } from "@/lib/game/choosing/names";
import { face, outline, seenIn } from "@/lib/game/choosing/standing";
import type { Outlines } from "@/lib/game/road/letters";
import { INK } from "./world-ink";

interface QuestionProps {
	names: Names;
	/** Counts the keys, because `names` is plain. */
	keys: number;
	/** The picture is there, with the same letters in the same places. */
	taken: boolean;
	/** The wide and open letters, which most never ask for. */
	isClear: boolean;
}

/** How far a letter rises when it has been typed, in metres of the road. */
const RISES = 0.1;
/** The country's own grey, before there is a country. */
const EVENING = "#4b5055";

type Way = "lit" | "plain" | "low";

/** How letter `k` of a name looks. The names nobody is typing step back. */
function wayOf({ open, cur, typed }: Names, name: Name, k: number): Way {
	if (open[cur] === name) return k < typed ? "lit" : "plain";
	if (cur >= 0) return "low";
	return k === 0 ? "lit" : "plain";
}

/**
 * The first half second: the names as plain letters, exactly where and as large
 * as the blocks of the road will stand, and they answer at once. When the
 * picture has come it shows through behind them, and they are gone.
 */
export default function Question(props: QuestionProps) {
	const [size, setSize] = createSignal([innerWidth, innerHeight] as const);
	onMount(() => {
		const resized = () => setSize([innerWidth, innerHeight]);
		window.addEventListener("resize", resized);
		onCleanup(() => window.removeEventListener("resize", resized));
	});

	const [cut, setCut] = createSignal<Outlines>();
	onMount(async () => {
		if (!props.isClear) return;
		const { OUTLINES } = await import("@/lib/game/road/faces/clear");
		setCut(OUTLINES);
	});

	const letters = createMemo(() => {
		const [width, height] = size();
		const see = seenIn(width, height);
		return props.names.open.flatMap((name) => {
			const spot = props.names.spot(name.id);
			const middles = along(name.id, spot);
			return [...name.id].map((letter, k) => {
				const path = outline(letter, cut())
					.map((ring) => {
						const points = ring.map((point) =>
							see(face(middles[k], spot, point))
								.map((at) => at.toFixed(1))
								.join(" "),
						);
						return `M${points.join("L")}Z`;
					})
					.join("");
				const [fromX, fromY] = see(face(middles[k], spot, [0, 0]));
				const [toX, toY] = see(face(middles[k], spot, [0, 0], RISES));
				return { name, k, path, rise: [toX - fromX, toY - fromY] as const };
			});
		});
	});
	const way = (name: Name, k: number) => {
		props.keys;
		return wayOf(props.names, name, k);
	};
	const moved = (rise: readonly [number, number], now: Way) => {
		const by = now === "lit" ? 1 : now === "low" ? -1.3 : 0;
		return `translate(${(rise[0] * by).toFixed(1)}px, ${(rise[1] * by).toFixed(1)}px)`;
	};

	return (
		<svg
			data-testid="game-question"
			aria-hidden="true"
			viewBox={`0 0 ${size()[0]} ${size()[1]}`}
			class="absolute inset-0 size-full transition-colors duration-500"
			style={{ "background-color": props.taken ? "transparent" : EVENING }}
		>
			<Show when={!props.taken}>
				<For each={letters()}>
					{({ name, k, path, rise }) => (
						<path
							d={path}
							class="motion-safe:transition-transform motion-safe:duration-100"
							fill={way(name, k) === "lit" ? INK.typed : INK.cream}
							opacity={way(name, k) === "low" ? 0.4 : 1}
							style={{ transform: moved(rise, way(name, k)) }}
						/>
					)}
				</For>
			</Show>
		</svg>
	);
}
