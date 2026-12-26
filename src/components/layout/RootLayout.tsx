import { useLocation } from "@solidjs/router";
import { For, type ParentProps } from "solid-js";
import {
	arenaVars,
	isOverWorld,
	isRideLive,
	isRunLive,
} from "@/lib/game-chrome";
import { isTypingActive, returnToTyping } from "@/lib/typing-focus";

const LINKS = [
	{ href: "/", label: "type" },
	{ href: "/library", label: "library" },
	{ href: "/horde", label: "horde" },
	{ href: "/game", label: "come true" },
] as const;

/**
 * The header's colours over Come True, whose light runs from snow to dusk: the
 * cream of its letters on a dark edge that is part of the header.
 */
const OVER_WORLD = {
	"--text": "#fbf0d6",
	"--text-sub": "#fbf0d6",
	"--primary-text": "#ffb35c",
	background: "linear-gradient(#1d1714e6 20%, #1d171499 62%, transparent)",
} as const;

function GearIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			class="size-[18px]"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M10.3 3.6a1.7 1.7 0 0 1 3.4 0 1.7 1.7 0 0 0 2.6 1.1 1.7 1.7 0 0 1 2.4 2.4 1.7 1.7 0 0 0 1.1 2.6 1.7 1.7 0 0 1 0 3.4 1.7 1.7 0 0 0-1.1 2.6 1.7 1.7 0 0 1-2.4 2.4 1.7 1.7 0 0 0-2.6 1.1 1.7 1.7 0 0 1-3.4 0 1.7 1.7 0 0 0-2.6-1.1 1.7 1.7 0 0 1-2.4-2.4 1.7 1.7 0 0 0-1.1-2.6 1.7 1.7 0 0 1 0-3.4 1.7 1.7 0 0 0 1.1-2.6 1.7 1.7 0 0 1 2.4-2.4 1.7 1.7 0 0 0 2.6-1.1z" />
			<circle cx="12" cy="12" r="3" />
		</svg>
	);
}

export default function RootLayout(props: ParentProps) {
	const location = useLocation();
	const current = (href: string) =>
		location.pathname === href ? "page" : undefined;

	// Both games are full-bleed: the header floats over them instead of taking
	// layout space, and steps away entirely while one is being played
	const isComeTrue = () => location.pathname === "/game";
	const isHorde = () => location.pathname === "/horde";
	const isGame = () => isComeTrue() || isHorde();
	const hidden = () =>
		(isComeTrue() && isRideLive()) || (isHorde() && isRunLive());
	const overGame = () =>
		isComeTrue() && isOverWorld() ? OVER_WORLD : arenaVars();
	// Mid-test the links stay usable but step back until reached for
	const quiet =
		"opacity-30 hover:opacity-100 focus-within:opacity-100 hover:duration-150";

	/** Already on the typing page, its link would only take the focus away. */
	function chooseType(e: MouseEvent) {
		const opensElsewhere = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
		if (opensElsewhere || location.pathname !== "/") return;
		returnToTyping();
	}

	return (
		<div
			class="min-h-screen text-text flex flex-col"
			classList={{ "bg-black": isHorde(), "bg-bg": !isHorde() }}
		>
			<header
				class="flex items-center justify-between px-4 py-4 transition-[opacity,translate] duration-500 motion-reduce:transition-none sm:px-8"
				classList={{
					"opacity-0 pointer-events-none -translate-y-3": hidden(),
					[quiet]: isTypingActive(),
					"absolute inset-x-0 top-0 z-30": isGame(),
				}}
				style={overGame()}
				inert={hidden()}
			>
				<a
					href="/"
					onClick={chooseType}
					class="font-display text-xl font-medium text-primary no-underline uppercase tracking-[0.15em]"
				>
					typer<span class="text-primary/50">_</span>
				</a>
				<nav
					aria-label="Main"
					class="flex items-center gap-2 whitespace-nowrap font-display text-sm font-medium tracking-wide sm:gap-7"
				>
					<For each={LINKS}>
						{(link) => (
							<a
								href={link.href}
								class="nav-link no-underline"
								aria-current={current(link.href)}
								onClick={link.href === "/" ? chooseType : undefined}
							>
								{link.label}
							</a>
						)}
					</For>
					<span class="h-4 w-px bg-text-sub/25" aria-hidden="true" />
					<a
						href="/settings"
						class="nav-link nav-icon no-underline"
						aria-label="Settings"
						title="Settings"
						aria-current={current("/settings")}
					>
						<GearIcon />
					</a>
				</nav>
			</header>
			{props.children}
			<footer
				class="flex justify-center px-4 pt-2 pb-5 motion-safe:transition-opacity motion-safe:duration-500"
				classList={{
					hidden: isGame(),
					[quiet]: isTypingActive(),
				}}
			>
				<a
					href="/about"
					class="font-display text-xs tracking-wide text-text-sub no-underline transition-colors hover:text-text"
					classList={{ "text-text": location.pathname === "/about" }}
					aria-current={current("/about")}
				>
					about
				</a>
			</footer>
		</div>
	);
}
