import { normalizeText } from "./normalizer";

/** Standard Ebooks marks a chapter with an epub:type containing "chapter". */
const CHAPTER =
	/<section[^>]*epub:type="[^"]*chapter[^"]*"[^>]*>([\s\S]*?)<\/section>/gi;
/** The text of the book on a page, without the site's own header and footer. */
const BODY_MATTER =
	/<main[^>]*epub:type="[^"]*bodymatter[^"]*"[^>]*>([\s\S]*?)<\/main>/i;

/**
 * The parts of a page to type: its chapters, or the whole page when it has
 * none, since stories, poems and the parts of some books carry other marks.
 * Front and back matter (prefaces, notes, the colophon) gives nothing.
 */
function typedParts(xhtml: string): string[] {
	const chapters = [...xhtml.matchAll(CHAPTER)].map((match) => match[1]);
	if (chapters.length > 0) return chapters;
	const body = BODY_MATTER.exec(xhtml);
	return body ? [body[1]] : [];
}

/**
 * Extract clean plain text from a page of a Standard Ebooks book, or "" when
 * the page has nothing to type.
 *
 * Uses regex-based parsing to avoid DOM/namespace issues across environments.
 */
export function extractTextFromXHTML(xhtml: string): string {
	const paragraphs: string[] = [];

	for (const part of typedParts(xhtml)) {
		// Extract text from <p> and <blockquote> elements (not headings for body text)
		const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
		for (const pMatch of closeTitle(part).matchAll(pRegex)) {
			const text = stripTags(pMatch[1]).trim();
			if (text) {
				paragraphs.push(text);
			}
		}
	}

	const raw = paragraphs.join(" ");
	return normalizeText(raw);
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
 * Extract the chapter title from a page of a Standard Ebooks book: the first
 * h2, or else h3, in the text to type.
 */
export function extractChapterTitle(xhtml: string): string {
	const [content] = typedParts(xhtml);
	if (content === undefined) return "Untitled Chapter";

	// Try h2 first, then h3
	const headingMatch =
		/<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(content) ??
		/<h3[^>]*>([\s\S]*?)<\/h3>/i.exec(content);

	if (!headingMatch) return "Untitled Chapter";

	const title = stripTags(headingMatch[1]).replace(/\s+/g, " ").trim();
	return title || "Untitled Chapter";
}

/**
 * Strip all HTML tags from a string, preserving text content.
 */
function stripTags(html: string): string {
	return html.replace(/<[^>]+>/g, "");
}
