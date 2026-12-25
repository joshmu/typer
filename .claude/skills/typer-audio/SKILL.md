---

name: typer-audio
description: Make, replace and review the sound of Come True, the game at /game in typer - key sounds, blows, creatures, the air of a place, music and the mix. Says what decides when something sounds and what makes it, generates material on this machine, measures loudness and spectrum, and gets a blind listen from a model that can hear. Use for any change to src/lib/game/sound or to a recorded sound, and before calling a sound finished. Not for the site's own key clicks, and not for whether the switch works (verify-typer-game, feature sound).
---

# The sound of Come True

Sibling: `verify-typer-game` proves that sound is off until it is asked for, waits with the ride and does what the settings say.

You can't hear. Measuring tells you that a sound is correct, and never that it is good. So each gets both: a measurement, and a **blind** listen by a model that isn't told what the sound is meant to be. A person's ears decide last.

All commands run from the root of the checkout, with this in every new shell:

```bash
A=.claude/skills/typer-audio
```

## What there is

The player is the drummer: each key strikes something, and the music goes with the hands. Pictures and sound decide nothing. They hear what the rules and the picture say has happened.

| Who                                   | What it does                                                                                                                                          | Changed by |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `src/lib/game/sound/ride-sound.ts`    | When there is sound at all: after a key, with the switch on, and not while another tab is in front. Hands the options over                                | hand       |
| `src/lib/game/game.ts`                | Passes events on. Those the music needs at once go straight there (`ONLY_HEARD`); the rest come from the picture, in the frame in which they are seen | hand       |
| `src/lib/game/made/sound/score.ts`    | What each event sounds like, and when                                                                                                                 | the draft  |
| `src/lib/game/made/sound/engine.ts`   | Voices, rooms and the mix                                                                                                                             | the draft  |
| the rest of `src/lib/game/made/sound` | Draws every sound from numbers, in a worker                                                                                                           | the draft  |
| `src/lib/game/sound/packs.ts`         | Fetches recorded sounds. Until one is here, and if it never comes, the drawn one plays                                                                | hand       |
| `src/lib/game-options.ts`             | What a player can set: all, music, keys, world (creatures and blows) and air, each 0 to 1 by ear                                                      | hand       |

"The draft" is outside this repository. Everything in `made/` is written by a tool, and a test fails when somebody edits it: [docs/game-move.md](../../../docs/game-move.md) says how to bring a change in, or how to take a file by hand.

**Recorded files are not in git.** `src/lib/game/sound/packs.json` says which file has which sound, and where in it. The files lie in a store, and the site passes `/sounds/` on to it (`src/lib/game/sound/store.ts`). Their names carry a hash, so a file never changes once it is there. To hear new ones before they are in the store, serve their folder and start the site with its address:

```bash
node scripts/game/packs.mjs <folder with index.json and the mp3s> <out>
TYPER_SOUNDS=http://127.0.0.1:<port> pnpm dev
```

## What it is held to

| What                                     | Limit                                        | Where it is checked                                        |
| ---------------------------------------- | -------------------------------------------- | ---------------------------------------------------------- |
| No audio before a key and an open switch | Never                                        | `ride-sound.test.ts`, and `drive.mjs sound` of the sibling |
| A missing or late file                   | The drawn sound plays, and nothing waits     | `packs.test.ts`                                            |
| Downloads                                | 500 KB to begin, 700 KB a place, 6 MB in all | `pnpm build && pnpm check:budgets`                         |
| A key is heard                           | Within 10 ms                                 | By hand, in the draft                                      |
| A whole ride                             | About -16 LUFS, and peaks under -1 dBTP      | `measure.py` on a recording                                |
| A blow against what lies before it       | 9 LU louder                                  | `measure.py` on both                                       |

The last three have no test here. If you measured them, say on which recording. If you didn't, say that.

## Make or replace a sound

1. **Say what it is**: a thing, its material and size, and what happens to it. Not a mood.
2. **Pick its source.** Stone, metal, wood, water, weather, crowds: generate it. An exact start, the lowest octave, a tone that follows the hands, or a thousand variations: write it in code. The best are laid over each other: code for the first milliseconds and everything under 80 Hz, generated material above, the room last.
3. **Generate** three takes at least. Each line of the list is `name<tab>seconds<tab>prompt`. Read [references/generating.md](./references/generating.md) before you write one.

   ```bash
   $A/scripts/generate.sh <list.tsv> <folder> [first seed] [takes]
   ```

   It says so when the generator is missing. `$A/scripts/setup.sh` installs it: 1.7 GB, under licences that the owner of the machine has to accept, so ask first. One run at a time.
4. **Choose by review**, not the first that works.
5. **Finish it**: cut to the first real sample, let the end die away, peaks under -1 dBTP. A loop ends where it begins.
6. **Keep the list and the seeds** with the source. A sound file is a build product: the same line and seed make it again.
7. **Bring it in**: a file goes through `packs.mjs`, code through the port tool. A new creature or place needs its sounds in both ways, because the drawn one plays until the file is there.

Done when it was measured, heard blind, and named for what it is, or somebody accepted that it isn't.

## Review

1. **Measure.** Length, loudness, range, peak, how quiet the end is, and the share of energy in each band:

   ```bash
   $A/scripts/measure.py <files…>
   ```

   Look out for a peak at 0 dBFS, a blow with less than a tenth of its energy under 120 Hz, and an end that isn't silent.
2. **Join** short sounds into one file, shuffled, with one among them that you know to be good or bad:

   ```bash
   $A/scripts/join.py <out.wav> <gap seconds> <files…>
   ```
3. **Listen, if the owner has said yes.** This costs money: some US cents each time, on the account of whoever owns the key. It goes to a model on [OpenRouter](https://openrouter.ai), with a key in `OPENROUTER_API_KEY`. Ask the owner of that key first, each time or for an amount, and pass on what was allowed. Without a yes, stop at the measurements and say so.

   ```bash
   $A/scripts/listen.mjs <file> <question file> --most <US dollars>
   ```

   Send only sound that was made for this game: it leaves this machine.
   - **Ask openly first**: what do you hear? [ask-many.txt](./references/ask-many.txt) is for a row of sounds, [ask-one.txt](./references/ask-one.txt) for a stretch of the game. A sound that is taken for something else has failed, whatever its mark.
   - **For a choice, both orders.** `$A/scripts/pairs.py` lays the same moments of two versions side by side. Run it twice, the second time with the versions swapped. It leans towards the one it hears last, so a preference that turns with the order is a tie. Trust the preference and not the marks, which move by about three points from call to call.
   - **Keep a file under 75 seconds**, and at most three pairs. An answer that doesn't describe what was heard is a failed call, not a verdict.
   - Said once is a hint, said twice is a finding. It hears in mono, and it sometimes makes things up.
4. **A person's ears last**: two versions without names, on ordinary headphones and on the speakers of a phone.

Done when two listens agree, and what they agree on is mended or written down as accepted. If nobody listened, the report says "measured, not heard".

## Helpers

| Script                                | What it does                                   | Needs                          |
| ------------------------------------- | ---------------------------------------------- | ------------------------------ |
| `scripts/setup.sh`                    | Installs the generator                         | A Mac with Apple Silicon, `uv` |
| `scripts/generate.sh <list> <folder>` | Clips from a list of prompts and seeds         | The generator                  |
| `scripts/measure.py <files…>`         | One line of numbers for each file              | `uv`, `ffmpeg`                 |
| `scripts/join.py <out> <gap> <files>` | One listening file from many sounds            | `uv`                           |
| `scripts/pairs.py <one> <two> <out>`  | The same moments of two versions, side by side | `python3`, `ffmpeg`            |
| `scripts/listen.mjs <file> <ask>`     | One blind listen. Costs money                  | `ffmpeg`, `OPENROUTER_API_KEY` |

Each says at its top how it is used, and prints it when it is called with nothing. Not `setup.sh`: that begins to install.
