/**
 * Extract clean plain text from Standard Ebooks chapter XHTML.
 *
 * Only extracts content from <section ... epub:type="chapter"> elements,
 * ignoring navigation, colophons, imprints, and other non-chapter content.
 *
 * Uses regex-based parsing to avoid DOM/namespace issues across environments.
 */
export function extractTextFromXHTML(xhtml: string): string {
	// Find chapter sections — SE marks them with epub:type containing "chapter"
	const chapterRegex =
		/<section[^>]*epub:type="[^"]*chapter[^"]*"[^>]*>([\s\S]*?)<\/section>/gi;
	const chapters: string[] = [];

	for (const match of xhtml.matchAll(chapterRegex)) {
		chapters.push(match[1]);
	}

	if (chapters.length === 0) return "";

	const paragraphs: string[] = [];

	for (const chapter of chapters) {
		// Extract text from <p> and <blockquote> elements (not headings for body text)
		const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
		for (const pMatch of closeTitle(chapter).matchAll(pRegex)) {
			const text = stripTags(pMatch[1]).trim();
			if (text) {
				paragraphs.push(text);
			}
		}
	}

	const raw = paragraphs.join(" ");
	return normalizeBookText(raw);
}

/** Terminal punctuation, with any closing quotes or brackets after it. */
const ENDS_CLOSED = /[.!?:;,\u2026\u2014-]["'\u2019\u201D)\]]*$/;

/**
 * End each line of the chapter's title (its <hgroup>) with a full stop, so it
 * does not run into the first sentence. A <header> can also hold an epigraph
 * or a bridgehead, which keep the author's own punctuation. The stop joins the
 * last word rather than adding one: saved positions are word offsets, so the
 * number of words must not change.
 */
function closeTitle(chapter: string): string {
	return chapter.replace(/<hgroup\b[^>]*>[\s\S]*?<\/hgroup>/gi, (title) =>
		title.replace(
			/(<p[^>]*>)([\s\S]*?)(<\/p>)/gi,
			(line, open, inner, close) => {
				const text = stripTags(inner).trim();
				return !text || ENDS_CLOSED.test(text)
					? line
					: `${open}${inner.trimEnd()}.${close}`;
			},
		),
	);
}

/**
 * Extract the chapter title from Standard Ebooks chapter XHTML.
 * Looks for h2/h3 elements within a chapter section.
 */
export function extractChapterTitle(xhtml: string): string {
	// Find chapter section
	const chapterMatch =
		/<section[^>]*epub:type="[^"]*chapter[^"]*"[^>]*>([\s\S]*?)<\/section>/i.exec(
			xhtml,
		);
	if (!chapterMatch) return "Untitled Chapter";

	const content = chapterMatch[1];

	// Try h2 first, then h3
	const headingMatch =
		/<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(content) ??
		/<h3[^>]*>([\s\S]*?)<\/h3>/i.exec(content);

	if (!headingMatch) return "Untitled Chapter";

	const title = stripTags(headingMatch[1]).trim();
	return title || "Untitled Chapter";
}

/**
 * Strip all HTML tags from a string, preserving text content.
 */
function stripTags(html: string): string {
	return html.replace(/<[^>]+>/g, "");
}

/**
 * Normalize text extracted from XHTML for typing practice:
 * - Smart quotes → straight quotes
 * - Em dashes → --
 * - Word joiners and zero-width spaces removed
 * - Multiple whitespace collapsed
 */
function normalizeBookText(text: string): string {
	return (
		text
			// Smart double quotes → straight
			.replace(/[\u201C\u201D\u201E\u201F]/g, '"')
			// Smart single quotes / apostrophes → straight
			.replace(/[\u2018\u2019\u201A\u201B]/g, "'")
			// Em dash (with optional word joiners) → --
			.replace(/[\u2060]?\u2014[\u2060]?/g, "--")
			// En dash → -
			.replace(/\u2013/g, "-")
			// Ellipsis character → ...
			.replace(/\u2026/g, "...")
			// Remove word joiners and zero-width spaces
			.replace(/[\u2060\u200B\uFEFF]/g, "")
			// Collapse multiple spaces/whitespace
			.replace(/\s+/g, " ")
			.trim()
	);
}
