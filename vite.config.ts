import tailwindcss from "@tailwindcss/vite";
import solidPlugin from "vite-plugin-solid";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig, type Plugin } from "vitest/config";
import { fontPreloads } from "./src/lib/font-preload";
import { SOUNDS, STORE } from "./src/lib/game/sound/store";
import { themeBootScript } from "./src/lib/theme-boot";

/** Paints the stored theme from an inline head script, before first paint. */
function themeBoot(): Plugin {
	return {
		name: "typer-theme-boot",
		transformIndexHtml: () => [
			{ tag: "script", children: themeBootScript(), injectTo: "head" },
		],
	};
}

/** Preloads the built fonts, whose names carry a hash only the bundle knows. */
function fontPreload(): Plugin {
	return {
		name: "typer-font-preload",
		apply: "build",
		transformIndexHtml: {
			order: "post",
			handler: (_html, { bundle }) => fontPreloads(Object.keys(bundle ?? {})),
		},
	};
}

/** Passes requests for recorded sounds on, as vercel.json does. TYPER_SOUNDS is
 * another address, to hear files before they are in the store. */
const { origin, pathname } = new URL(process.env.TYPER_SOUNDS ?? STORE);
const proxy = {
	[`${SOUNDS}/`]: {
		target: origin,
		changeOrigin: true,
		rewrite: (path: string) =>
			path.replace(SOUNDS, pathname.replace(/\/$/, "")),
	},
};

export default defineConfig({
	plugins: [
		themeBoot(),
		fontPreload(),
		tailwindcss(),
		tsconfigPaths(),
		solidPlugin(),
	],
	server: {
		port: 3000,
		proxy,
	},
	preview: { proxy },
	build: {
		target: "esnext",
		// read by scripts/check-budgets.mjs
		manifest: true,
	},
	// the game's worker loads each body when it is asked for
	worker: { format: "es" },
	test: {
		environment: "jsdom",
		globals: true,
		setupFiles: ["./src/test-setup.ts"],
		exclude: ["e2e/**", "node_modules/**"],
	},
});
