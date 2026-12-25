# Typer v2 — Build Progress

## Phase 0: Scaffolding

- [x] Step 0.1: Remove v1 artifacts
- [x] Step 0.2: Scaffold Vite + SolidJS + TypeScript
- [x] Step 0.3: Configure Tailwind CSS v4
- [x] Step 0.4: Configure @solidjs/router + directory structure
- [x] Step 0.5: Configure Biome + commitlint + husky
- [x] Step 0.6: Configure Vitest + Playwright
- [x] Step 0.7: GitHub Actions CI pipeline
- [x] Step 0.8: Vercel deployment + progress doc

## Phase 1: Core Typing Experience

- [x] 1.1: Type definitions + test fixtures
- [x] 1.2: Text normalizer (TDD)
- [x] 1.3: processKeystroke() (TDD)
- [x] 1.4: Calculation functions (TDD)
- [x] 1.5: TypingTest container + keydown handler
- [x] 1.6: TextDisplay + word-level rendering
- [x] 1.7: Caret component
- [x] 1.8: Text input modal (custom paste)
- [x] 1.9: Stats bar + completion detection
- [x] 1.10: E2E test + performance validation

## Phase 2: Results & Polish

- [x] 2.1–2.2: Core calculations (consistency, breakdown)
- [x] 2.3: Dexie.js persistence
- [x] 2.4: User preferences
- [x] 2.5: Theme engine
- [x] 2.6: ResultsScreen
- [x] 2.7–2.8: Animations + WPM chart
- [x] 2.9: History + personal bests
- [x] 2.10: UX polish
- [x] 2.11: Theme picker

## Phase 3: Test Modes & Settings

- [x] 3.1: Timer infrastructure
- [x] 3.2: Word count mode
- [x] 3.3: Word generation system
- [x] 3.4: Quote mode
- [x] 3.5: Zen mode
- [x] 3.6: Test mode selector UI
- [x] 3.7: Caret style settings
- [x] 3.8: Sound on keypress (Key sound toggle, off by default; clicks synthesized once into buffers, see #106)
- [x] 3.9: Settings page
- [x] 3.10: Live WPM display toggle

## Phase 4: Book Mode & Hardening

- [x] 4.1: Book mode (Standard Ebooks integration)
- [x] 4.2: Progressive error colors (warning → error)
- [x] 4.3: Diacritics-aware character matching (NFD decomposition)
- [x] 4.4: Book resume at exact word position
- [x] 4.5: Backwards-compatible DB error recovery
- [x] 4.6: Book title in history results
- [x] 4.7: Default to book mode
- [x] 4.8: Pre-commit hook (typecheck + lint)
- [x] 4.9: Commitlint CI validation + book scope

## Come True (the game at `/game`)

- [x] Rules, map, finds and voice as pure, seeded code, with recorded rides that must give the same events
- [x] Ten riders, nine places, and a body for everything on the road, bosses among them
- [x] Music, keys, creatures and places that can be heard, recorded or made in the browser, each as loud as somebody likes
- [x] The page: who rides, settings, the map, pause, the last page, the book, other ways to ride, today's page, quiet mode
- [x] Progress, finds and the last 30 rides saved in the browser
- [x] Awkward cases: no graphics card, picture lost, hidden tab, no keyboard, blocked storage, other layouts, less motion
- [x] Budgets for its download, and a count of the work each key does
- [ ] Played by people: so far only scripts and simulated hands have
- [ ] The draft stops changing, and the made code becomes ordinary code ([game-move.md](game-move.md))
