import { For } from "solid-js";

interface StonesProps {
	text: string;
	/** Pixels, and less on a narrow window. */
	size: number;
	isGold?: boolean;
	/** So many letters have been typed. */
	lit?: number;
	/** Whatever it stands in has said it already. */
	isSaid?: boolean;
}

/** Words set as the road is set: a stone for each letter. */
export default function Stones(props: StonesProps) {
	const words = () => {
		let at = 0;
		return props.text.split(" ").map((word) => {
			const letters = [...word].map((letter) => ({ letter, at: at++ }));
			at++;
			return letters;
		});
	};
	return (
		<span
			class="stones"
			classList={{ gold: props.isGold }}
			style={{
				"font-size": `min(${props.size}px, ${(props.size / 9).toFixed(2)}vw)`,
			}}
			aria-hidden={props.isSaid ? "true" : undefined}
		>
			{!props.isSaid && <span class="sr-only">{props.text}</span>}
			<For each={words()}>
				{(word) => (
					<span aria-hidden="true">
						<For each={word}>
							{({ letter, at }) => (
								<i classList={{ lit: at < (props.lit ?? 0) }}>{letter}</i>
							)}
						</For>
					</span>
				)}
			</For>
		</span>
	);
}
