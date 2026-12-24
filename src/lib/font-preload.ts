/** The font files every page paints with; the Latin Extended ones load on demand. */
const EVERY_PAGE = [
	"roboto-mono-latin-wght-normal",
	"urbanist-latin-wght-normal",
];

/**
 * Preload tags for the built font files, so they download beside the
 * stylesheet that names them and are ready when the app first paints.
 */
export function fontPreloads(files: string[]) {
	return EVERY_PAGE.map((name) => {
		const file = files.find((f) => f.includes(name) && f.endsWith(".woff2"));
		if (!file) throw new Error(`No built font matches ${name}`);
		return {
			tag: "link",
			attrs: {
				rel: "preload",
				href: `/${file}`,
				as: "font",
				type: "font/woff2",
				crossorigin: "",
			},
			injectTo: "head-prepend" as const,
		};
	});
}
