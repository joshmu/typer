import { Show } from "solid-js";

interface SoundControlProps {
	on: boolean;
	/** 0 to 1. */
	volume: number;
	onToggle: (on: boolean) => void;
	onVolume: (volume: number) => void;
}

/** The site's sound switch, with how loud the game is while it is on. */
export default function SoundControl(props: SoundControlProps) {
	return (
		<span class="inline-flex items-center gap-2.5">
			<button
				type="button"
				aria-pressed={props.on}
				data-testid="game-sound"
				class="rounded-md px-2 py-1 outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-current"
				onClick={() => props.onToggle(!props.on)}
			>
				{props.on ? "sound on" : "sound off"}
			</button>
			<Show when={props.on}>
				<input
					type="range"
					min={0.05}
					max={1}
					step={0.05}
					value={props.volume}
					aria-label="Volume"
					class="h-1 w-24 accent-primary"
					onInput={(event) => props.onVolume(event.currentTarget.valueAsNumber)}
				/>
			</Show>
		</span>
	);
}
