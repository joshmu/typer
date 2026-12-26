# Come True: game design and architecture

Come True is the game at `/game`. Typer has another one, Horde, at `/horde`: [horde-design.md](horde-design.md). The road is one long sentence, and you ride along it by typing. Every few seconds it leaves a gap: _into a bear that is_ **[iron / wet / tiny]**. The word you type comes true, first of the bear, then of you when you meet it, then of the end, the full stop with arms that is eating the sentence behind you.

This page says how the game works, where its parts are, and what must stay true when it changes. Words in the code are in [CONTEXT.md](../CONTEXT.md). Most of the game's code is written here by a tool from a draft that is still changing: which files those are, how to bring a change in, and what is still missing is in [game-move.md](game-move.md). **Never edit a file in `made/`.** Why it is built this way is in [tech-decisions.md](tech-decisions.md), records 11, 12 and 14.

## The parts

| Path                                                          | Holds                                                                                                         | Written by |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------- |
| `src/lib/game/made/rules/`                                    | The ride with no pictures: rules, words, scenes, voice, the ways and lanes of the road. Pure and seeded       | the tool   |
| `src/lib/game/made/rogue/`                                    | What lies over a ride: the map, the finds, commas, tiers. Pure and seeded too                                 | the tool   |
| `src/lib/game/made/stage/`                                    | The picture: road, camera, country, who stands where                                                          | the tool   |
| `src/lib/game/made/{bodies,physics,places,road,sound}/`       | Bodies, how they move, the shapes of places, letters and light, music and effects                             | the tool   |
| `src/lib/game/scene/`                                         | Where the picture meets everything else: the renderer, who can be a creature or a rider, the workers          | hand       |
| `src/lib/game/scene/ride-brain.ts`                            | A ride as the picture wants to see it, and as the page asks about it. It decides nothing                      | hand       |
| `src/lib/game/index.ts`, `game.ts`                            | The one way in, `openGame`, and one visit to the page: rides, one after another                               | hand       |
| `src/lib/game/{choices,notices,pockets,progress,recorder}.ts` | Which ride is next, what is said over the world, the map and finds, what is kept, a ride key by key           | hand       |
| `src/lib/game/choosing/`                                      | The question who rides: what has been typed of a name, and where its letters stand, with or without a picture | hand       |
| `src/lib/game/road/`                                          | The letters: their outlines, plain numbers for the page, and the picture that the card draws them from        | hand       |
| `src/lib/game/friend-link.ts`, `demonstration.ts`             | A page for a friend as the text of an address. The hands that ride where there is no keyboard                 | hand       |
| `src/lib/game/sound/`                                         | When there is sound, and when there is none                                                                   | hand       |
| `src/lib/game/testing/`                                       | The test handle of `?testMode=1`, and the contract it keeps                                                   | hand       |
| `src/lib/ride-store.ts`                                       | Where progress and rides are saved                                                                            | hand       |
| `src/components/game/`                                        | The page: the question, the shelf, pause and map, the last page, the book                                     | hand       |

The rules emit events (`Happening`), and pictures and sound only listen. Nothing in a picture or a sound may decide anything.

## The rules

Everything in the world, the rider and the end included, is six numbers: size, heat, water, noise, heart and body. Twelve words move them, two for each: _enormous_ and _tiny_, _burning_ and _frozen_, _wet_ and _dry_, _loud_ and _asleep_, _kind_ and _hungry_, _iron_ and _paper_. No two begin with the same letter, so the first key is always the decision. Said twice, a word is twice as true.

Then a few rules run over whatever touches, until nothing changes: fire spreads to paper, wet paper is gone, loud wakes sleepers, hungry eats anything smaller. They are data, in `made/rules/world.ts`, and each says itself in one line.

- **Taught by being seen.** Rules nobody could guess (what rubs off on you, what the end wears) are not true at all until a scene has shown them. None of them can decide a loss you had no way to see coming.
- **Places.** Nine: the field, the library, the harbour, the winter, the nursery, the circus, the valley, the mirror and the last page. Most have one law: everything in the harbour is wet, words land the other way round in the mirror.
- **Ways and lanes.** Between gaps the road forks: each way has its own word, a place it leads to and a move that takes you along it (climb, slide, dive, glide and eight more). In places it runs in lanes side by side, each with something on it, and the first letter of a lane's clause takes you over to it.
- **The end** keeps the rider's pace, slowly, so the game fits a slow typist and a fast one. The first time it catches you it takes your hat. The second time the ride is over, at the end of a word and never in the middle of one.
- **A wrong letter** costs one letter of lead. Nothing ever stops the hands: a missing or doubled space is forgiven, and typing on past a mistake is allowed.

## Who rides

Ten riders, each with one rule and a way of moving. `made/stage/who.ts` has their names and lines, `made/rules/heroes.ts` what each does. Vellum, Toll, Juno and Mrs Holt are there from the start; the others are won by riding, and the shelf says how. The game asks who rides with one line, _Type a name_: a letter that begins nobody's name does nothing, another first letter changes your mind, and Enter takes whoever went last.

The ride is laid before anybody is chosen, so `RideBrain.become` tells it afterwards who it is. A setup that names its rider goes through the same call, so that a ride played again is the same ride.

## A ride

Page one, then three acts with a boss at the end of each: the hill you are standing on, the editor, the end itself. The first rides are the shortest and have little in them but the road. Later there is a map to read: stops along ways that split and join, with something to find, to buy, to rest at or to be hunted by. What you find changes what a word, a mistake or a leap is worth, for this ride only. Commas are what things cost.

A ride that gets away is over when its last word has been typed; until then the word stands on the sky as far as it goes. The last page shows the whole sentence, why it ended and what it has opened, and its last gap begins the next ride with the same rider.

Winning opens the next tier, ten in all, each with one more thing against you, said in a line. A loss makes the next ride one easier. Finds, kinds of stops and other ways to tell the story are opened by riding. **None of it makes a rider stronger from the start.**

**Today's page** is the same story, rider and finds for everybody on that day, whatever they have opened. It opens nothing.

## The page

It answers before there is a picture: the question who rides is plain text in the site's own document, and takes keys while the world is fetched and built. When the picture comes it takes the letters over where they stand, with what has been typed.

- **Esc** makes the ride wait and shows the map, the finds and the way out. The next letter also goes on.
- **A hidden tab** makes the ride wait too.
- **What it says over the world** (a place, a find, a lesson) comes one thing at a time and goes by itself (`notices.ts`).
- **Keys** follow the character, so Dvorak and AZERTY work. A layout with no Latin letters falls back to the position (`typed-letter.ts`). Held keys count once.
- **No keyboard** (a phone or tablet): the page says so kindly and the game rides by itself. The first key from a connected keyboard asks who rides.
- **No graphics card**: it says so before the picture comes, draws more simply and with fewer points, never lets a key wait for a frame, and writes the next words as text under the picture. **No WebGL 2** at all: it says what to turn on. **WebGL lost**: the ride waits, and goes on when the picture is back. **Something that never comes**, a worker, a shader, storage, a rider: it is done another way or left out after some seconds, and when the picture itself is late the page offers to begin again.
- **Less motion**: the camera stops swinging and looking round.
- **Screen readers** hear who can be chosen, what the road says from one choice to the next with the words on offer, and how a ride ended. The book is plain text.
- **Sound** follows the site's own sound switch, which is off until somebody turns it on; the key 0 is that switch too. One line under the question says that there is sound, until somebody has answered it. Nothing is made for it, and none of its code is fetched, before a key that is to be heard. While the ride waits the music steps back and the place goes on breathing; with another tab in front it is silent, unless that is set otherwise. Recorded sounds are fetched beside the ride, and until one is here, or if it never comes, the game makes its own.
- **Settings** for sound, picture, words and play open from the question, from a ride that waits and from the site's settings. They are one object, `Options` in `src/lib/game-options.ts`, kept with the site's preferences and handed whole to the picture and the sound whenever it changes. The menu is a table of lines (`options/lines.ts`). Only `pressure` may change who wins.

## What is kept

Everything stays in the browser (IndexedDB, through `src/lib/db.ts`):

- `rideProgress`: one row, with what has been read, learnt and opened, the finds and the tier, who went last, the book, and the ride chosen but not begun. A ride adds its difference to the row, so two tabs don't undo each other.
- `rideRecords`: the last 30 rides, every key with its time, enough to play one again exactly. The book can copy one or save them all.

When storage is blocked everything works until the page closes, and the page says so.

## Determinism

A ride is its setup, its keys and their times. The rules therefore use no clock, no `Math.random` and no browser API: chance comes from the ride's seed, and time only moves through `tick`. `scripts/game/port/rides.test.mjs` checks the folders for these. It also rides ten rides again that the tool wrote down from the draft (every rider, several tiers, today's page, slow hands and wrong keys) and wants the same events in the same order.

## Speed

One key is one letter: it may change that letter, the next one and, at a choice, the stretch it lays. The check in `e2e/game-work.spec.ts` counts work and not milliseconds, so it means the same on every machine: letters touched, geometries, textures and shaders made, and draw calls. It fails when it counts nothing. That a key is dealt with in under 16 ms is not held by CI: `measure.mjs` of the skill `verify-typer-game` times it, by hand and on a quiet computer.

- Bodies are code and not files. Workers shape them from numbers when they are needed, one body at a time, beside the page (`scene/shapes/`).
- Shaders are built and bodies sent to the card before they are seen, a few milliseconds a frame while riding.
- Three levels of detail, chosen from measured frames, and stepped down if two seconds go badly.
- The world is made once and kept when you leave the page, so coming back is immediate.
- Nothing of the game loads anywhere else. `scripts/check-budgets.mjs` holds that, and what a first ride and the whole game may weigh.

## Looking at it

`/game?seed=7` always begins the same ride, and asks nobody who rides: `&rider=toll` says it. `/game?testMode=1` puts a test handle on `window.__comeTrue`: `inspect()` says what is there, `replay(setup, keys)` with `advance(seconds)` plays a recorded ride again on a clock of its own, and `sample()` and `bodies()` say what is in the picture. With it, `&place=harbour` keeps the picture in one place. The handle is a contract, written down in `src/lib/game/testing/contract.ts`: the scripts that check, measure and film the game use nothing else of its inside. Players never load it.

To prove a change, use the project skill `verify-typer-game`.
