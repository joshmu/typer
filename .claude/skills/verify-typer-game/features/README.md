# Come True verification map

This folder is the maintained source for checking what a player can do in Come True, the game at `/game`. Read this page, then the feature's own file, and run its steps with `drive.mjs`. The words the game uses are in [CONTEXT.md](../../../../CONTEXT.md).

## Baseline preconditions

- `typer.mjs up --built --as <name>` has been run for this checkout, no source has been touched since, and `typer.mjs doctor` says `"ok": true`.
- Every step opens the game in a fresh browser profile, so there is no progress, no book and no choice left over from anything else. A step that needs an earlier ride makes one.
- `/game?testMode=1&seed=7`: the seed always begins the same ride and asks nobody who rides: it is Vellum, or `&rider=toll`. `&choose` asks after all. `testMode` puts the test handle on `window.__comeTrue`.
- Without a seed the page asks who rides, as it asks a player. The question is there long before the picture, so `open("")` waits for both.
- Lanes, finds and most of the map are for people who have ridden before. `open(query, { runs: 6 })` makes the browser of somebody who has ridden six times: a first visit writes its row, and the step changes the count in it. Say so in a report. With `quiet: true` nobody is behind, for steps that are about something further on.
- Never point these steps at a server that somebody else started.

## Driving conventions

- `node .claude/skills/verify-typer-game/scripts/drive.mjs <feature>` runs every step of a file, `--step "<first words>"` runs one.
- Keys are real keys from the browser, typed by `ride(until)` or `press(key)`. The test handle is only read, never used to do what a player does. The clock is the real one.
- Wait for `phase("choosing")`, `phase("waiting")`, `phase("riding")` or `phase("ended")`, which read `data-phase` on `game-shell`. Don't wait for a fixed time.
- Prefer roles and names, then `data-testid`.
- `ride(until)` gives up after eight minutes. On a very busy machine the hands are slow, the rider is caught, and a step that waits for something further on never gets there. Open it with `quiet`, unless the step is about being caught.
- The picture itself has no elements in it. Ask `now()` what is on the road, and look at the `shot()`.

## Proof and skip reporting

- A step takes a picture before and after what it does. Each comes with an `.aria.txt`, the page as a screen reader has it.
- `report.json` in the proof folder has every step, its notes, and the commit.
- A step that saves something reads the rows back with `rows(table)`, and looks again after a reload.
- A step that can't be run is reported with the reason. It is not proved by another one.
- If a step fails, write why under Gotchas in its file and report it. Never make the step easier.

## Feature entry contract

Each file has an H1 with one paragraph, then `Sub-features`, `How to get to it (user POV)`, `Driving it with drive.mjs` and `Gotchas`, in that order. Under "Driving it", each bullet has a bold name, what the player does, what proves it, and one `js` block, which `drive.mjs` runs as it is written.

## Features

- [first-visit](./first-visit.md): a cold start with no shaders ready, and a clock that goes backwards.
- [start](./start.md): the question, the first key, quiet mode, the hints on the spines, less motion.
- [characters](./characters.md): being each of those who are there, who is not there yet, and being remembered.
- [ride](./ride.md): typing along the road, wrong keys, choosing a word and seeing it come true.
- [lanes](./lanes.md): where the road runs side by side, and changing over.
- [forks](./forks.md): the ways on, and coming to the place that was named.
- [places](./places.md): the nine of them, and the law of each.
- [finds](./finds.md): finding something, being told, and what it is on the map's page.
- [map](./map.md): where I am and what is ahead, while the ride waits.
- [caught](./caught.md): losing the hat, the end of a ride, its last page and the gap that begins the next one.
- [saved](./saved.md): what is still there after a reload, and the book.
- [pause](./pause.md): Esc, a hidden tab, leaving and coming back.
- [sound](./sound.md): off until asked for, on, and silent while the ride waits.
- [settings](./settings.md): the menu for sound, picture, words and play, by keyboard, and what is kept of it.
- [no-keyboard](./no-keyboard.md): a phone, and a keyboard that turns up after all.
- [no-picture](./no-picture.md): no graphics card, no WebGL, a picture that is lost, a download that fails.
- [stuck](./stuck.md): a worker, a shader, a picture, storage, a download or a rider that never comes.
