interface SoundControlProps {
	on: boolean;
	onToggle: (on: boolean) => void;
	onOptions: () => void;
}

const BUTTON =
	"rounded-md px-2 py-1 outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-current";

/** The site's sound switch, which the key 0 is too, and the way to everything
 * else that can be set. */
export default function SoundControl(props: SoundControlProps) {
	return (
		<>
			<button
				type="button"
				aria-pressed={props.on}
				aria-keyshortcuts="0"
				data-testid="game-sound"
				class={BUTTON}
				onClick={() => props.onToggle(!props.on)}
			>
				{props.on ? "sound on" : "sound off"}
			</button>
			<button
				type="button"
				data-testid="game-settings"
				class={BUTTON}
				onClick={() => props.onOptions()}
			>
				settings
			</button>
		</>
	);
}
