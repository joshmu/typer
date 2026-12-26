# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Typer is a touch-typing web app for practicing with custom text. Tracks WPM, accuracy, and progress. **Live:** [typer.joshmu.dev](https://typer.joshmu.dev). **v1** (tag `v1.0.0`, branch `v1`) is jQuery, **v2** (tag `v2.0.0`, branch `v2`) is AngularJS 1.x. The **`main` branch** is the v3 full rewrite.

## v3 Tech Stack

| Layer      | Technology                                                         |
| ---------- | ------------------------------------------------------------------ |
| Framework  | SolidJS + Vite + @solidjs/router                                   |
| Language   | TypeScript (strict)                                                |
| Styling    | Tailwind CSS v4 + CSS custom properties (themes)                   |
| Animation  | motion (vanilla `animate` API) + CSS transitions (caret)           |
| State      | SolidJS signals + stores (built-in)                                |
| Testing    | Vitest (unit/component) + Playwright (E2E)                         |
| Linting    | Biome (lint + format)                                              |
| Data       | Dexie.js v4 (IndexedDB) + @solid-primitives/storage (localStorage) |
| Deployment | Vercel                                                             |

## Commands (v3)

```bash
pnpm dev              # Start Vite dev server
pnpm build            # Production build
pnpm test             # Vitest watch mode
pnpm test:run         # Vitest single run
pnpm test -- path     # Run single test file
pnpm test:e2e         # Playwright E2E tests
pnpm lint             # Biome lint
pnpm format           # Biome format
pnpm typecheck        # tsc --noEmit
pnpm check:budgets    # Download sizes, after a build
```

## v3 Architecture

Flat project structure (no monorepo). Path alias `@/` → `src/`.

```
src/
  components/
    typing/           # TypingTest, TextDisplay, Caret
    results/          # ResultsScreen, StatsCard, WPMChart
    settings/         # ThemePicker, TestConfig
    layout/           # Header, Footer
    game/             # Come True's page: GameShell, Question, PausePanel, LastPage, BookPanel
    horde/            # Horde's page: GameShell, StartScreen, Hud, PerkDraft, DeathScreen
  lib/core/           # Pure TypeScript — zero framework deps
    engine/           # Typing engine state machine
    calc/             # WPM, accuracy, consistency
    text/             # Text processing, word lists
    types/            # Shared types
  lib/game/           # Come True (see docs/game-design.md); index.ts is the one lazy way in
    made/             # Rules, picture, bodies, sound. Written by scripts/game/port, never by hand (docs/game-move.md)
    scene/            # Where the made parts meet: renderer, who can be a creature or a rider, workers that shape bodies
    sound/            # When there is sound
    testing/          # The handle of ?testMode=1, never loaded by players
  lib/horde/          # Horde (see docs/horde-design.md)
    sim/              # Pure fixed-timestep sim: step() sole mutator, seeded rng
    content/          # Data-driven enemy archetypes + word banding
    session/          # RunSession + FixedStepClock behind a RunRenderer seam (null renderer in tests)
    render/           # Babylon renderer adapter + loop wiring (lazy-loaded with /horde)
  routes/             # @solidjs/router pages
  styles/             # Tailwind config, themes
e2e/                  # Playwright tests
```

### Key Architecture Rules

Typer has two games, which share nothing but the page around them: **Come True** at `/game` (`src/lib/game/`, three.js) and **Horde** at `/horde` (`src/lib/horde/`, Babylon.js).

- **Typing engine (`src/lib/core/`) is pure TypeScript** — no SolidJS imports, no DOM. Engine functions are deterministic and testable with Vitest alone; hot-path functions (`applyKeystroke`, `appendWords`) mutate the draft they are given so the UI can apply keystrokes path-scoped. The **Typing session** (`src/lib/core/engine/typing-session.ts`) owns each mode's end rule, the clock and refills.
- **O(1) keystroke processing** — cursor-based, not broadcast. Only the current character's DOM node updates per keystroke.
- **Word-level rendering** — render `<span>` per word, update character CSS classes imperatively. Do NOT create a reactive component per character.
- **Caret positions pre-computed at render time** — never read `offsetLeft`/`offsetTop` during keystroke handling.
- **WPM/accuracy computed inline** on the main thread — it's nanosecond math, never offload to Web Workers.
- **No `requestIdleCallback`** for deferred work during typing — it won't fire during sustained input. Use throttled `rAF` or `setTimeout`.
- **`src/lib/game/made/` is written by a tool.** Never edit a file in it: the next run writes over it, and a test fails. Change the draft, or take the file by hand (`docs/game-move.md`). Everything else in `src/lib/game/` is ordinary code.
- **A ride is pure and seeded** (`made/rules/`, `made/rogue/`). `key` and `tick` are the only ways in. No DOM, three.js, clock or `Math.random`; `scripts/game/port/rides.test.mjs` enforces it and rides recorded rides again. The same setup, keys and times must always give the same events.
- **Pictures and sound decide nothing.** They listen to `Happening` events and show the state they are given.
- **`window.__comeTrue` is a contract** (`src/lib/game/testing/contract.ts`), only there with `?testMode=1` and never loaded by players. The `verify-typer-game` skill checks the game through it, so a name in it changes together with its scripts.
- **Horde sim (`src/lib/horde/sim/`) is pure & deterministic** — `step()` is the sole mutator, seeded rng only, no DOM/framework imports. Use the `cosR/sinR`/`math.ts` helpers (not `Math.cos/sin/hypot`) and never `Math.random`/`Date.now`; `determinism.test.ts` enforces this. A sim change that shifts the replay hash requires an intentional fixture re-record (RECORD_FIXTURE). Rendering (Babylon) is isolated in `src/lib/horde/render/` and lazy-loaded with `/horde`; the Solid shell lives in `src/components/horde/`.
- **Nothing outside `src/lib/game/` imports three.js, and nothing outside `src/lib/horde/` Babylon.js.** Each game loads only on its own page. `pnpm check:budgets` holds this and the download sizes after a build.

### Performance Constraint

Every keystroke must process in **<16ms** (one frame at 60fps). See `docs/performance-guide.md` for the full hot path specification.

### Data Layer

- **Dexie.js v4** for typing results + book progress (IndexedDB). Reactive queries via `safeFrom(liveQuery)` wrapper (src/lib/safe-query.ts) with error fallbacks. Skip `solid-dexie` (unmaintained).
- **@solid-primitives/storage** (`makePersisted`) for user preferences in localStorage.
- **Character matching** uses `isCharMatch()` (src/lib/core/text/char-match.ts) — NFD decomposition allows base chars to match diacritics (e.g., "z" → "ž").
- **Book reader** (`openBookReader()`, src/lib/core/engine/book-reader.ts) owns the committed position: `cursor()` reads ahead without moving it, only `commit(wordsTyped)` advances it, and its `percent` is the one book percent.

### Themes

CSS custom properties (`--bg`, `--text`, `--primary`, `--primary-text`, `--error`, `--caret`) swapped via `data-theme` attribute. Dark mode is the default. `themes.test.ts` holds every text role in every theme to WCAG AA.

## Development Practices

### TDD (Test-Driven Development)

All new features and bug fixes **must** follow red-green-refactor:

1. **Red** — Write a failing test first
2. **Green** — Write the minimum code to pass
3. **Refactor** — Clean up while keeping tests green

Pure engine functions (`src/lib/core/`) are the primary TDD targets. UI components are tested via E2E (Playwright) when behaviour is user-facing.

### Commits

**Atomic commits** — each commit is a single logical change that passes all checks independently. Never bundle unrelated changes.

**Commitlint** with required scope is enforced via husky `commit-msg` hook:

```
type(scope): description
```
Allowed scopes: `scaffold`, `engine`, `calc`, `text`, `types`, `typing`, `results`, `settings`, `layout`, `theme`, `db`, `prefs`, `ci`, `deploy`, `e2e`, `deps`, `book`, `game` (both games; of Come True also the port tool)

### Git Hooks (husky)

| Hook         | Action                        |
| ------------ | ----------------------------- |
| `pre-commit` | `pnpm typecheck && pnpm lint` |
| `commit-msg` | `pnpm commitlint --edit $1`   |

### CI Pipeline

GitHub Actions runs on push to `main` and PRs: typecheck, lint, commitlint (PRs), unit tests, build, E2E tests. All must pass before merge.

## Browser Validation

Prove behaviour in the real app with the project skills in `.claude/skills/`. Each has a map of features with steps that run as written, and says where the evidence goes.

- `verify-typer-site` — the site from this checkout: typing, books, results, settings, keyboard. Also measures time per keystroke, contrast, layout shift and downloads.
- `verify-typer-game` — Come True, the game at `/game`, from this checkout. Also measures and films a ride, and packs it for an independent review.
- `verify-typer-release` — the live site after a merge.

Horde, the game at `/horde`, has no skill of its own: `e2e/horde.spec.ts` plays it, and `node scripts/visual-probe.mjs` takes pictures of it from a running dev server.

`typer-audio` is for making and reviewing Come True's sound.

When a feature changes, change its steps in the map in the same pull request.

## v1 Reference (branch `v1`)

AngularJS 1.x + Grunt + Bower + node-webkit. Broadcasts every keypress to all 1200+ character directives (O(n)). Build: `grunt dist-mac`. Tests: `npx karma start --single-run`.

## Detailed Docs

See `docs/` for full specifications:

- `docs/architecture.md` — project structure, engine design, data strategy
- `docs/tech-decisions.md` — ADRs with options considered and rationale
- `docs/roadmap.md` — phased delivery plan (Phase 0–3)
- `docs/performance-guide.md` — keystroke hot path, rendering rules, bundle budgets
- `docs/game-design.md`: Come True, its rules, parts, storage and limits
- `docs/horde-design.md`: Horde, its enemies, scoring, replays and pictures
- `docs/game-move.md`: which of Come True's code a tool writes, how to bring a change in, and what is missing
- `docs/competitive-analysis.md` — Monkeytype, Keybr, TypeRacer comparison
