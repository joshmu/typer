# Typer site verification map

This directory is the maintained source for verifying what a user of the Typer site sees and does. Read this index before driving the app, then use the matching file as the recipe.

## Baseline preconditions

- Start this checkout with `typer.mjs up --as <name>`, and require `"ok": true` from `typer.mjs doctor`.
- Never drive a server that this verification didn't start.
- Nothing to seed: each step begins as a first visit, in a browser profile of its own.
- Standard Ebooks is answered from `e2e/fixtures`, with one short book.

## Driving conventions

- Run a file with `.claude/skills/verify-typer-site/scripts/drive.mjs <name>`. It runs the code as written here, so the map can't drift from what is proved.
- Prefer roles, labels and test ids to classes and positions. The classes that mark a letter's state are the exception: they are what the user sees.
- Read the text from the page before typing it.
- Wait for something the user would see, not for a time.
- Compare a number or a text with something that the app didn't make. `type` gives the time it took, `wpm` the speeds that fit it, `cursorAt` checks the caret against your own count, and `source` reads a file of the checkout.

## Proof and skip reporting

- Show the action and the resulting state: call `shot` before and after.
- Prove a change to saved data twice: in the rows, and after a reload.
- Name the feature, the step and the commit with every claim. `report.json` has all three.
- If a step can't be run, say which one and why. Don't call it verified by way of another step.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph on what the user sees. It then has exactly four H2 sections, in this order.

1. `Sub-features` lists short IDs, one line each.
2. `How to get to it (user POV)` lists every way in.
3. `Driving it with drive.mjs` starts with `Preconditions:`, and then has one bullet per step: a bold name, what the user does, what must be seen, and an indented `js` block that does it.
4. `Gotchas` lists what can waste or spoil a run, and what is known to fail.

## Features

- [Type a test](./typing-test.md) covers the five modes, the caret and the line in view, live speed, skipped, extra and corrected letters, restarting and leaving.
- [Read a book by typing it](./books.md) covers the library, the text itself, the percent, the kept place, closing and finishing.
- [Results and history](./results.md) covers the numbers and the chart, the saved rows, bests and the list.
- [Settings and themes](./settings.md) covers every setting and that each is kept.
- [Focus and keyboard](./keyboard.md) covers typing after a stray click, the cue, and use without a mouse.
