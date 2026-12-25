import { For, Match, Show, Switch } from "solid-js";
import { CHOICES, type Options } from "@/lib/game-options";
import Stones from "../Stones";
import Lettering from "./Lettering";
import type { Line } from "./lines";

export type Value = number | boolean | string;

interface ControlProps {
	line: Line;
	value: Value;
	/** Of the words that say what the line does. */
	describedBy: string;
	onChange: (value: Value) => void;
}

/** Blocks in a row of a level: a tenth each. */
const TENTHS = Array.from({ length: 10 }, (_, i) => i);
const STEP = 0.05;

/**
 * A real control, so that Tab, a screen reader and a finger find what they
 * know, under stones that show how it is set.
 */
export default function Control(props: ControlProps) {
	return (
		<Switch>
			<Match when={props.line.kind === "level"}>
				<span class="relative inline-flex">
					<span aria-hidden="true" class="inline-flex items-end gap-[3px]">
						<For each={TENTHS}>
							{(i) => (
								<span
									class="peg"
									classList={{ on: Number(props.value) * 10 > i + 0.25 }}
									style={{ height: `${13 + i * 1.6}px` }}
								/>
							)}
						</For>
					</span>
					<input
						type="range"
						min={0}
						max={1}
						step={STEP}
						value={Number(props.value)}
						aria-label={props.line.name}
						aria-describedby={props.describedBy}
						aria-valuetext={`${Math.round(Number(props.value) * 100)}%`}
						class="absolute -inset-y-2 inset-x-0 m-0 cursor-pointer opacity-0"
						onInput={(event) =>
							props.onChange(event.currentTarget.valueAsNumber)
						}
					/>
				</span>
			</Match>
			<Match when={props.line.kind === "switch"}>
				<label class="relative inline-flex cursor-pointer gap-2">
					<input
						type="checkbox"
						role="switch"
						checked={props.value === true}
						aria-checked={props.value === true}
						aria-label={props.line.name}
						aria-describedby={props.describedBy}
						class="absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0"
						onChange={(event) => props.onChange(event.currentTarget.checked)}
					/>
					<Word text="on" isChosen={props.value === true} />
					<Word text="off" isChosen={props.value !== true} />
				</label>
			</Match>
			<Match when={props.line.kind === "choice" && props.line}>
				{(line) => {
					const { key, called, isMaterial } = line() as Extract<
						Line,
						{ kind: "choice" }
					>;
					return (
						<fieldset
							class="flex flex-wrap justify-end gap-2"
							aria-describedby={props.describedBy}
						>
							<legend class="sr-only">{props.line.name}</legend>
							<For each={[...CHOICES[key as keyof typeof CHOICES]]}>
								{(choice, i) => (
									<label class="relative inline-flex cursor-pointer">
										<input
											type="radio"
											name={`option-${key}`}
											checked={props.value === choice}
											aria-label={called[i()]}
											class="absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0"
											onChange={() => props.onChange(choice)}
										/>
										<Word
											text={called[i()]}
											isChosen={props.value === choice}
											material={isMaterial ? called[i()] : undefined}
											face={isFace(key, choice) ? choice : undefined}
										/>
									</label>
								)}
							</For>
						</fieldset>
					);
				}}
			</Match>
		</Switch>
	);
}

const isFace = (
	key: string,
	choice: unknown,
): choice is Options["words"]["face"] => key === "face";

interface WordProps {
	text: string;
	isChosen: boolean;
	/** Set in this instead, and underlined when it is chosen. */
	material?: string;
	/** The same, in letters cut like this. */
	face?: Options["words"]["face"];
}

const Word = (props: WordProps) => (
	<span
		class={props.material ? `made-of-${props.material}` : undefined}
		classList={{
			"opacity-45": !props.isChosen,
			"border-b-2 border-[#ffcf73] pb-1":
				!!(props.material || props.face) && props.isChosen,
		}}
	>
		<Show
			when={props.face}
			fallback={
				<Stones
					text={props.text}
					size={17}
					isGold={props.isChosen && !props.material}
					isSaid
				/>
			}
		>
			{(face) => <Lettering text={props.text} face={face()} />}
		</Show>
	</span>
);
