/** Any URL no route matches. */
export default function NotFound() {
	return (
		<main class="flex flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
			<p
				class="text-6xl tracking-tight text-text-pending sm:text-7xl"
				aria-hidden="true"
			>
				<span class="text-correct">4</span>
				<span class="text-error char-wrong">0</span>
				<span class="relative">
					<span class="caret caret-idle absolute inset-y-1 -left-px w-[3px]" />4
				</span>
			</p>
			<h1 class="mt-8 font-display text-2xl font-semibold text-text sm:text-3xl">
				There's no page here
			</h1>
			<p class="mt-2 max-w-sm font-display text-sm text-balance text-text-sub sm:text-base">
				The address may have a typo in it, or the page has moved.
			</p>
			<div class="mt-8 flex flex-wrap items-center justify-center gap-3 font-display text-sm font-semibold">
				<a
					href="/"
					class="rounded-lg bg-primary px-6 py-3 text-on-primary no-underline outline-none transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
				>
					Start typing
				</a>
				<a
					href="/library"
					class="rounded-lg px-6 py-3 text-text-sub no-underline ring-1 ring-text-sub/25 outline-none transition-colors hover:text-text hover:ring-primary/50 focus-visible:ring-2 focus-visible:ring-primary"
				>
					Library
				</a>
			</div>
		</main>
	);
}
