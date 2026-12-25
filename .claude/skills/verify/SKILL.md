---

name: verify
description: Verify a typer change at its runtime surface by driving the app in a real browser (local dev server or production) with Playwright under bun.
---

# Verify typer

## Handle

- Production: `https://typer.joshmu.dev` (Vercel deploys `main`; the commit status context `Vercel` reports the deploy result).
- Local: `pnpm dev` serves `http://localhost:3000`. Playwright reuses any server already on 3000, so check `lsof -nP -iTCP:3000 -sTCP:LISTEN` first when other worktrees may be running.
- Drive with a throwaway script run by `bun` from the repo root (so `@playwright/test` resolves): write `./.verify-*.ts`, run it, then `trash` it. Screenshots go to `$TMPDIR`.

## Driving the typing view

- Mode buttons: `getByRole("button", { name: "time" | "words" | "zen" | "custom" | "book", exact: true })`. Use `exact`: book cover buttons also match.
- The mode selector only renders while no text is loaded, so time sub-options (15/60/120s) are not reachable once time mode loads its text; time mode runs at 30s.
- Focus `getByTestId("typing-test")`, then type. Words are `[data-testid="text-display"] > div > span` (text includes a trailing space); the active word has `data-word-active="true"`; the caret is `[data-testid="caret"]`. After a keystroke, wait for the 80ms caret transition before measuring caret geometry.
- Results: text `Redo` (or `Continue Reading` in book mode); a finished book shows `100% complete` with no redo button.

## Book mode without network flakiness

Route `https://standardebooks.org/**` to the fixtures in `e2e/fixtures/standardebooks.ts` (same stub as `e2e/book-mode.spec.ts`) and delete IndexedDB `TyperDB` first. The fixture book is about 72 words over 2 chapters, so the end of the book is reachable. The stub 404s unmapped paths, but the app only asks for mapped ones: covers are drawn, not fetched.

## Come True

- `/game?seed=7` always begins the same ride. Add `&testMode=1` for `window.__comeTrue`: `inspect()` (phase, the letters that would be right, the ride's view, draw calls, memory) and `skip(seconds)`, which moves time without drawing.
- Wait for `[data-testid="game-shell"][data-phase="waiting"]`: until then the world is loading. Type with real keys: press `inspect().wants[0]`, one letter at a time. A gap wants several letters, one for each option.
- Nobody is caught on page one, nor while the road turns off to a new place. To be caught, ride past them and `skip(60)` until `inspect().view.over`: the first time takes the hat, the second ends the ride (`data-phase="ended"`). `beCaught` in `e2e/fixtures/come-true.ts` does it.
- Headless Chromium draws without a graphics card, a few frames a second. To see it as people do, launch with `--use-angle=metal` on a Mac, or headed.
- Without a picture: `bun scripts/game/play.ts`.
- Progress and records are in IndexedDB `TyperDB` (`rideProgress`, `rideRecords`). Never clear `gameRuns` on a real profile.

## Flows worth driving

Time mode idle end and typing past the generated words; Tab then Enter on results; Word remount count per keystroke (MutationObserver on the words container); book Esc mid-chunk then Continue; Settings caret/font size/live WPM/theme then the typing view; Come True from a cold load to the second page, Esc and leave mid-ride, and the book.
