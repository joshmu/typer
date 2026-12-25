/**
 * Recorded sounds are too large for git, so they lie in a store. The site asks
 * its own address for them, `/sounds/`, and whoever serves it passes that on:
 * vercel.json where it is deployed, and vite.config.ts everywhere else.
 */
export const SOUNDS = "/sounds";
export const STORE = "https://assets.joshmu.dev/sites/typer/sounds";
