import { createMemo } from "solid-js";
import { outline } from "@/lib/come-true/choosing/standing";
import { blockWidth, UNIT } from "@/lib/come-true/road/letters";

/** From a block's width to what a line of plain letters needs. */
const CLOSE = 0.82;
/** Between two words, which on the road have a block to themselves. */
const GAP = 0.32;
/** From the baseline, in font units: how high a line reaches, and how low. */
const TOP = 1100 * UNIT;
const BOTTOM = -320 * UNIT;

interface LettersProps {
	/** Small letters and what else the road can show. Anything else is a gap. */
	text: string;
	class?: string;
}

/** Words in the letters that the road is made of, as tall as their line. */
export default function Letters(props: LettersProps) {
	const drawn = createMemo(() => {
		let edge = 0;
		let path = "";
		for (const letter of props.text.toLowerCase()) {
			const width = letter === " " ? GAP : blockWidth(letter) * CLOSE;
			for (const ring of outline(letter)) {
				const points = ring.map(
					([x, y]) => `${(edge + width / 2 + x).toFixed(3)} ${(-y).toFixed(3)}`,
				);
				path += `M${points.join("L")}Z`;
			}
			edge += width;
		}
		return { path, width: edge };
	});
	return (
		<svg
			role="img"
			aria-label={props.text}
			viewBox={`0 ${-TOP} ${drawn().width} ${TOP - BOTTOM}`}
			class={`inline-block h-[1.1em] max-w-full ${props.class ?? ""}`}
			fill="currentColor"
			fill-rule="nonzero"
		>
			<path d={drawn().path} />
		</svg>
	);
}
