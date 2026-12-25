# Come True: game design and architecture

Come True is the game at `/game`. The road is one long sentence, and you ride along it by typing. Every few seconds it leaves a gap: _into a bear that is_ **[iron / wet / tiny]**. The word you type comes true, first of the bear, then of you when you meet it, then of the end, the full stop with arms that is eating the sentence behind you.

This page says how the game works, where its parts are, and what must stay true when it changes. Words in the code are in [CONTEXT.md](../CONTEXT.md). How to make or change a model is in [game-models.md](game-models.md). Why it is built this way is in [tech-decisions.md](tech-decisions.md), records 11 to 13.

## The parts

| Path                                      | Holds                                                                                              |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `src/lib/game/ride/`                      | The whole game with no pictures: rules, words, scenes, voice. Pure, seeded, plain data             |
| `src/lib/game/scene/`                     | The picture: `stage/` joins everything, `road/` is letters, props and light, `cast/` is the bodies |
| `src/lib/game/scene/ride-brain.ts`        | Shows a ride to the stage in the stage's own terms. It decides nothing                             |
| `src/lib/game/sound/`                     | Music and effects, all synthesised                                                                 |
| `src/lib/game/contract.ts`                | The few types the parts share                                                                      |
| `src/lib/game/index.ts`                   | The one way in, `openGame`. `game.ts` is a visit, `world.ts` the renderer it happens in            |
| `src/lib/game/recorder.ts`, `progress.ts` | A ride key by key, and what is kept between rides                                                  |
| `src/lib/ride-store.ts`                   | Where both are saved                                                                               |
| `src/lib/game/testing/`                   | The test handle of `?testMode=1`, and the contract it keeps                                        |
| `src/components/game/`                    | The page: title, last page, pause, the book                                                        |
| `scripts/game/`                           | Tools: read a ride as text, measure balance, build models                                          |

The rules emit events (`Happening`), and pictures and sound only listen. Nothing in `scene/` or `sound/` may decide anything.

## The rules

Everything in the world, the rider and the end included, is six numbers: size, heat, water, noise, heart and body. Twelve words move them, two for each: _enormous_ and _tiny_, _burning_ and _frozen_, _wet_ and _dry_, _loud_ and _asleep_, _kind_ and _hungry_, _iron_ and _paper_. No two begin with the same letter, so the first key is always the decision. Said twice, a word is twice as true.

Then a few rules run over whatever touches, until nothing changes: fire spreads to paper, wet paper is gone, loud wakes sleepers, hungry eats anything smaller. They are data, in `ride/world.ts` (things that touch) and `ride/meeting.ts` (what happens when the rider gets there), and each says itself in one line. What everything costs, in letters of lead, is in `ride/tuning.ts`.

- **Taught by being seen.** Fourteen rules nobody could guess (what rubs off on you, what the end wears) are not true at all until a scene has shown them. None of them can decide a loss you had no way to see coming.
- **Places** have one law each: everything in the harbour is wet, words land the other way round in the mirror.
- **The end** keeps the rider's pace, slowly, so the game fits a slow typist and a fast one. The first time it catches you it takes your hat. The second time the ride is over, at the end of a word and never in the middle of one.
- **A wrong letter** costs one letter of lead. Nothing ever stops the hands: a missing or doubled space is forgiven, and typing on past a mistake is allowed.

## A ride

Page one, then places with a fork between them, and a boss in three of them: the hill you are standing on, the editor, the end itself. Ways of saying things (_not wet_, _wet wet_, _wet and so is the bee_) are learnt at the forks. The last gap of a ride begins the next one. A ride takes about nine minutes; the short story, once opened, takes two.

Ten other ways to ride are opened by one act each (`UNLOCKS` in `ride/scenes.ts`). None makes the rider stronger. On the page they are book spines, and an unopened one shows only a hint. A ride with nobody behind is a switch and needs no opening.

## The front door

The world is drawn before anything is asked. The title stands in the sky over the first letters of the road, and typing them begins, with no start button. The book, quiet mode, sound and the spines sit on one plate at the side. Between rides there is no title: the last gap runs straight into the next first letter.

- **Esc** makes the ride wait, and offers the way out. The next letter also goes on.
- **A hidden tab** makes the ride wait too.
- **Keys** follow the character, so Dvorak and AZERTY work. A layout with no Latin letters falls back to the position (`typed-letter.ts`). Held keys count once.
- **No keyboard** (a phone or tablet): the page says so kindly and the game rides by itself. The first key from a connected keyboard starts a real ride.
- **No graphics card**: it is drawn more simply and says so. **No WebGL 2** at all: it says what to turn on. **WebGL lost**: the ride waits, and goes on when the picture is back.
- **Less motion**: the camera stops swinging and looking round.
- **Screen readers** are told what the page is, and how a ride ended. The book is plain text.
- **Sound** follows the site's own sound switch, which is off until somebody turns it on. No audio is made before that.

## What is kept

Everything stays in the browser (IndexedDB, through `src/lib/db.ts`):

- `rideProgress`: one row, versioned (`PROGRESS_VERSION`), with what has been read, learnt and opened, the book, and the ride chosen but not begun. A row from a newer build is never overwritten. A ride adds its difference to the row, so two tabs don't undo each other.
- `rideRecords`: the last 30 rides, every key with its time. `Ride.replay(setup, log.keys, log.steps)` plays one again exactly. The book can copy one or save them all.

When storage is blocked everything works until the page closes, and the page says so.

## Determinism

A ride is its setup, its keys and their times. `ride/` therefore uses no clock, no `Math.random` and no browser API: numbers come from `ride/random.ts`, and time only moves in sixtieths of a second through `tick`. `determinism.test.ts` checks the folder for all of these, and replays recorded rides and compares every event.

If you change a rule, a line of text or a number on purpose, those recordings change too. Record them again (the test's header says how) in the same commit, and say in the message what changed for the player. If they change when you only meant to tidy, something is wrong.

## Speed

One key is one letter: it may change that letter, the next one and, at a choice, the stretch it lays. The check in `e2e/game-work.spec.ts` counts work and not milliseconds, so it means the same on every machine: letters touched, geometries, textures and shaders made, and draw calls.

- Shaders are built and bodies sent to the card before the first key, or a few milliseconds a frame while riding.
- Three levels of detail, chosen from measured frames, and stepped down if two seconds go badly.
- The world is made once and kept when you leave the page, so coming back is immediate.
- Nothing of the game loads anywhere else. `scripts/check-budgets.mjs` holds that, and the size of the game's code and of the bodies a first ride needs.

## Looking at it

`/game?seed=7` always begins the same ride. `/game?testMode=1` puts a test handle on `window.__comeTrue`: `inspect()` says what is there, `replay(setup, keys)` with `advance(seconds)` plays a recorded ride again on a clock of its own, and `sample()` and `bodies()` say what is in the picture. It is a contract, written down in `src/lib/game/testing/contract.ts`: the scripts that check, measure and film the game use nothing else of its inside. Players never load it.

To prove a change, use the project skill `verify-typer-game`. Without a picture, `bun scripts/game/play.ts` prints a whole ride as it unfolds, and `bun scripts/game/balance.ts` measures who wins and why.
