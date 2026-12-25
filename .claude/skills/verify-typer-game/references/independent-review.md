# Independent review

`measure.mjs` says whether the game keeps to its limits. It can't say whether anybody understands it, likes how it looks or wants another go. That takes judges who did not make it, who don't know what was hoped for, and who don't hear each other first. This page is for whoever runs such a review. The questions themselves are in [questions.md](./questions.md), and every packet has a copy.

## Making a packet

```bash
G=.claude/skills/verify-typer-game/scripts
$G/packet.mjs 7                                         # one build
$G/packet.mjs 7 --against before=http://127.0.0.1:4000  # two, as A and B
```

For two builds, start the other one from its own checkout with that checkout's `typer.mjs up --built --as <name>`. Both must have the test handle. `packet.mjs` prints the folder to give away and, apart from it, the key. The folder has:

| In it                          | What it is                                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `A/`, and `B/` with two builds | One build each, in shuffled order                                                                                                     |
| `A/stills/`                    | Pictures at fixed moments and at random ones, each also in grey and as black shapes                                                   |
| `A/films/`                     | The ride at 60 frames a second and the same frames at a quarter of the speed, both also as somebody sees it who asked for less motion |
| `A/measured.md`                | The table of `measure.mjs`                                                                                                            |
| `play.md`                      | Where it is running                                                                                                                   |
| `questions.md`                 | What each part is asked                                                                                                               |

Look through it once before it goes out, only to see that it is complete. If a random still is an ugly one, it stays: that is what it is for.

## The parts

| Part              | May see                                     | May not see                                              | Judges                                                                              |
| ----------------- | ------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| The stranger      | `stills`, in colour                         | Everything else                                          | What is this, where am I, what do I do next, who is chasing me                      |
| The art director  | `stills`, `films`                           | The table, the code                                      | Style, light, outlines, whether anything looks like a toy or cheap                  |
| The animator      | `films`, at a quarter of the speed first    | The table, the code                                      | Weight, contact, sliding, popping                                                   |
| The player        | The running game; the table only afterwards | The films, the code                                      | Whether it is fair and clear at 40, 70 and 110 words a minute, and worth another go |
| The safety reader | `films`, `measured.md`, the running game    | The code                                                 | Flashing, less motion, contrast, being stuck without a mouse                        |
| The code reviewer | The diff and the docs in the repo           | The packet, the maker's summary, the pull request's text | See below                                                                           |

One judge takes one part. Somebody who has seen the game before can't be the stranger.

An AI that plays drives real keys at three speeds:

```bash
for wpm in 40 70 110; do $G/ride.mjs --url <address> --seed 7 --wpm $wpm --for 180; done
```

It can also use the page directly. These hands choose without understanding, so for the questions about choices it has to read the road and choose for itself.

### The code reviewer

Give them the branch and these questions, and no explanation. If they need one, that is a finding about the docs.

1. From `CLAUDE.md` and `docs/game-design.md` alone, can you say where a new rule, a new body and a new sound would go? Is the code where the docs say?
2. Does anything in the picture or the sound decide what happens in the ride?
3. Can the same seed and keys ever give another ride? Look for clocks, chance and the order things are loaded in.
4. What does a key do, from the browser to the screen? What in there grows with the length of the ride?
5. What is made and never given back?
6. Does a player ever load any of the test handle? Do the names in its contract still mean what they say?
7. What happens when something is missing: the network, storage, the graphics card?
8. Which test would still pass if the thing it names were broken?

## The rules

- A judge is never the maker, nor an agent that worked on the change or read about it. Start an AI judge fresh, with nothing but its part, the rules in `questions.md` and the path to the packet. Don't fork a session that knows more.
- Say nothing of what is new, what was hard or what you are worried about. "What do you think of the light?" already tells them that there is something about the light.
- Nobody sees another's answers before their own are written down.
- Every finding has a place: a second, a still, a line of the code or what was being typed. Send back one that has none.
- Every finding is **blocks release** or **can wait**.
- "I couldn't tell" is an answer. Count it: when several can't tell who is chasing them, that is a finding.
- An AI judge is said to be one, in its own answers and in the summary. No number of them replaces one person playing. Models agree with each other more than people do, so five that say the same are not five opinions.

## Putting the answers together

1. Collect all answers before reading any.
2. Put findings about the same place together, and keep who said it and how many could have. Two parts that found the same thing without knowing of each other weigh more than either.
3. Look at every place yourself, on the ride beside the key: `film.mjs A-ride.json --stills <second>` or `measure.mjs A-ride.json --parts`, with `--url` for a build that is not this checkout's. Mark each finding _seen_ or _not found_. Don't drop one that you can't find; say so.
4. Where they disagree, write down both. Don't average them. A stranger who is lost is not outvoted by an art director who isn't.
5. Only now open `key.json` and say which was A.
6. Write the summary: who the judges were and which were AI, what blocks, what can wait, what nobody could tell, and what was not looked at.

## Going round again

- One finding that blocks and was seen: fix it, make a new packet, and ask the part that found it and one new judge of the same part. The new one is never told what was fixed.
- Two parts that disagree about something that would block: ask a third, new one, with the same question and no more.
- A stranger's first look is used up. Every round needs a new one.
- Stop when a round has nothing new that blocks. Stop as well after three rounds, and ask a person: more judges won't settle it.
- If no person has played it, the review is not finished, and the summary says that first.
