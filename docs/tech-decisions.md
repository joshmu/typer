# Typer v2 — Technology Decisions

Each decision is documented with context, options considered, and rationale.

---

## 1. UI Framework: SolidJS

**Context:** A typing app's critical path is keydown → state update → DOM update, which must complete in <16ms.

**Options considered:**

| Framework        | Bundle (brotli) | CPU Benchmark | Partial Update | Typing App Fit           |
| ---------------- | --------------- | ------------- | -------------- | ------------------------ |
| SolidJS          | 4.5 KB          | 1.11          | 10.4ms         | Best — signals, no VDOM  |
| Svelte 5         | 12.2 KB         | 1.14          | 11.0ms         | Strong — compiled runes  |
| Preact + Signals | 5.7 KB          | 1.62          | 21.1ms         | Decent — React compat    |
| React 19         | 51.4 KB         | 1.55          | 14.1ms         | Overkill — VDOM overhead |
| Vue 3            | 22.8 KB         | 1.28          | 12.4ms         | Acceptable but heavier   |

Benchmark data: krausest/js-framework-benchmark, Chrome 145, Feb 2026.

**Decision:** SolidJS (without SolidStart)

**Rationale:**

- No VDOM means zero diffing overhead on the keystroke hot path
- Fine-grained signals update only the specific DOM nodes that changed — O(1) per keystroke
- 4.5 KB brotli — smallest bundle of the mature options
- Signals work in any `.ts` file — clean separation of typing engine from UI
- Monkeytype (19.5k stars, 120k daily users) validated this choice by migrating to SolidJS in Jan 2026
- #1 developer satisfaction in State of JS 2025 for 5 years running (90.87%)
- JSX syntax — familiar, well-supported by tooling
- SolidStart dropped due to maturity issues (Cloudflare 404s, broken bindings). Use SolidJS + Vite + @solidjs/router directly, which is what Monkeytype does.

**Why not Svelte 5:** Close second. Runes are restricted to `.svelte`/`.svelte.ts` files, making it harder to separate engine logic from UI. Less familiar syntax for AI-assisted development. Slightly larger bundle (12.2 KB vs 4.5 KB).

---

## 2. Styling: Tailwind CSS v4

**Context:** Need rapid prototyping, zero-runtime CSS, and a robust theme system.

**Decision:** Tailwind CSS v4

**Rationale:**

- Zero runtime — no JS executed for styling
- CSS custom properties are the natural theming mechanism (swap `--color-*` variables)
- v4's Oxide engine (Rust) makes builds fast
- Massive ecosystem of components, examples, and tooling
- Dark mode is first-class (`dark:` variant)

---

## 3. State Management: SolidJS Built-in (Signals + Stores)

**Context:** Need to manage real-time typing state with per-keystroke updates and minimal re-renders.

**Decision:** No external library. Use SolidJS signals and stores.

**Rationale:**

- Signals provide O(1) granular updates — when `currentIndex` changes, only the DOM nodes reading it update
- Stores (proxy-based) track property access at the leaf level
- `createMemo` for derived values (WPM, accuracy) — only recompute when dependencies change
- Adding external state libraries would add bundle size for zero benefit in SolidJS

---

## 4. Build: Vite

**Context:** Need fast dev server with HMR and efficient production builds.

**Decision:** Vite (with vite-plugin-solid)

**Rationale:**

- Near-instant HMR via native ESM
- SolidJS ecosystem built around Vite
- Flat project structure — no monorepo overhead (Turborepo/pnpm workspaces dropped as unjustified for a single app)
- Path aliases (`@/` → `src/`) for clean imports
- Rolldown integration available when Vite 8 stabilizes

**Structure:**

```
src/
  components/     # Solid components
  lib/
    core/         # Pure TypeScript — typing engine, calculations
  routes/         # @solidjs/router pages
  styles/         # Tailwind config, theme definitions
```

---

## 5. Testing: Vitest + Playwright

**Context:** Typing engine needs thorough unit tests. UI needs cross-browser E2E verification.

| Layer     | Tool                              | Scope                                                                |
| --------- | --------------------------------- | -------------------------------------------------------------------- |
| Unit      | Vitest                            | `src/lib/core/` — WPM calc, accuracy, text processing, state machine |
| Component | Vitest + @solidjs/testing-library | Individual components, keyboard input                                |
| E2E       | Playwright                        | Full typing flows across Chrome, Firefox, Safari                     |

**Rationale:**

- Vitest 4.0 with stable Browser Mode for real DOM testing of SolidJS components
- Playwright for cross-browser E2E — its keyboard API can simulate real typing flows
- The typing engine is pure TypeScript — trivially testable without any browser

---

## 6. Linting & Formatting: Biome

**Context:** Need fast linting and formatting that doesn't slow down CI.

**Decision:** Biome alone (replaces ESLint + Prettier + oxlint)

**Rationale:**

- 423+ lint rules, viable as sole linter
- Rust-based — runs in <1s where ESLint + Prettier would take 10-30s
- Single tool for both linting and formatting — no config overlap or duplicate diagnostics
- TypeScript support is native
- ~5.8M weekly npm downloads, actively maintained

**Why not oxlint + Biome:** Duplicate diagnostics with no dedup mechanism. Using Biome alone is simpler.

---

## 7. Data: Dexie.js v4 + @solid-primitives/storage

**Context:** Local-first app. All data stored in the browser. No backend required.

**Options considered:**

| Library                   | Bundle (gzip) | Reactive        | SolidJS Support    | Query Support               |
| ------------------------- | ------------- | --------------- | ------------------ | --------------------------- |
| Dexie.js v4               | 30 KB         | Yes (liveQuery) | Yes (via `from()`) | Indexed, compound           |
| idb                       | 1.4 KB        | No              | Manual             | Raw cursors                 |
| @solid-primitives/storage | 2.0 KB        | Native signals  | Native             | JS filter/sort only         |
| localStorage alone        | 0 KB          | No              | No                 | None (5 MB cap)             |
| RxDB                      | 47 KB         | Yes             | No                 | Overkill — sync/replication |
| TinyBase                  | 5.5 KB        | Yes             | No adapter         | Tables, no IndexedDB        |
| localForage               | 8.7 KB        | No              | No                 | Abandoned (Aug 2021)        |
| PGlite                    | ~3 MB WASM    | No              | No                 | Full SQL — absurd for this  |

**Decision:** Dexie.js v4 for structured data, @solid-primitives/storage for preferences.

| Storage                                  | Use Case                                | Size  |
| ---------------------------------------- | --------------------------------------- | ----- |
| Dexie.js v4 (IndexedDB)                  | Typing results, history, personal bests | 30 KB |
| @solid-primitives/storage (localStorage) | User preferences (theme, config)        | 2 KB  |

**Rationale:**

- Dexie.js v4: 30 KB, reactive `liveQuery`, compound indexes (`[mode+wpm]`), Safari v4 bug workarounds baked in, 1M+ weekly downloads, 14k stars
- SolidJS integration via built-in `from()` to subscribe to `liveQuery` observables — skip unmaintained `solid-dexie` (last published Jul 2022)
- IndexedDB handles structured queries efficiently (filter by mode, sort by WPM, date ranges) with no storage ceiling
- @solid-primitives/storage: 2 KB, native SolidJS `makePersisted()`, actively maintained (Feb 2026), wraps signals with localStorage persistence
- localStorage alone rejected: 5 MB cap, synchronous I/O blocks main thread, 5,000 results at ~600 bytes = ~3 MB (uncomfortably close to limit)
- No backend, no accounts, no sync — dramatically simpler architecture

**Integration pattern:**

```typescript
// Results — Dexie + SolidJS from()
import { from } from "solid-js";
import { liveQuery } from "dexie";

const results = from(
	liveQuery(() =>
		db.results.where("mode").equals("timed-60").reverse().sortBy("wpm"),
	),
);

// Preferences — @solid-primitives/storage
import { makePersisted } from "@solid-primitives/storage";

const [theme, setTheme] = makePersisted(createSignal("dark"), {
	name: "typer-theme",
});
```

---

## 8. Deployment: Vercel

**Context:** The app is a static SPA with no server-side logic.

**Decision:** Vercel

**Rationale:**

- Excellent SPA deployment support
- Good free tier for personal projects
- Simple GitHub integration for preview deploys on PR
- Global CDN

---

## 9. Animation: motion (vanilla API) + CSS

**Context:** Two distinct animation needs — high-frequency caret movement and one-time result reveals.

| Use Case            | Tool                           | Why                                                |
| ------------------- | ------------------------------ | -------------------------------------------------- |
| Caret movement      | CSS `transition`               | Lowest latency — no JS in the path, GPU composited |
| Caret blink         | CSS `animation` (step-end)     | Pure CSS, zero overhead                            |
| Result screen stats | motion (vanilla `animate` API) | Stagger, spring physics, number counting           |
| Page transitions    | View Transitions API           | Native browser API, progressive enhancement        |

**Rationale:**

- The caret is on the keystroke hot path — CSS transitions have zero JS overhead
- `animate`, `spring` and `stagger` imported from `"motion"` are the vanilla (framework-agnostic) API of the Motion library — works with SolidJS without a framework-specific wrapper
- ~15 KB gz, MIT licensed

**Why not solid-motionone:** Wraps the old Motion One, not the merged Motion library. Use the `"motion"` package's vanilla API directly.

---

## 10. Routing: @solidjs/router

**Decision:** @solidjs/router (official SolidJS router)

**Rationale:**

- Official, maintained by the SolidJS team
- File-based or config-based routing
- Lazy loading built-in for code splitting (results page, settings page)
- TanStack Router has a SolidJS adapter but is overkill for this app's simple routing needs

---

## 11. Game rendering: three.js

**Context:** The game's picture is a road of a few hundred letters through a storybook country, with up to ten animated bodies, all restyled (ice, paper, iron, fire) while it moves. The game before it used Babylon.js.

| Option        | For                                                                                                                                            | Against                                                                                                                                                                                                         |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **three.js**  | Small when tree-shaken. Materials can be changed at the level of a shader line, which the states need. Instancing and batching for the letters | We write our own loader, warm-up and quality control                                                                                                                                                            |
| Babylon.js    | An engine with everything in it, and already here                                                                                              | A bigger download: the earlier game's code came to 535 KB gzipped, against about 320 KB for all of this one. Shader chunks are fetched one by one at run time, and changing a material means replacing it whole |
| WebGL by hand | Smallest                                                                                                                                       | Skinning, shadows and lights would all be ours to maintain                                                                                                                                                      |

**Decision:** three.js, pinned to an exact version, because the scene patches its shader chunks by name. Read the release notes before moving it, and look at the picture afterwards: a renamed chunk fails quietly.

**Consequences:** the scene is one lazy entry (`src/lib/game/index.ts`) and nothing else on the site may import three.js. The build's budget check holds both.

---

## 12. Game rules: six numbers and few rules

**Context:** Twelve words have to come true of twenty-seven things, of the rider and of the end, in any order. Written as cases, that is thousands of outcomes to write, draw and test.

**Decision:** a thing is six numbers. A word moves one. A short list of rules, held as data, runs over neighbours until nothing changes. A new thing is one row of numbers and never a rule of its own.

**Rationale:**

- A player can work out what will happen, because it is the same everywhere: a burning goose lights a paper editor exactly as it lights a paper chair.
- Pictures and sound need twelve states, not a case for each thing.
- The rules are pure and seeded, so thousands of rides can be played in a test, and any ride can be played again from its keys.

**What this rules out:** exceptions. A special case nobody could see coming was cut each time it was tried (iron cracking ice, sleepers that only seem asleep). If something needs one, change the numbers or cut the thing.

---

## 13. Game models: built from scripts

**Context:** Twenty-nine bodies, each with four skins that share one skeleton and twelve states that must read at 120 pixels. They were tried three ways: sculpted at run time in three.js, in a text-based modelling tool, and by Python scripts in Blender.

**Decision:** Blender, driven by Python in `scripts/game/models/blender/`. One command goes from a script to the file the game loads. The scripts are the source; no `.blend` or `.glb` is kept.

**Rationale:**

- Real skinning, remeshing and baked shading, which code at run time could not match without a long wait on the first load.
- One kit gives every body its states, sleep, fire and road, so a new thing is two short files.
- A change can be read in a review. Everything random is seeded, so a rebuild gives the same body, though Blender's own export differs by a few bytes from one run to the next.

**Cost:** Blender has to be installed to change a model, never to run or build the site. The built files are in `public/game/cast/`, about 4.4 MB together; a first ride fetches the 0.6 MB it needs before the first key and the rest while it is being ridden.
