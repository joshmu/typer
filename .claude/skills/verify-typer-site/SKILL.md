---

name: verify-typer-site
description: Prove how Typer's website behaves in a real browser from this checkout - typing tests, books, results, settings and themes, keyboard and focus - and measure time per keystroke, contrast, layout shift and downloads. Use to verify a change to anything but the two games before a merge, or to review one independently. Not for Come True at /game or Horde at /horde, nor for the live site.
---

# Verify the Typer site

Siblings: `verify-typer-game` proves Come True, the game at `/game`; `e2e/horde.spec.ts` proves Horde, the game at `/horde`, which has no skill; `verify-typer-release` proves <https://typer.joshmu.dev> after a merge. This skill owns the scripts that both of them use.

Typer is a static web app: no server of its own, no login, no seed data. What a person types is kept in their browser, in IndexedDB (`TyperDB`) and `localStorage` (`typer-preferences`). Everything below runs from the root of the checkout, needs `pnpm install` done, and Chromium for Playwright (`pnpm exec playwright install chromium`).

## Launch

```bash
.claude/skills/verify-typer-site/scripts/typer.mjs up --as <name>            # dev server, for behaviour
.claude/skills/verify-typer-site/scripts/typer.mjs up --built --as <name>    # production build, for speed and size
```

It takes a free port, starts this checkout there, types a key in a real browser, and only then prints the address and exits 0. The server goes on in the background. `--port N` asks for a port; leave it out, because other checkouts run on this machine too, and never drive a server that you didn't start. A second `up` for the same checkout is refused, and says who started the first one and when.

`<name>` is any word that is yours alone, such as `reviewer-2`. Give the same one to `down`, which stops nobody else's server without `--force`. Without `--as` the server belongs to the terminal, and where there is none, as with most agents, `up` makes up a name and prints the command to stop it.

If somebody's `pnpm dev` runs in the same checkout, `up` can't start, because Vite allows one dev server per checkout. It says so with the pid. Leave that server alone, and use `up --built` or a worktree of your own.

**After every edit under `src/`, `public/`, or to `index.html` or the configuration, run `down` and then `up` again.** On a busy machine a dev server can serve the old code for a minute and more after a change, so `doctor`, `drive.mjs` and `measure.mjs` refuse a server that is older than the files. An edit that you take back counts too. Unit tests and the files of these skills don't.

## Doctor

```bash
.claude/skills/verify-typer-site/scripts/typer.mjs doctor
```

It only reads. `"ok": true` means that the process is ours, it holds the port, the page comes from this checkout, no source has been touched since `up`, and the typing view answers a key. If not, it lists what is wrong and exits 1. Run it before a proof, and first of all when something looks odd.

`commit` and `uncommitted` go in every report, as they are when the run starts. A commit made meanwhile is noted beside them, and a source touched meanwhile fails the run. A proof made with uncommitted changes proves those changes, not the commit.

## Drive

The [feature map](./features/README.md) says what each feature is, how a user reaches it, and how to prove it. Its steps are run as written:

```bash
.claude/skills/verify-typer-site/scripts/drive.mjs typing-test                  # all steps of one feature
.claude/skills/verify-typer-site/scripts/drive.mjs typing-test --step "Extra"   # one step
```

Each step runs in a fresh browser profile, so nobody's saved results are touched. It types with real keys, and fails on an error in the console. A feature takes up to a minute or two on a busy machine, so give each a command of its own, and don't run `down` before it has ended.

A change that the map doesn't cover needs a step of its own. Try it from stdin, with the names listed at the top of `drive.mjs`, and add it to the map if it will be needed again:

```bash
.claude/skills/verify-typer-site/scripts/drive.mjs - <<'JS'
await page.goto("/");
await expect(page.getByTestId("typing-test")).toBeFocused();
await type((await text()).slice(0, 5));
await expect(page.locator('[data-testid="text-display"] .text-correct')).toHaveCount(5);
await shot("five letters");
note("prefs", await page.evaluate(() => localStorage.getItem("typer-preferences")));
JS
```

Handles that hold everywhere:

| What              | Handle                                                                                                                      |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Typing view       | `getByTestId("typing-test")`, focused when it is ready                                                                      |
| Its text          | `getByTestId("text-display")`; a word is `> div > span`, the active one has `data-word-active="true"`                       |
| A letter's state  | `.text-text-pending`, `.text-correct`, `.char-corrected`, `.char-wrong`, `.char-missed`, `.char-extra`                      |
| Caret             | `await cursorAt(n)` waits until letter `n` of the text is in view with the caret on it. Count `n` from the keys you pressed |
| Modes and options | `await choose("words")`, then `await choose("25")`: buttons by their name, with `aria-pressed`                              |
| Result            | `getByTestId("results")`, `result-wpm`, `stat-accuracy`, `stat-time`, `pb-chip`; `getByLabel("Recent results")` comes last  |
| Pages             | links `type`, `library`, `Settings` in the header, `about` in the footer                                                    |

## Measure

Four things that reviews ask about and no journey shows. They need the production build:

```bash
.claude/skills/verify-typer-site/scripts/typer.mjs down --as <name>
.claude/skills/verify-typer-site/scripts/typer.mjs up --built --as <name>
.claude/skills/verify-typer-site/scripts/measure.mjs keys
.claude/skills/verify-typer-site/scripts/measure.mjs contrast
.claude/skills/verify-typer-site/scripts/measure.mjs shift
.claude/skills/verify-typer-site/scripts/measure.mjs downloads
```

| Measure     | What it does                                                                                                            | Fails when                                                                                         | What it can't tell                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `keys`      | 300 real keys in a 1,000 letter text; time from the key event to the end of all the app's work on it                    | the first key or the 95th percentile takes 16 ms or more, also on a CPU made 4 times slower        | the time to paint after that, and keyboards and screens themselves                           |
| `contrast`  | picks each theme in Settings, then compares the painted colour of each visible letter with the painted colour behind it | the worst letter that is upcoming, typed or wrong is under 4.5 to 1                                | whether it is pleasant to read. Colours are whole numbers, so a result is good to about 0.05 |
| `shift`     | holds the fonts back for 1.5 seconds on each page and adds up what moves                                                | a page shifts by more than 0.1, the limit for "good" in Core Web Vitals                            | shifts of under a pixel; `report.json` names what moved                                      |
| `downloads` | gzips what each page fetches from the site until the network is quiet                                                   | never: compare it with the same run on `main`, and with the budgets in `docs/performance-guide.md` | the exact bytes on the wire, as the host uses its own compression                            |

Compare speed on the same machine at the same time, one checkout after the other. `keys` notes the machine's load in its report.

## Evidence

```bash
.claude/skills/verify-typer-site/scripts/typer.mjs proof typing-test    # prints the folder, and makes it
```

`drive.mjs` and `measure.mjs` write there by themselves: `$TYPER_PROOF/<feature>/`, or without that variable `~/code/artifacts/recordings/<branch>/<feature>/`, with the commit in place of the branch when none is checked out. It is outside the checkout, so it stays after `down` and after the worktree is gone.

- `report.json`: address, commit, each step's outcome, notes and console errors. A run with `--step` writes `report-<step>.json` instead.
- `<step>-<name>.png` and `.aria.txt`: the screen, and the same page as a screen reader has it.
- `<step>.trace.zip`: every action with the page before and after it. Open it with `pnpm exec playwright show-trace <file>`.

A proof counts when it:

- goes the user's way, with real keys and clicks, and never calls the app's own code;
- shows the action and what came of it, not only the last screen;
- compares what is shown with something the app didn't make: the keys pressed, the time measured here, the source of the text. The screen and the database agree with each other even when both are wrong;
- checks the side effect too: the rows in the database, and what a reload shows;
- replaces nothing of ours. Only standardebooks.org is answered from fixtures, because it isn't ours;
- was looked at. Open the pictures: a step can pass on a page that looks wrong.

Never weaken a step to make it pass. If the app is at fault, report it and write it under that feature's Gotchas.

Reviewing somebody else's change: start your own server from the commit under review, run the map yourself, and read their evidence only after writing down your own findings.

## Cleanup

```bash
.claude/skills/verify-typer-site/scripts/typer.mjs down --as <name>
```

It stops the process that `up` started and its children, by the pid in the state file, and removes the state file, the log and the build. The evidence stays. Run it after a failed attempt too: it also ends an `up` that is still starting. Browsers close by themselves.

If it answers `not stopped`, the server is somebody else's. Work in a worktree of your own instead of using `--force`.

## Helpers

| Script                                                                        | Use                                              |
| ----------------------------------------------------------------------------- | ------------------------------------------------ |
| `scripts/typer.mjs up [--built] \| doctor \| down \| proof <feature>`         | one server per checkout, and the evidence folder |
| `scripts/drive.mjs <feature \| file.md \| -> [--step "name"] [--url address]` | runs the steps of a feature file                 |
| `scripts/measure.mjs keys \| contrast \| shift \| downloads [--url address]`  | the four measures                                |

The regression tests are elsewhere and don't replace a proof: `pnpm test:run` for units, `pnpm test:e2e` for the browser. The latter takes over any server already on its port, 3000 by default, so give it one of your own with `PORT=4390 pnpm test:e2e`. Run `typer.mjs down` first: Vite refuses a second dev server for the same checkout.
