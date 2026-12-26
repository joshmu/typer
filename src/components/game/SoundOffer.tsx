interface SoundOfferProps {
	onSound: () => void;
	onNo: () => void;
}

const BUTTON =
	"pointer-events-auto cursor-pointer rounded-md px-1.5 py-0.5 outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-current";

/** The game is silent until somebody asks for sound, so it says once that there
 * is some. It takes no key from whoever is typing a name. */
export default function SoundOffer(props: SoundOfferProps) {
	return (
		<span data-testid="game-sound-offer" class="mt-1 block text-base">
			<button
				type="button"
				aria-keyshortcuts="0"
				class={BUTTON}
				onClick={() => props.onSound()}
			>
				Press <b class="font-bold">0</b> for sound. Headphones help.
			</button>
			<button type="button" class={BUTTON} onClick={() => props.onNo()}>
				No, thanks
			</button>
		</span>
	);
}
