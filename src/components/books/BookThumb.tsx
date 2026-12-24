import { coverDesign, coverInitial } from "@/lib/book-cover";
import type { BookMeta } from "@/lib/core/types/book";
import { BOOK_SERIF } from "./typography";

/**
 * A small cover for rows. A title would be unreadable at this size, so it
 * carries the title's initial on the book's own cloth.
 */
export default function BookThumb(props: { book: BookMeta; class?: string }) {
	const design = () => coverDesign(props.book.id);
	return (
		<div
			class={`@container relative grid aspect-[2/3] shrink-0 place-items-center overflow-hidden rounded-[3px] shadow-sm ring-1 ring-text/10 ${props.class ?? "w-8"}`}
			style={{ background: design().ground, color: design().ink }}
			aria-hidden="true"
		>
			<span
				class="absolute inset-[8cqi] rounded-[1px] border"
				style={{ "border-color": design().art }}
			/>
			<span class={`${BOOK_SERIF} text-[56cqi] leading-none font-semibold`}>
				{coverInitial(props.book.title)}
			</span>
		</div>
	);
}
