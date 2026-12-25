import { createSignal, For, onCleanup, onMount } from "solid-js";
import type { Bus } from "@/lib/game/sound/ride-sound";
import { typedLetter } from "@/lib/game/typed-letter";
import { DEFAULT_OPTIONS, type Options } from "@/lib/game-options";
import Stones from "../Stones";
import Control, { type Value } from "./Control";
import { ALOUD, type Line, linesOf, PAGES, type PageId, RESET } from "./lines";
import { NOTHING, typeName } from "./typed-name";

interface OptionsMenuProps {
	options: Options;
	/** The site's own switch for sound. */
	isAloud: boolean;
	onChange: (options: Options) => void;
	onAloud: (isAloud: boolean) => void;
	/** Plays a little of one part of the sound. */
	onSample: (bus: Bus) => void;
	onClose: () => void;
}

const ALOUD_LINE: Line = {
	name: ALOUD,
	says: "the game is heard, and so are the site's keys. 0 does this anywhere",
	kind: "switch",
	key: ALOUD,
};
const CONTROLS = "input:checked, input:not([type=radio])";

/**
 * How the game sounds, looks and plays, set in stones beside the ride that
 * waits, so that a change is seen and heard at once. Everything can be reached
 * with the arrows, or by typing what it is called.
 */
export default function OptionsMenu(props: OptionsMenuProps) {
	let dialog: HTMLDialogElement | undefined;
	let list: HTMLUListElement | undefined;
	const [page, setPage] = createSignal<PageId>("sound");
	const [typed, setTyped] = createSignal(NOTHING);
	const lines = () => [
		...(page() === "sound" ? [ALOUD_LINE] : []),
		...linesOf(page()),
	];
	const names = () => [
		...lines().map(({ name }) => name),
		RESET,
		...PAGES.map(({ id }) => id),
	];
	const litOf = (name: string) =>
		typed().name === name ? typed().typed.length : 0;

	onMount(() => {
		const before = document.activeElement;
		dialog?.showModal();
		goTo(0);
		onCleanup(() => {
			if (before instanceof HTMLElement) before.focus({ preventScroll: true });
		});
	});

	// ---- what is set

	const valueFor = ({ key }: Line): Value =>
		key === ALOUD
			? props.isAloud
			: (props.options[page()] as unknown as Record<string, Value>)[key];

	function change({ key, ...line }: Line, value: Value) {
		if (key === ALOUD) return props.onAloud(value === true);
		const now = { ...props.options[page()], [key]: value };
		props.onChange({ ...props.options, [page()]: now });
		if (line.kind !== "switch" && line.sample) props.onSample(line.sample);
	}

	const reset = () =>
		props.onChange({ ...props.options, [page()]: DEFAULT_OPTIONS[page()] });

	// ---- getting about

	const rows = () => [...(list?.children ?? [])];
	const here = () =>
		rows().findIndex((row) => row.contains(document.activeElement));
	const goTo = (index: number) => {
		const all = rows();
		const row = all[(index + all.length) % all.length];
		row
			?.querySelector<HTMLElement>(
				row.matches("[data-reset]") ? "button" : CONTROLS,
			)
			?.focus();
	};

	function open(id: PageId) {
		setPage(id);
		goTo(0);
	}

	/** Goes to whatever has just been typed whole. */
	function type(letter: string) {
		const now = typeName(typed(), letter, names());
		if (now.typed !== now.name) return setTyped(now);
		setTyped(NOTHING);
		const index = names().indexOf(now.name);
		if (index < rows().length) goTo(index);
		else open(now.name as PageId);
	}

	function onKeyDown(event: KeyboardEvent) {
		// the ride behind hears none of this
		event.stopPropagation();
		const { key, target } = event;
		const isSwitch =
			target instanceof HTMLInputElement && target.type === "checkbox";
		const step = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
		if (step) goTo(here() + step);
		else if (isSwitch && (key === "ArrowLeft" || key === "ArrowRight")) {
			if (target.checked !== (key === "ArrowLeft")) target.click();
		} else if (isSwitch && key === "Enter") target.click();
		else if (key === "Escape" && typed().typed) setTyped(NOTHING);
		else if (event.code === "Digit0" || event.code === "Numpad0") {
			if (!event.repeat) props.onAloud(!props.isAloud);
		} else {
			const letter = typedLetter(event);
			if (letter === null || (letter === " " && !typed().typed)) return;
			type(letter);
		}
		event.preventDefault();
	}

	return (
		<dialog
			ref={dialog}
			data-testid="game-options"
			aria-labelledby="game-options-title"
			class="m-0 ml-auto h-dvh max-h-none w-[min(38rem,100vw)] max-w-none overflow-hidden bg-transparent bg-linear-to-l from-[#14110f]/97 from-90% to-[#14110f]/0 px-6 py-8 font-display text-[#fbf0d6] outline-none backdrop:bg-transparent sm:pl-12"
			onKeyDown={onKeyDown}
			onClose={() => props.onClose()}
		>
			<h2 id="game-options-title" class="sr-only">
				settings
			</h2>
			<div class="flex h-full flex-col gap-6">
				<nav aria-label="Pages of settings">
					<ul class="flex flex-wrap items-end gap-x-5 gap-y-3">
						<For each={PAGES}>
							{({ id }) => (
								<li>
									<button
										type="button"
										aria-label={id}
										aria-current={page() === id ? "page" : undefined}
										class="rounded-sm p-1 outline-none transition-[opacity,translate] hover:opacity-100 focus-visible:ring-2 focus-visible:ring-[#ff6a1a] motion-reduce:transition-none"
										classList={{
											"opacity-50": page() !== id,
											"-translate-y-1": page() === id,
										}}
										onClick={() => open(id)}
									>
										<Stones text={id} size={27} lit={litOf(id)} isSaid />
									</button>
								</li>
							)}
						</For>
					</ul>
				</nav>
				<ul
					ref={list}
					class="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto"
				>
					<For each={lines()}>
						{(line) => (
							<li class="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-md border-l-4 border-transparent py-2 pr-2 pl-3 focus-within:border-[#ff6a1a] focus-within:bg-[#fbf0d6]/[0.07]">
								<span class="flex min-w-44 flex-1 flex-col items-start gap-1.5">
									<Stones
										text={line.name}
										size={20}
										lit={litOf(line.name)}
										isSaid
									/>
									<span
										id={`option-${line.key}-says`}
										class="text-sm text-[#fbf0d6]/75"
									>
										{line.says}
									</span>
								</span>
								<Control
									line={line}
									value={valueFor(line)}
									describedBy={`option-${line.key}-says`}
									onChange={(value) => change(line, value)}
								/>
							</li>
						)}
					</For>
					<li
						data-reset
						class="mt-3 rounded-md border-l-4 border-transparent py-2 pl-3 focus-within:border-[#ff6a1a] focus-within:bg-[#fbf0d6]/[0.07]"
					>
						<button
							type="button"
							aria-label={`${RESET}: this page`}
							class="cursor-pointer outline-none"
							onClick={reset}
						>
							<Stones text={RESET} size={17} lit={litOf(RESET)} isSaid />
						</button>
					</li>
				</ul>
				<p class="flex items-baseline justify-between gap-4 text-sm text-[#fbf0d6]/75">
					<span>Arrows, or type what a line is called.</span>
					<button
						type="button"
						class="cursor-pointer rounded-sm px-1 underline underline-offset-4 outline-none hover:text-[#fbf0d6] focus-visible:ring-2 focus-visible:ring-[#ff6a1a]"
						onClick={() => dialog?.close()}
					>
						back (Esc)
					</button>
				</p>
			</div>
		</dialog>
	);
}
