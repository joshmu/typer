# Moving the new game in

The new Come True is put together in `src/lib/come-true/`, beside the game that is played (`src/lib/game/`). `/game?testMode=1&new` rides it. When it is whole it takes the other's place, and this page, `src/components/game/NewGame.tsx` and `scripts/game/port/` go. Why it is done this way is in [tech-decisions.md](tech-decisions.md), record 14.

## Where things are

| Path                              | Holds                                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `src/lib/come-true/made/`         | What `scripts/game/port/port.mjs` writes. Never edit it: the next run writes over it, and CI fails        |
| `src/lib/come-true/scene/`        | Where the scene meets everything else: who can be a creature or a rider, the cast, the workers, the world |
| `src/lib/come-true/scene/shapes/` | The workers that shape bodies from numbers when the page opens                                            |
| `src/lib/come-true/testing/`      | The test handle, to the contract in `src/lib/game/testing/contract.ts`                                    |
| `scripts/game/port/plan.mjs`      | Where every file of the draft goes: made, by hand, still to take, or left out and why                     |

## The tool

```bash
P=scripts/game/port/port.mjs
$P <draft>                    # bring what has changed, and say what was taken by hand and has moved on
$P <draft> --check            # say it, and change nothing
$P <draft> --map              # every file of the draft: its size, and what becomes of it
$P <draft> --diff <file>      # what has changed in a file since it was taken by hand
$P <draft> --settle <file>    # the file here has those changes now
```

`<draft>` is the folder where all parts of the game stand joined. Take a copy of it first, because people are writing in it. A run takes about ten seconds. Afterwards: `pnpm typecheck`, `pnpm test:run scripts/game src/lib/come-true`, then ride it.

- **Bring a creature:** add its line in `scene/creatures.ts` and run the tool. `scene/bodies.test.ts` holds it to what every body has to do. Then look at it with `drive.mjs` and `film.mjs`.
- **Bring a rider:** the same in `scene/riders.ts`.
- **Hold a place to the limits:** all nine come with the stage. `COME_TRUE='new&place=harbour'` keeps a ride in one of them.
- **Take a file by hand:** move it out of `made/`, give it its line in `BY_HAND`, and run the tool. It is now yours. Leave what it does alone until its tests are there, and commit the move before the rewrite, so that git can follow it.
- **Something only this repo needs:** an entry in `EDITS`. It stops the run when it no longer fits.

## What is left

Sizes are of the draft; laid out, a file has about a fifth more. A part needs only those above it, unless it says otherwise. Parts with the same number can go side by side.

|     | Part                     | Size                                 | What there is to do                                                                                                                                                                               | Done when                                                                                |
| --- | ------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1   | **Creatures**            | 23 bodies, about 490 KB, made        | A line each, the stand-in goes at the last one. Coarser shapes for afar. Whoever costs over 1 ms of the card                                                                                      | `bodies.test.ts` holds all, and nobody is anybody's stand-in                             |
| 1   | **Riders**               | 9 bodies, 320 KB, made               | A line each, people too (`scene/people.ts`). Feet and hands in `bodies()` for those who have them                                                                                                 | Each rides a minute within the limits, feet included                                     |
| 1   | **Rules**                | 17 files, 246 KB, by hand            | `ride.ts` (94 KB) into about ten files. The names of the state that the handle, the recorder and the stage read. `determinism.test.ts` and recorded rides from the draft, before any name changes | Every recorded ride gives the same events as in the draft                                |
| 1   | **Sound**                | 14 files, 160 KB: 3 by hand, 11 made | Score, engine and switch by hand; kits, notes and bodies made. Its worker. Follows the site's sound switch                                                                                        | The tests of `src/lib/game/sound` pass for the new one, and nothing is made before a key |
| 1   | **Opening**              | `scene/world.ts`, small              | Typing in half a second, on a plain page in front of the picture. Riding in 3 s with no shader ready. No gap over 50 ms after it. Decide whether Vellum and the end need files                    | `measure.mjs --only cold` holds on a quiet machine, and beside the old build             |
| 2   | **Text**                 | 3 files, 88 KB, by hand              | Lines of the story as data a writer can change                                                                                                                                                    | The same rides say the same sentences                                                    |
| 2   | **Roguelike**            | 11 files, 91 KB, by hand             | Map, finds, tiers, what is kept. Its own part of `rideProgress`                                                                                                                                   | Bots of the draft win as often here as there                                             |
| 2   | **Road**                 | 8 files, 79 KB, by hand              | Track, blocks, lanes, ways of going                                                                                                                                                               | `game-work.spec.ts` holds: work done by one key                                          |
| 2   | **Country and light**    | 9 files, 106 KB, by hand             | What a place is made of, in one folder for each. The numbers of the light, with a page that says what they mean                                                                                   | Each of nine places holds the limits for a minute                                        |
| 3   | **Camera**               | 2 files, 33 KB, by hand              | Needs road                                                                                                                                                                                        | Letters are in the picture, uncovered, at every shot                                     |
| 3   | **Stage**                | 3 files, 150 KB, by hand             | `stage.ts` (134 KB) into about fifteen files by what they do. Needs road, camera and rules, and one person who does nothing else                                                                  | The film of a recorded ride is the same picture before and after                         |
| 3   | **Page**                 | 5 files, 30 KB, by hand              | `GameShell` opens the new game: choosing a rider, the bag, pause, the last page, the book, what is kept, no keyboard, less motion. `--diff stage/main.ts` shows how the draft does it             | Every step of the feature map passes                                                     |
| 3   | **Typists and measures** | 5 files, 84 KB, by hand              | `scripts/game/play.ts` and `balance.ts` for the new rules. Needs rules, text and roguelike                                                                                                        | Fair at 40, 70 and 110 words a minute                                                    |
| 4   | **The change**           |                                      | `src/lib/come-true` moves to `src/lib/game`. The old game, its bodies, its Blender scripts, the `/horde` redirect, `NewGame.tsx`, the tool and this page go. Docs and glossary follow             | The skill, run whole, and independent reviews                                            |

Take a part once its draft has stopped changing: what is made follows by itself, what is taken has to be followed by hand.

## What the slice breaks today

A minute in the nursery at 70 words a minute, seed 7. All of these come with the draft, and go when it changes.

- Somebody who turns to paper as the rider reaches him moves four units in one frame, so that the road runs through him.
- Vellum is up to 12 letter heights from the letter to type, where 6 is the limit. He floats high, and the limit was made for feet.
- In the dark, the end and the thing ahead stand out from what is behind them in only 71 and 55 looks of 100. The place is meant to be dark: either the limit says so, or the cold light along their backs gets stronger.
- One letter in 228 looks had too little contrast, 4.2 to 1.
- Frames stall while the rest is made, just after the opening, for as long as a second on a busy machine.

## Budgets

| What                                                                              | Now                                                                                                           | Limit                                                   |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| A first ride: three.js 150, stage and rules 310, a worker 190                     | 653 KB                                                                                                        | 750 KB. The game it replaces needs 940, bodies included |
| Everything, when all are here: about 17 KB more for each creature, 26 for a rider | 670 KB with one of each                                                                                       | 1.6 MB                                                  |
| Bodies as files                                                                   | None                                                                                                          | None                                                    |
| Letters can be typed                                                              | With the ride                                                                                                 | 0.5 s after a first visit begins                        |
| The ride begins, with no shader ready                                             | 2.7 to 3.0 s in the field, on a machine half again too busy; 4 to 5 in the nursery, whose shapes take longest | 3 s                                                     |

`pnpm check:budgets` holds the first two after a build, and `measure.mjs --only cold` the last.
