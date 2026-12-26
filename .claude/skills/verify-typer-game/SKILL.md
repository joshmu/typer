---

name: verify-typer-game
description: Verify Come True, the three.js typing game at /game in typer, in a real browser with real keys. Ride it, measure it (readable letters, flashing, sliding feet, frame time, a cold first visit), film it, and make a blind packet for an independent review. Use for any change to src/lib/game, src/components/game or the /game page. Not for Horde, the other game (/horde, src/lib/horde), nor for the typing view, books or settings (verify-typer-site), and not for a deploy (verify-typer-release).
---

# Verify Come True

Typer has two games. This skill is for Come True at `/game`; Horde at `/horde` has `e2e/horde.spec.ts`.

Siblings: `verify-typer-site` proves the rest of the site and owns the script that starts the server; `verify-typer-release` proves what is deployed.

Come True is one long sentence that is ridden by typing it. Every few seconds there is a gap with two or three words, and the one that is typed comes true. Something behind eats the sentence. How it works is in [docs/game-design.md](../../../docs/game-design.md), and what it does for a player is in the [feature map](./features/README.md).

All commands run from the root of the checkout, with these two in every new shell:

```bash
T=.claude/skills/verify-typer-site/scripts/typer.mjs
G=.claude/skills/verify-typer-game/scripts
```

## Launch

```bash
$T up --built --as <name>
```

`<name>` is any word that is yours alone, such as `reviewer-2`, and `down` takes the same one.

It builds this checkout, serves it on a free port and prints JSON when a key is answered. Use `--built`: a development server is slower, and speed measured on it is never settled. The scripts below find the server by themselves. **After every edit under `src/` or `public/`, run `$T down` and `$T up --built` again, each with your `--as`.** Until then the scripts refuse to start, and a run fails when a source changes under it. An edit that you take back counts too. So have a checkout of your own while somebody is still writing in this one.

The page asks who rides when `game-shell` has `data-phase="choosing"`, long before there is a picture. A ride can be typed at `data-phase="waiting"`, which is where a game with a seed begins. Every script waits for one of them.

It needs `node_modules` (`pnpm install`), Playwright's Chromium (`pnpm exec playwright install chromium`), and `ffmpeg` for films and packets.

## Doctor

```bash
$T doctor
```

Read-only. `"ok": true` means that the server is ours, comes from this checkout and commit, and answers a key. Then see that there is a graphics card behind the browser, and the test handle:

```bash
$G/drive.mjs start --step "First key"
```

If it fails there, nothing else is worth running. `ride.mjs` prints `renderer`: with `SwiftShader` in it there is no card, and every number about speed is worthless.

## Drive

**A feature.** The steps are in the feature map, one file each. They use real keys and the real clock.

```bash
$G/drive.mjs pause                      # every step of features/pause.md
$G/drive.mjs pause --step "Esc"         # one step
$G/drive.mjs - <<'JS'                   # steps of your own
const page = await open("seed=7");
await ride(({ view }) => view.ground > 30);
await shot("after-thirty-letters");
JS
```

**A ride.** Hands that are as uneven as a person's, with wrong keys, at a speed and on a seed. The ride is kept, and can be played again exactly.

```bash
$G/ride.mjs --wpm 70 --seed 7            # to the end, up to about ten minutes
$G/ride.mjs --wpm 40 --seed 3 --for 90   # leave after 90 seconds
$G/ride.mjs --hands-off 45               # stop typing, and wait to be caught
$G/ride.mjs --replay <ride.json>         # the same ride again, in seconds
```

**The limits.** Holds a kept ride to the table below, and takes a still of each line that fails.

```bash
$G/measure.mjs <ride.json> --beside before=<address>
$G/measure.mjs <ride.json> --only letters,bodies --parts 0-20,41-60
```

The other build is one from before the change, started from its own checkout with that checkout's `typer.mjs up --built --as <name>`. The two take turns, so that whatever else the machine is doing slows both. If there is no older build with the test handle, start a second checkout of the same commit: what the two then differ by is noise.

**Pictures.** On a stepped clock, so no frame is missing however busy the machine is.

```bash
$G/film.mjs <ride.json> --parts 4-12,30-36   # 60 frames a second, and a quarter speed
$G/film.mjs <ride.json> --stills 3,8.5,20
$G/film.mjs <ride.json> --calm               # with less motion
```

**A packet for people who have not seen it.** Blind, and with two builds as A and B. How to choose judges, what each may see and how to put the answers together is in [references/independent-review.md](./references/independent-review.md).

```bash
$G/packet.mjs 7
$G/packet.mjs 7 --against before=<address>
```

**Any rider, any place.** Every script here adds `COME_TRUE` to the address:

```bash
COME_TRUE='rider=toll' $G/ride.mjs --for 60        # vellum toll juno benthe holt crake pavane nobody atrament ione
COME_TRUE='place=harbour' $G/ride.mjs --for 60     # field library harbour winter nursery circus valley mirror last
```

`place` keeps the picture in one place while the rules go on through theirs. Measure and film a ride with the same `COME_TRUE` that it was ridden with. After a change to a body, ride as that body; after a change to a place, in that place.

Which to use: a rule or a page changed, drive its feature. A picture or a body changed, `measure.mjs` and `film.mjs`. A look, a new body, place or way to play, or anything big: all of it, and an independent review.

## What the game is held to

The numbers are in `scripts/lib/limits.mjs`. By default `measure.mjs` looks at the first minute of a ride and its last twelve seconds.

| What                                                 | Limit                                                       | How it is measured                                                                                                                                                                                                                                                           | What it can't tell                                                                                                                   |
| ---------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Every letter is seen before its turn                 | No letter is asked for unseen                               | In every frame, from the same colours as the line about what is in front of them. The note says how long the slowest took to come up, and how near its turn the nearest was                                                                                                  | Whether there was time enough to read it                                                                                             |
| The next seven letters are big enough                | 22 px for an `x`, at 1440x900                               | Four times a second: where the letter is in the world, and how tall its ink stands in the pixels, whichever is less                                                                                                                                                          | Whether the shape is easy to read                                                                                                    |
| They stand out                                       | 4.5 to 1                                                    | The lightest against the darkest part of the real picture round each letter                                                                                                                                                                                                  | Motion, glare, colour blindness                                                                                                      |
| Nothing is in front of them                          | Never                                                       | In every frame: each letter is painted in a colour of its own, and the pixels are read back. The note says how long the longest was, and the longest for a letter whose turn it was                                                                                          | A thin veil of mist. That shows as contrast                                                                                          |
| Nothing thrown or fallen is before them or the rider | Never                                                       | In every frame, from the corners of every loose piece: its outline against places on each letter and on the rider that are further off                                                                                                                                       | What is not loose: hands, claws, his own cloak. For the letters the line above has them                                              |
| Nor does it fill the picture                         | A tenth of it for one piece                                 | The same outline, as far as it is inside the picture                                                                                                                                                                                                                         | Several small ones together                                                                                                          |
| They are in the picture                              | Never outside                                               | The middle of each letter                                                                                                                                                                                                                                                    | Letters behind the title or a caption                                                                                                |
| The picture and the rules agree on the next letter   | Always                                                      | The first letter in the picture against the text that is asked for                                                                                                                                                                                                           | Whether the text itself is right                                                                                                     |
| It is the one that is lit                            | 60 looks in 100                                             | Its ink and its block against those of the two letters after it, from the pixels: one of the two 12 apart in Lab. 99 is usual, and 42 to 51 when nothing is lit, because names have a colour of their own                                                                    | Whether the light is noticed                                                                                                         |
| The rider is at the letter to type                   | Within 6 letter heights, for those who float too            | From the lowest part of him in the pixels to that letter, or to the plate of the space while a space is next                                                                                                                                                                 | Whether his running looks right                                                                                                      |
| He goes on with the typing                           | 0.45 to 0.9 units for each key, about the width of a letter | How far he went in the world over 5 seconds, against the keys that were pressed                                                                                                                                                                                              | Whether it feels quick                                                                                                               |
| The rider, the pursuer and the thing ahead stand out | Half of the outline, in 9 looks of 10                       | Each is left out of the picture to see where it is. Then both sides of its outline are compared: 1.6 to 1, or 22 apart in Lab colour                                                                                                                                         | Whether anybody knows what it is                                                                                                     |
| Flashes over a quarter of the picture                | 3 a second                                                  | Every frame, in 1440 cells. A cell turns when it changes by a tenth of full brightness. A flash is a quarter of the picture turning one way together and back                                                                                                                | Red flashes, small bright ones, and what happens between frames                                                                      |
| The same with reduced motion                         | Fewer, or none                                              | The same ride with the system asking for less motion                                                                                                                                                                                                                         | Whether it makes somebody seasick                                                                                                    |
| A foot or hand on the road stays put                 | 0.1 units, 4 px where a letter is 22 px                     | From where it landed, for as long as the game says it is planted                                                                                                                                                                                                             | Feet that the game never calls planted. The note says how many were                                                                  |
| No foot or hand goes through the road                | 0.1 units                                                   | Against the block under it, in every frame                                                                                                                                                                                                                                   | Bodies going through each other, or through anything but the road                                                                    |
| Nobody jumps                                         | 0.5 units between two frames                                | The middle of every body that is drawn. Whoever is just coming up behind the land, or going down behind it, is left out                                                                                                                                                      | A pose, a part or a shadow that pops. Look at the film                                                                               |
| The same seed and keys give the same ride            | Always                                                      | Played twice in new browsers, and compared with the recording                                                                                                                                                                                                                | Anything on page one, which is laid without chance: a ride that ends there is not settled. Whether another machine draws it the same |
| The slowest frame in a hundred                       | 10 ms at double resolution                                  | The step of the scene and its picture, over the first minute. A picture is drawn eight times in a row and the time shared out, because a card that gets one and then waits goes to sleep and is up to three times as slow. Every third frame, and every one with a dear step | Dropped frames in a real window, heat, battery, and that the step and the picture overlap when it is played                          |
| Draw calls                                           | Under 170                                                   | The most in any of those frames                                                                                                                                                                                                                                              | How heavy each is                                                                                                                    |
| What a first visit downloads                         | Under 1.6 MB                                                | Everything until the network is quiet, without the test handle                                                                                                                                                                                                               | The real transfer size: the local server doesn't compress                                                                            |
| A key is dealt with                                  | 16 ms, the slowest of 120                                   | From the first listener to the last, with real keys                                                                                                                                                                                                                          | The wait for the screen. The note has the wait before it                                                                             |
| A cold first visit asks who rides                    | 0.5 s, the slowest of 5 launches                            | A new browser each time, until a name can be typed                                                                                                                                                                                                                           | A slow connection                                                                                                                    |
| And the one who was named rides                      | 3 s, the slowest of 5 launches                              | The name is typed at once. Until the picture is there, with shaders that nobody has compiled. A launch that takes a minute has hung and fails                                                                                                                                | A slow connection, another graphics card                                                                                             |
| Nothing stalls after that                            | No gap over 50 ms in 20 s                                   | Between frames, while typing with real keys. The script never asks the browser about a shader: the answer waits for the card, and that was a stall of its own                                                                                                                | Which of the two is at fault, the game or the machine                                                                                |

A line **holds**, **fails** or is **not settled**. Anything that is a time is not settled when the load of the machine was above its number of cores, when there was no other build beside it, or when it wasn't a production build. That is so whichever way it came out: a good number from a busy machine is luck too. A hang fails always. `measure.mjs` exits 1 when a line fails, and 2 when none does but something isn't settled. Never report the second as a pass.

### Where a limit looks unfair, and is not

- **A rider who floats.** He has no feet to stand at the letter with, so he could be let off the distance. He isn't: how high he hangs costs him two to four of the six letter heights, and what breaks the limit is how far he trails behind the letter. That is the same fault in a rider with feet. What he is let off is feet: `limbs` is empty for whoever isn't meant to stand on the road, and those lines then only judge the others.
- **A rider who waits at a gap.** Until 26 December the distance was measured to the next letter even while a space was next, and where he has to jump that letter is on the other side. A space is typed too, and has a plate that is lit, so while one is next the distance is measured to that plate. The limit is what it was, and whoever waits too far from the edge still breaks it.
- **A place that is meant to be dark.** The nursery and the library are dark on purpose, and "stands out" could be lowered for them. It isn't, for the letters or for anybody: in the dark a body has to be told by a rim of light instead of by its colour, and the limit takes either. A place that fails there is too dark to play in, however good it looks.
- **A giant that comes or goes.** One takes over from another 80 units away: the first sinks behind the land in a third of a second while the next comes up. That is several units a frame and meant to be so, and `bodies()` marks both as passing for as long as it takes. It is the only way to be let off, and whoever stands there and then jumps is still caught. Whoever has been made small is there twice, far off under his own name and "by the road". The far one keeps the name when he is drawn with another body, so he is caught if he moves with the change.
- **The next letter stands up.** Its plate is lifted when its turn comes, and a slab that was hit is drawn where it was a frame ago. Until 26 December `sample()` said where it would lie without that, up to 22 px lower, and for a narrow letter the line about contrast then looked beside its ink. It now says where the slab is drawn.
- **A word that was only just laid.** Its blocks come up from under the road in less than half a second, while the letters before it are typed. The lines about size, contrast, cover and picture leave such a letter out until it is seen for the first time, for twelve frames at most, and never once it is its turn. After that it has to stay in sight: a letter that was seen and then goes behind something is covered, and one frame of it fails the line. A claw or a cloak that brushes over a letter for one to three frames is known; look at the longest in the note, and at its still. That it comes up in time is held by the first line, which looks at every frame.
- **Riders who report no feet** and have some (Mrs Holt, Crake, Benthe, Atrament) are not judged by the lines about feet at all. Look at the film, and say that you did.

**A ride that is played again has everybody there from the start.** In a real one whoever is met for the first time comes a third of a second late, and something stands in for him until then. What goes wrong only then is not seen by `measure.mjs`: until 26 December nobody who came late was ever known for a hill, and its tail lay before the words. `src/lib/game/scene/late.test.ts` holds that, and a ride with real keys in a fresh browser shows it.

Numbers that the game says about itself are not proof. The scripts count the keys, time them on their own clock, and read letters, light and feet from the pixels, and then ask whether the game agrees. Do the same in a step of your own: a count on the screen and the same count in the database can both be wrong.

A new line or step is worth something only once it has failed. Break the game in a scratch checkout in the way that it should catch, build, and see it fail there and nowhere else.

A failed line is a finding about the game. Report it with its second and its still. Don't change a limit, the parts or the seed to get rid of it.

## Evidence

`$T proof <name>` makes and prints a folder outside the checkout, `$TYPER_PROOF/<name>` or a folder named after the branch. The scripts use `game-<feature>`, `ride`, `measure`, `film` and `packet` by themselves; `--out` puts it somewhere else. Name the folder in your report.

A proof has:

- the real path of a player: real keys in a real browser. The test handle reads, and steps a ride that was played before. It never does anything for the player;
- the action and what came of it, not only the last picture;
- what was saved: the rows in the browser's database, and what a reload shows;
- the commit, which every report has, and the load for anything about speed;
- numbers that you counted or timed yourself, beside what the game says;
- what failed, what isn't settled and what wasn't tried.

Look at the pictures yourself before you call it proved. A script can't see that something is ugly.

## Cleanup

```bash
$T down --as <name>
```

It stops the server that you started here, and nothing else. It refuses one that `up` started under another name. Browsers close with the script that opened them. If you started another build to measure beside, run its own `typer.mjs down --as <name>` from its checkout. The evidence stays where it is.

## The contract

`/game?testMode=1` puts a small handle on `window.__comeTrue`. Its types and what each name means are in [src/lib/game/testing/contract.ts](../../../src/lib/game/testing/contract.ts), and `e2e/game-handle.spec.ts` holds it. Players never load it. These scripts use nothing else of the game's inside, so they go on working whatever changes in it, if it keeps:

- `/game`, with `?testMode=1` and `?seed=`, and `data-testid="game-shell"` with `data-phase` going `choosing` (left out with a seed), `waiting`, `riding`, `ended`, and `data-picture` going `coming`, `here`; the canvas inside `data-testid="game-world"`
- `inspect()`: `phase`, `wants`, `text`, `options`, `quality`, `sentence`, `finds`, and of `view` at least `time`, `wpm`, `ground`, `place`, `chapter`, `run`, `lead`, `danger`, `streak`, `hat`, `over`, `why`, `ahead`, `behind`, `hero`, `lane` and `hops`
- `recording()`, and `replay(setup, keys)` with `advance(seconds)`: the same keys give the same ride and the same pictures, with every body there from the start and no clock but this one
- `draw(without?)` for `rider`, `pursuer` and `ahead`, `gpu()` and `info()`
- `sample()`: the next seven letters, where each is, how big, and whether it is covered. While a name is asked for, `options` has the letters of every name that can be typed
- `inTheWay()`: every loose piece that is before the rider or one of those letters, or large in the picture
- `bodies()`: where everybody is who is drawn, whether he is just coming or going behind the land, and for each foot or hand its place, the height of the road under it, and whether it is meant to be standing still

`rider` is whoever the player is, `limbs` may be empty for somebody without feet, and `options` are the words on offer wherever they stand. If a name has to change, change the contract, its test and these scripts in one commit.

## Helpers

| Script                             | What it does                                         |
| ---------------------------------- | ---------------------------------------------------- |
| `$T up`, `doctor`, `down`, `proof` | Owned by `verify-typer-site`, see there              |
| `$G/drive.mjs <feature>`           | Runs the steps of a feature file                     |
| `$G/ride.mjs`                      | Rides with real keys, keeps the ride, plays it again |
| `$G/measure.mjs <ride.json>`       | Holds a ride to the limits                           |
| `$G/film.mjs <ride.json>`          | Films and stills                                     |
| `$G/packet.mjs <seed>`             | A blind packet for reviewers                         |

Each prints how it is used at the top of its file. `scripts/lib/` is shared by them and is not run by itself.
