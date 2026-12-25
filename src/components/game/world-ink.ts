/** The colours of the road's own letters and blocks. */
export const INK = {
	cream: "#fbf0d6",
	dark: "#1d1714",
	/** A letter of a name that has been typed. */
	typed: "#ff6a1a",
	/** The next letter, on the road and on a block that offers a word. */
	lit: "#ffb35c",
	litOnBlock: "#a83a08",
	block: "#e9dcbd",
} as const;

/**
 * Text written straight onto the world, where the light changes from snow to
 * dusk and no theme colour can be relied on: the cream and dark of the road's
 * own letters, with an edge dark enough to read on either.
 */
export const WORLD_INK =
	"text-[#fbf0d6] [text-shadow:0_0_2px_#1d1714,0_0_6px_#1d1714,0_2px_14px_#1d1714cc]";

/** A plate for small print and controls on the world: the road's dark brown. */
export const WORLD_PLATE =
	"bg-[#1d1714]/85 text-[#fbf0d6] ring-1 ring-[#fbf0d6]/15 backdrop-blur-sm";
