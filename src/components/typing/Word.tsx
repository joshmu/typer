import { createEffect, For } from "solid-js";
import type { WordState } from "@/lib/core/types";
import { characterClass } from "./character-class";

interface WordProps {
	word: WordState;
	isActive: boolean;
	activeCharIndex: number;
	ref?: (el: HTMLSpanElement) => void;
}

export default function Word(props: WordProps) {
	let wordRef: HTMLSpanElement | undefined;

	// Imperative class updates for performance — avoid per-character reactivity
	createEffect(() => {
		if (!wordRef) return;
		const word = props.word;
		const chars = wordRef.children;
		for (let i = 0; i < word.characters.length && i < chars.length; i++) {
			(chars[i] as HTMLElement).className = characterClass(
				word.characters[i].status,
				word.characters[i].mistakeCount,
			);
		}
		// Extra letters have no place in the text; they show on the space
		if (word.extra > 0) {
			chars[word.characters.length - 1].className = characterClass("extra", 0);
		}
	});

	return (
		<span
			ref={(el) => {
				wordRef = el;
				props.ref?.(el);
			}}
			class="inline"
			data-word-active={props.isActive}
		>
			<For each={props.word.characters}>
				{(char) => (
					<span class={characterClass(char.status, char.mistakeCount)}>
						{char.expected}
					</span>
				)}
			</For>
		</span>
	);
}
