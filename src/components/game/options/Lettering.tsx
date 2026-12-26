import { createResource, For, Show } from "solid-js";
import { blockWidth, contours, UNIT } from "@/lib/game/road/letters";

const FACES = {
	game: () => import("@/lib/game/road/faces/game"),
	clear: () => import("@/lib/game/road/faces/clear"),
};
/** In metres of the road, above and below the line the letters stand on. */
const TALL = 0.95;
const DEEP = 0.3;
/** Letters stand closer here than on their blocks. */
const CLOSER = 0.12;

/** A word in the road's own letters, cut as they are on it. */
export default function Lettering(props: {
	text: string;
	face: keyof typeof FACES;
}) {
	const [cut] = createResource(() => FACES[props.face]());
	const letters = () => {
		const outlines = cut()?.OUTLINES;
		if (!outlines) return { width: 0, paths: [] };
		let width = 0;
		const paths = [...props.text].map((letter) => {
			const { left, right } = outlines[letter];
			const room = blockWidth(letter) - CLOSER;
			const from = width + (room - (right - left) * UNIT) / 2;
			width += room;
			return contours(letter, 6, outlines)
				.map((ring) => {
					const points = ring.map(
						([x, y]) =>
							`${(from + (x - left) * UNIT).toFixed(3)} ${(TALL - y * UNIT).toFixed(3)}`,
					);
					return `M${points.join("L")}Z`;
				})
				.join("");
		});
		return { width, paths };
	};
	return (
		<Show when={letters().width}>
			{(width) => (
				<svg
					aria-hidden="true"
					class="h-7"
					viewBox={`0 0 ${width()} ${TALL + DEEP}`}
					fill="currentColor"
					fill-rule="evenodd"
				>
					<For each={letters().paths}>{(path) => <path d={path} />}</For>
				</svg>
			)}
		</Show>
	);
}
