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

## 11. Come True rendering: three.js

**Context:** Come True's picture is a dark road under giants, laid out of a few hundred letters, with up to ten animated bodies, all restyled (ice, paper, iron, fire) while it moves. Horde, the game that was here already, uses Babylon.js, and still does: this record is about Come True only.

| Option        | For                                                                                                                                            | Against                                                                                                                                                                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **three.js**  | Small when tree-shaken. Materials can be changed at the level of a shader line, which the states need. Instancing and batching for the letters | We write our own loader, warm-up and quality control                                                                                                                                                                                                              |
| Babylon.js    | An engine with everything in it, and already here                                                                                              | A bigger download: Horde's code came to 535 KB gzipped, against 739 KB for a first ride in this one and 1343 KB for all of it, most of that bodies and places. Shader chunks are fetched one by one at run time, and changing a material means replacing it whole |
| WebGL by hand | Smallest                                                                                                                                       | Skinning, shadows and lights would all be ours to maintain                                                                                                                                                                                                        |

**Decision:** three.js, pinned to an exact version, because the scene patches its shader chunks by name. Read the release notes before moving it, and look at the picture afterwards: a renamed chunk fails quietly.

**Consequences:** the scene is one lazy entry (`src/lib/game/index.ts`) and nothing else on the site may import three.js. The site has two engines, one for each game, and nobody downloads both by opening one: the build's budget check holds that. Record 15 says why both games stay.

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

## 13. Game models: built from scripts (replaced by 14)

**Status:** no longer so. These bodies, their scripts and their files went with the game they were made for. Record 14 says how bodies are made now, and why not as files.

**Context:** Twenty-nine bodies, each with four skins that share one skeleton and twelve states that must read at 120 pixels. They were tried three ways: sculpted at run time in three.js, in a text-based modelling tool, and by Python scripts in Blender.

**Decision:** Blender, driven by Python in `scripts/game/models/blender/`. One command goes from a script to the file the game loads. The scripts are the source; no `.blend` or `.glb` is kept.

**Rationale:**

- Real skinning, remeshing and baked shading, which code at run time could not match without a long wait on the first load.
- One kit gives every body its states, sleep, fire and road, so a new thing is two short files.
- A change can be read in a review. Everything random is seeded, so a rebuild gives the same body, though Blender's own export differs by a few bytes from one run to the next.

**Cost:** Blender has to be installed to change a model, never to run or build the site. The built files are in `public/game/cast/`, about 4.4 MB together; a first ride fetches the 0.6 MB it needs before the first key and the rest while it is being ridden.

---

## 14. The game: what is made by a tool, and what by hand

**Context:** The game is drafted elsewhere: its rules, its look, ten riders, two dozen creatures sculpted from numbers. The draft is about 2.5 MB of source in lines hundreds of letters long, and several people change it every day. This repo wants code that a person can read, held by tests. Retyping it takes weeks, and would have to start over with every change.

**Decision:** Every file of the draft is one of three things, and `scripts/game/port/plan.mjs` says which.

| Kind                                                                                                                                                                                          | Who writes it here                         | What it is held to                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| **Made**: bodies, their kit, physics, shaders, the shapes of places, the sound's tables. Closer to assets: nobody reads them to understand the game                                           | `scripts/game/port/port.mjs`, into `made/` | Laid out by our formatter, typed strictly, says at its top what it is, tested only from outside |
| **By hand**: the page, what it needs of a ride, the renderer, what is kept, when there is sound, the test handle and its contract. In time also rules and text, which people will argue about | A person, once, with the draft beside them | All of this repo's standards                                                                    |
| **Left out**: earlier bodies and roads, viewers, benches, riders nobody can be                                                                                                                | Nobody. The plan gives the reason for each | Asking for one stops the tool                                                                   |

**A part begins as made, and may be taken by hand later.** So the whole game runs from the first day, on the real rules and the real stage. **It ships like that**, made code included: rules, rogue layer, stage, bodies and sound are all made today. What holds them are tests from outside, above all rides recorded in the draft that must give the same events here. `docs/game-move.md` says plainly which code nobody here wrote.

How the tool works:

- It starts at the files here that are written by hand, and brings what they import from `made/`, and what that needs. To bring a creature is to import it. What nobody asks for any more goes.
- It changes how code looks, and never what it does: comments to the line above what they explain, a statement to a line, shaders too, folders under our names. Then it takes away layout, comments and types from both sides and compares the two programs, statement by statement. A difference stops it. It can't promise that modules begin in the same order, because our formatter sorts imports.
- The same draft gives the same files, byte for byte. So the diff of a run is the diff of the draft.
- `brought.json` keeps the git id of every file it wrote. A made file with somebody's edit in it stops the next run, and fails `made.test.mjs` in CI, which has no draft. It also keeps what each file taken by hand was taken from: the tool says when that has moved on, and `--diff` shows how.
- The linter is off in `made/`. What it asks for would change the programs, and then they couldn't be compared. Types and layout are checked as everywhere.

**Bodies stay code, and workers shape them when the page opens.** Record 13 put them in files, for bodies that Blender makes. These are made of numbers, so both ways are open. Measured on an M1 Max with half again to twice as much running as it has processors:

|                                                  | Code                                              | Files made by a script                                                      |
| ------------------------------------------------ | ------------------------------------------------- | --------------------------------------------------------------------------- |
| The demon, with its skins of ice, iron and paper | 17 KB: 7.6 for the page, 9.5 for the worker       | 665 KB, packed as tightly as could fairly be done                           |
| Vellum, who is played first                      | 26 KB for the worker, about as much for the page  | 474 KB                                                                      |
| All 34 creatures and riders, reckoned from these | About 0.7 MB, fetched one by one                  | About 20 MB, over the limit there was, 12                                   |
| Until the shapes are there                       | 0.4 to 1.4 s for each, side by side, off the page | The download, then a few milliseconds                                       |
| Upkeep                                           | None: a changed number is a changed body          | A build step, 20 MB of files in git that change with every run, and a check |

**If that turns out too slow** on an ordinary laptop, the shapes that the first picture waits for (Vellum and the end, 815 KB) can be written to files by the same code. `shaped()` is the one door they all go through, so nothing else would change.

**This ends.** When the draft is no longer changed, the tool, the plan and `brought.json` go, and `made/` is ordinary code that may be edited.

---

## 15. Two games, side by side

**Context:** Come True was first built to take Horde's place at `/game`. They are different games: Horde is short, loud and about speed, Come True is a long sentence with choices in it.

**Decision:** both stay. Come True is at `/game`, Horde at `/horde`, and both are in the header. Horde is as it was: only its folders (`src/lib/horde/`, `src/components/horde/`, `public/horde/`) and its address are new.

**Consequences:**

- Two engines are in `package.json`. Each is fetched only on its own game's page.
- They share the header, the preferences and the database, where each has tables of its own (`gameRuns`; `rideProgress` and `rideRecords`). Nothing else, so either can be changed, or go, without the other.
- An address with `/game?seed=` from before Come True opens Come True now.
