import { useLocation } from "@solidjs/router";
import { type Component, lazy, onMount } from "solid-js";

const RELOADED_KEY = "typer-reloaded";

/**
 * Like `lazy`, for a tab that was open during a deploy: the code it asks for
 * is gone, so showing it reloads the site at the address asked for. Only once,
 * until some code loads again: if that didn't help, another won't.
 */
export function lazyPage<P extends object>(
	load: () => Promise<{ default: Component<P> }>,
) {
	return lazy<Component<P>>(() =>
		load().then(
			(page) => {
				sessionStorage.removeItem(RELOADED_KEY);
				return page;
			},
			(error: unknown) => {
				console.error("Failed to load a page:", error);
				return { default: ReloadOnce };
			},
		),
	);
}

function ReloadOnce() {
	const { pathname, search, hash } = useLocation();
	onMount(() => {
		if (sessionStorage.getItem(RELOADED_KEY)) return;
		sessionStorage.setItem(RELOADED_KEY, "1");
		window.location.assign(pathname + search + hash);
	});
	return null;
}
