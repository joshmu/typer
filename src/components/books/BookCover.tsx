import { Match, Switch } from "solid-js";
import {
	type CoverDesign,
	coverDesign,
	coverTitleSize,
	TITLE_LEADING,
	TITLE_WIDTH,
} from "@/lib/book-cover";
import type { BookMeta } from "@/lib/core/types/book";
import CoverArt from "./CoverArt";
import { BOOK_SERIF, LABEL_FACE } from "./typography";

type CoverBook = Pick<BookMeta, "id" | "title" | "author">;

/** Light on the cloth: a spine shadow and a soft top-left sheen. */
export const CLOTH_LIGHT =
	"linear-gradient(90deg, rgb(0 0 0 / 0.26), transparent 6%, rgb(255 255 255 / 0.05) 8%, transparent 12%), linear-gradient(160deg, rgb(255 255 255 / 0.07), transparent 45%, rgb(0 0 0 / 0.14))";

/** The title and author, sized to the cover's own width (cqi). */
function Lettering(props: { book: CoverBook; class?: string }) {
	return (
		<div
			class={`flex flex-col ${props.class ?? ""}`}
			style={{ width: `${TITLE_WIDTH}cqi` }}
		>
			<p
				class={`${BOOK_SERIF} font-semibold text-balance line-clamp-6 [overflow-wrap:anywhere]`}
				style={{
					"font-size": `${coverTitleSize(props.book.title)}cqi`,
					"line-height": TITLE_LEADING,
				}}
				data-testid="cover-title"
			>
				{props.book.title}
			</p>
			<p
				class={`${LABEL_FACE} mt-[4.5cqi] text-[max(0.6rem,6.2cqi)] leading-tight font-medium tracking-[0.08em] uppercase line-clamp-2`}
			>
				{props.book.author}
			</p>
		</div>
	);
}

/** A framed title page, with the motif as a printer's device. */
function Frame(props: { book: CoverBook; design: CoverDesign }) {
	return (
		<>
			<div class="absolute inset-[4.5cqi] rounded-[2px] border border-[var(--cover-art)]" />
			<div class="absolute inset-[6.5cqi] rounded-[1px] border border-[var(--cover-art)] opacity-45" />
			<div class="relative flex h-full flex-col items-center justify-center gap-[8cqi]">
				<div class="size-[27cqi] shrink-0 overflow-hidden rounded-full border border-[var(--cover-art)] text-[var(--cover-art)]">
					<CoverArt motif={props.design.motif} height={100} class="size-full" />
				</div>
				<Lettering book={props.book} class="items-center text-center" />
			</div>
		</>
	);
}

/** The motif over the whole cover, the title on a band across it. */
function Band(props: { book: CoverBook; design: CoverDesign }) {
	return (
		<>
			<CoverArt
				motif={props.design.motif}
				height={150}
				class="absolute inset-0 size-full text-[var(--cover-art)]"
			/>
			<div class="absolute inset-x-0 top-[17cqi] flex justify-center border-y-2 border-[var(--cover-art)] bg-[var(--cover-ground)] py-[8cqi]">
				<Lettering book={props.book} class="items-center text-center" />
			</div>
		</>
	);
}

/** The title set large at the head, the motif rising from the foot. */
function Poster(props: { book: CoverBook; design: CoverDesign }) {
	return (
		<div class="relative flex h-full flex-col gap-[8cqi] pt-[11cqi]">
			<Lettering book={props.book} class="ml-[11cqi]" />
			<CoverArt
				motif={props.design.motif}
				height={90}
				class="min-h-0 w-full flex-1 text-[var(--cover-art)]"
			/>
		</div>
	);
}

/**
 * A book's cover, drawn from its id and the active theme. It fills its
 * container and scales its type with it.
 */
export default function BookCover(props: { book: CoverBook }) {
	const design = () => coverDesign(props.book.id);
	return (
		<div
			class="@container absolute inset-0 overflow-hidden bg-[var(--cover-ground)] text-[var(--cover-ink)]"
			style={{
				"--cover-ground": design().ground,
				"--cover-ink": design().ink,
				"--cover-art": design().art,
			}}
			data-testid="book-cover"
			aria-hidden="true"
		>
			<Switch>
				<Match when={design().layout === "frame"}>
					<Frame book={props.book} design={design()} />
				</Match>
				<Match when={design().layout === "band"}>
					<Band book={props.book} design={design()} />
				</Match>
				<Match when={design().layout === "poster"}>
					<Poster book={props.book} design={design()} />
				</Match>
			</Switch>
			<div class="absolute inset-0" style={{ background: CLOTH_LIGHT }} />
		</div>
	);
}
