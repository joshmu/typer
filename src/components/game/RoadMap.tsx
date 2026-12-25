import { For } from "solid-js";
import type { MapStop, Pockets } from "@/lib/game/pockets";

/** Of the drawing, in its own units: a column of stops, a step up or down, the
 * second of two beside each other, and the first stop from the corner. */
const COLUMN = 156;
const LEVEL = 72;
const BESIDE = 30;
const LEFT = 60;
const RIGHT = 60;
const MIDDLE = 110;
const HEIGHT = 235;
/** How far a road bends on its way to the next column. */
const BEND = 60;
/** Columns that are shown at once, and how many of those are behind. */
const SHOWN = 6;
const BEHIND = 2;

const LOOK = {
	me: "fill-text stroke-text",
	gone: "fill-primary stroke-primary",
	ahead: "fill-text-sub stroke-text-sub",
	off: "fill-text/15 stroke-text/15",
};

const radius = ({ boss, way }: MapStop) => (boss ? 13 : way === "me" ? 10 : 6);

/** The road behind and ahead, from left to right, with the high road above. */
export default function RoadMap(props: { pockets: Pockets }) {
	const last = () => Math.max(...props.pockets.stops.map(({ col }) => col));
	const first = () => {
		const here = props.pockets.stops.find(({ way }) => way === "me")?.col ?? 0;
		return Math.max(0, Math.min(here - BEHIND, last() - SHOWN + 1));
	};
	const stops = () =>
		props.pockets.stops.filter(
			({ col }) => col >= first() && col < first() + SHOWN,
		);
	const width = LEFT + (SHOWN - 1) * COLUMN + RIGHT;
	const placeOf = ({ col, level, lane }: MapStop) => ({
		x: LEFT + (col - first()) * COLUMN,
		y: MIDDLE - level * LEVEL + lane * BESIDE,
	});
	const line = (from: string, to: string) => {
		const find = (id: string) => stops().find((stop) => stop.id === id);
		const [a, b] = [find(from), find(to)].map((stop) => stop && placeOf(stop));
		if (!a || !b) return "";
		return `M${a.x} ${a.y}C${a.x + BEND} ${a.y} ${b.x - BEND} ${b.y} ${b.x} ${b.y}`;
	};
	/** The same in words, for whoever can't see it. */
	const told = () => {
		const signs = stops().flatMap(({ sign }) => (sign ? [sign] : []));
		return `The road. I am at ${props.pockets.where}. Ahead: ${signs.join(", ")}.`;
	};
	return (
		<svg
			data-testid="game-map"
			role="img"
			aria-label={told()}
			viewBox={`0 0 ${width} ${HEIGHT}`}
			class="h-auto w-full min-w-[36rem] font-display"
		>
			<For each={props.pockets.roads}>
				{({ from, to, way }) => (
					<path
						d={line(from, to)}
						class={LOOK[way]}
						fill="none"
						style={{ fill: "none" }}
						stroke-width={way === "gone" ? 4 : 2.5}
					/>
				)}
			</For>
			<For each={stops()}>
				{(stop) => {
					const { x, y } = placeOf(stop);
					return (
						<circle cx={x} cy={y} r={radius(stop)} class={LOOK[stop.way]} />
					);
				}}
			</For>
			{/* last, so that no stop or road lies over a word */}
			<For each={stops().filter(({ sign }) => sign)}>
				{(stop) => {
					const { x, y } = placeOf(stop);
					return (
						<text
							x={x}
							y={y - radius(stop) - 5}
							text-anchor="middle"
							class="fill-text stroke-bg text-[15px] font-medium"
							stroke-width="5"
							paint-order="stroke"
						>
							{stop.sign}
						</text>
					);
				}}
			</For>
		</svg>
	);
}
