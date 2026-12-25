import { defineConfig, devices } from "@playwright/test";

/** Set PORT to run beside another server on 3000. */
const PORT = process.env.PORT ?? "3000";

export default defineConfig({
	testDir: "./e2e",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	workers: process.env.CI ? 1 : undefined,
	reporter: "html",
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: "on-first-retry",
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
			grepInvert: /@sound/,
		},
		{
			// key sound on: let the AudioContext run without a user gesture
			name: "chromium-sound",
			use: {
				...devices["Desktop Chrome"],
				launchOptions: {
					args: ["--autoplay-policy=no-user-gesture-required"],
				},
			},
			grep: /@sound/,
		},
	],
	webServer: {
		command: `pnpm dev --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}`,
		reuseExistingServer: !process.env.CI,
	},
});
