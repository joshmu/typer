# The game's made code: how it gets here, and what is left

Come True was drafted elsewhere, and people still change that draft every day. This repo gets it through a tool, `scripts/game/port/port.mjs`, which writes `src/lib/game/made/`. **The game that ships is that code.** It is typed strictly and laid out like the rest, but nobody wrote it by hand here and nobody has to have read it. The tests hold it from outside: every body, recorded rides, the work done by one key, and the page in a browser. Why it is done this way is in [tech-decisions.md](tech-decisions.md), record 14, and how the game works is in [game-design.md](game-design.md).

This stays so until the draft stops changing. Then the tool, its plan and this page go, and `made/` is ordinary code.

## Where things are

| Path                         | Holds                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| `src/lib/game/made/`         | What the tool writes. Never edit it: the next run writes over it, and CI fails                          |
| `src/lib/game/`, all else    | Written by hand: where the made parts meet, and what the page needs of them                             |
| `scripts/game/port/plan.mjs` | Where every file of the draft goes: made, by hand, still to take, or left out and why                   |
| `scripts/game/port/`         | The tool, and what it keeps: `brought.json` the ids of what it wrote, `rides.json` rides from the draft |

## The tool

```bash
P=scripts/game/port/port.mjs
node $P <draft>                    # bring what has changed, and say what was taken by hand and has moved on
node $P <draft> --check            # say it, and change nothing
node $P <draft> --map              # every file of the draft: its size, and what becomes of it
node $P <draft> --diff <file>      # what has changed in a file since it was taken by hand
node $P <draft> --settle <file>    # the file here has those changes now
```

`<draft>` is the folder where all parts of the game stand joined. Take a copy of it first, because people are writing in it. A run takes about ten seconds. It also rides ten rides in the draft and writes down how they went. Afterwards: `pnpm typecheck`, `pnpm test:run scripts/game src/lib/game`, then ride it. Commit each run by itself.

- **Bring a creature:** add its line in `scene/creatures.ts` and run the tool. `scene/bodies.test.ts` holds it to what every body has to do. Then look at it with `drive.mjs` and `film.mjs` of the skill `verify-typer-game`.
- **Bring a rider:** the same in `scene/riders.ts`.
- **Take a file by hand:** move it out of `made/`, give it its line in `BY_HAND`, and run the tool. It is now yours. Leave what it does alone until its tests are there, and commit the move before the rewrite, so that git can follow it.
- **Something only this repo needs:** an entry in `EDITS`. It stops the run when it no longer fits.
- **The stage asks after another body by its class** (`body instanceof Hill`): a line in `ASKED_AFTER` and its question in `scene/cast.ts`. Otherwise all of that body's code comes with the first ride, and `pnpm check:budgets` says so.
- **The recorded rides no longer pass:** either the files here that meet the rules (`scene/ride-brain.ts`) have changed what a ride is, which is a fault, or `made/` was brought without them. Run the tool again.

## What is missing

- **Recorded sounds** are not in git. `sound/packs.json` names every file, `scripts/game/packs.mjs` writes it, and somebody who may has to put the files into the store before the build that asks for them goes out. Until then the game makes its own sounds. The skill `verify-typer-release` asks for every one of them. The store serves them with the host's default of four hours in a cache; nothing depends on more.
- **Nobody has played it, and nobody has listened to it here.** What is known comes from simulated hands, from measurements and from pictures.
- **A computer that is busy for a moment** gets a simpler picture, and keeps it until the page is opened again. Only what was given up in the first fifteen seconds comes back, once, after five good ones.
- **The first visit has one long stop**, right after the first picture: the card takes about half a second over the shader that most bodies wear, and nothing on the page is redrawn meanwhile. It is done while nothing moves yet.
- **Who wins, and how often,** was last measured in the draft. This repo has no typists that play thousands of rides.
- **Without a graphics card** the picture takes half a minute and more, most of it shaders, which nothing here can shorten. Keys are answered all the time. The browser itself stands still now and then while it builds a shader, and then nothing on the page is redrawn.

## What could be taken by hand

Nothing has to be, for the game to ship. `TO_TAKE` in the plan has the parts in the order that would help most, and `--map` their sizes: the rules and the text first, because people argue about those, then the map and finds, the road, the country and the light, the camera, and the stage last. Bodies, physics, shaders and the tables of the sound are closer to assets and stay as they are.
