function channel(value: number): number {
	const c = value / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a #rrggbb colour, 0 (black) to 1 (white). */
export function relativeLuminance(hex: string): number {
	const n = Number.parseInt(hex.slice(1), 16);
	return (
		0.2126 * channel((n >> 16) & 255) +
		0.7152 * channel((n >> 8) & 255) +
		0.0722 * channel(n & 255)
	);
}

/** WCAG contrast ratio between two #rrggbb colours, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
	const la = relativeLuminance(a);
	const lb = relativeLuminance(b);
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** A #rrggbb colour laid over another at an alpha, as the browser paints it. */
export function mixHex(over: string, under: string, alpha: number): string {
	const channels = [1, 3, 5].map((i) => {
		const a = Number.parseInt(over.slice(i, i + 2), 16);
		const b = Number.parseInt(under.slice(i, i + 2), 16);
		return Math.round(a * alpha + b * (1 - alpha))
			.toString(16)
			.padStart(2, "0");
	});
	return `#${channels.join("")}`;
}
