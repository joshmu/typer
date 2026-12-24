import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import type { BookMeta } from "@/lib/core/types/book";
import BookCard from "./BookCard";
import BookThumb from "./BookThumb";

const book: BookMeta = {
	id: "george-eliot/middlemarch",
	title: "Middlemarch",
	author: "George Eliot",
	description: "",
	language: "en",
	wordCount: 0,
	coverUrl: "https://example.test/cover.jpg",
	coverHeroUrl: "https://example.test/hero.jpg",
	chapters: [],
	datePublished: "",
	dateModified: "",
};

describe("book covers", () => {
	it("are drawn, never fetched, even when the book names an image", () => {
		const { container } = render(() => (
			<>
				<BookCard book={book} percent={0} onClick={() => {}} />
				<BookThumb book={book} />
			</>
		));
		expect(container.querySelector("img")).toBeNull();
		expect(container.innerHTML).not.toContain("example.test");
	});

	it("print the title and author", () => {
		render(() => <BookCard book={book} percent={0} onClick={() => {}} />);
		const cover = screen.getByTestId("book-cover");
		expect(cover).toHaveTextContent("Middlemarch");
		expect(cover).toHaveTextContent("George Eliot");
	});

	it("carry the title's initial at thumbnail size", () => {
		const { container } = render(() => <BookThumb book={book} />);
		expect(container).toHaveTextContent(/^M$/);
	});
});
