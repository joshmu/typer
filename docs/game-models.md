# Game models

Come True has 29 bodies: the 24 things a word can make, the bridge, hill and editor that belong to one scene each, the rider (`me`) and the end (`end`). Each is a Python script that Blender turns into a model, and a few lines of TypeScript for what a model cannot hold. How the rest of the game works is in [game-design.md](game-design.md).

## Where things are

| Path                                         | Holds                                                                                                                                                            |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/game/models/blender/<name>.py`      | Shapes, bones and the four skins                                                                                                                                 |
| `scripts/game/models/blender/<name>_acts.py` | Clips                                                                                                                                                            |
| `scripts/game/models/blender/kit*.py`        | What the scripts share. `kit` is for everybody, `kit_a` animals, `kit_b` furniture, `kit_c` machines and rock, `kit_d` people and gaits, `kit_e` land and plants |
| `scripts/game/models/notes.mjs`              | Scale, turn towards the reader, mouth, where flames and drips grow, puddle                                                                                       |
| `scripts/game/models/build.sh`               | The one command that builds bodies                                                                                                                               |
| `public/game/cast/<name>.body`               | What the browser fetches                                                                                                                                         |
| `src/lib/game/scene/cast/`                   | Loads the bodies and moves them. `index.ts` shows how it is used                                                                                                 |
| `src/lib/game/scene/cast/natures/`           | Joint limits, doors, and what no clip can do, by family                                                                                                          |

What a thing is before any word is said comes from the game's own table, `NOUNS` in `src/lib/game/ride/content.ts`.

## Building

You need [Blender](https://www.blender.org) 5.3 or later, and [Bun](https://bun.sh) for the last step.

```bash
scripts/game/models/build.sh wolf whale       # Python to .body, and the list of files
bun scripts/game/models/feet.ts               # when a shape changed: what each body covers, for the road
pnpm test:run src/lib/game/scene/cast         # bones, clips, skins, sizes
```

Set `BLENDER` if Blender is not in `/Applications`. The models (`.glb`) and logs land in `scripts/game/models/build/`, which git ignores: commit the `.py` files, the `.body` files, `files.ts` and `feet.ts`.

Blender does not write quite the same file twice from one source: a few triangles and shades differ, though nobody could see it. So build only what you changed. The step after it is exact: `node scripts/game/models/bake.mjs wolf` always makes the same `.body` from the same `.glb`.

## Changing a body

- **Shape, colour, bones, clips:** the two `.py` files, then build, then `feet.ts` if its outline moved.
- **Flames, drips, mouth, size, turn:** `notes.mjs`, then `node scripts/game/models/bake.mjs <name>` and `node scripts/game/models/list.mjs`. Blender is not needed if the `.glb` is still in `build/`.
- **How far a joint may turn, a door, anything that depends on a number and not on a moment:** its entry in `natures/`. Nothing to build.
- **Fire, ice, wet, dry, iron, paper, tearing, melting:** the shaders, `cast/skin/` for the body and `cast/fx-shader.ts` for what leaves it. They serve everybody.

## Adding a body

You write two Python files and two entries. States, combinations of them, bursts, sleep, fire, water, shadows and the road come with the kit. Copy the nearest relative first: `wolf` for anything with legs, `whale` for one big mass, `church` for hard edges and things people go into.

1. **Flesh.** Facing -X, feet at 0, about 2 units tall. Melt big shapes together with `clay`, lay separate clumps (`lock`) on top, then `paint` and `mark`. About 5,000 triangles. Exaggerate one thing you can name from its outline.
2. **Face.** Everything all four skins share: `Eyes`, lids, teeth, tongue. Up to 3,600 triangles. `nightcap` and `bow` go on bones called `cap` and `bow`, which is what makes them removable.
3. **Bones.** `Rig`, then `melt` for soft parts and `pin` for hard ones.
4. **Paper** with `fold`, 400 to 800 triangles. Build ears, fins and anything thin directly as a few flat faces.
5. **Iron** with `clay`, then `plate`. You choose the seams, where a smith would: hoops round barrels, a ring at each joint.
6. **Ice** with `freeze`: one closed lump of about 250 triangles, and a list of icicles.
7. **Clips.** Seven moods as loops: `idle hungry asleep kind loud frozen wet` (what is wet by nature needs no `wet`). Eight acts that start and end at rest: `notice become met strain eat wake leave cheer`. Turns are in plain world axes about the joint, in degrees.
8. **Entries.** Its notes in `notes.mjs`, and its nature in a file of `natures/`, listed last in `natures/index.ts`. A new thing also needs its line in `NOUNS`.
9. **Build, look, test.** Look at it at the size it has in play, about 120 pixels, in every word.

A new way for the rider to go needs its reach and its planted share in `cast/rider/strides.ts`, or the feet slide.

## Budget

|                                                        |                                                                                      |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| One body                                               | Under 220 KB, under 12,000 triangles in any skin, iron and face together under 9,300 |
| Before the first key of a first run (rider, end, wolf) | 700 KB at most, 630 now                                                              |
| A first run in all                                     | 2.6 MB at most, 2.4 now                                                              |
| Everybody                                              | 4.8 MB at most, 4.4 now                                                              |
| Loading during play                                    | 4 ms of any frame                                                                    |

`needs.test.ts` holds the download sizes. While one skin takes over from another, each is drawn only from its own end to the seam. Triangles longer than a twelfth of the body are drawn on both sides of it, so keep them few.

## What goes wrong

- **Ice, paper or iron made by the shader alone looks like a coat of paint.** The outline has to change, which is why each has a skin of its own.
- **Letting the computer choose plates makes crazy paving.** Plan the seams.
- **Decimating to paper turns thin parts to spikes** and eats the face. Give `keep` a weight round the head, and build fins by hand.
- **Even folds look like a mesh and not like paper.** Fewer, bigger, and the same on both sides.
- **A state that only changes the face cannot be seen in play.** Kind, hungry, asleep and loud each need a different height and a different line of the back.
- **A mood and an act add up**, and chins go into the ground. `limits` stops a joint, and `clear` lifts one, with all that hangs on it, by as much as it would go under.
- **Something already wet, hungry or loud by nature** shows that state weakly, because states show as a change from what it is. Look at the word on it, and not only on the wolf.
- **Tails over the back lift the road.** It clears the highest point within half a road's width of the middle, so keep tails low or behind the body.
- **Doors** have to be clear during `met` in every state. No way through is an honest answer: `path` gives null.
- **Lids that frown on a hungry face and glare on a kind one** mean that the eyes are swapped. Side `1` is the creature's own right: `right_of` in `kit_e.py` says which that is when it does not face -X.
- **Things the road has to cross** (`crosses`) keep their face at least half a road from the middle, or the road goes over their hat.
- **Pupils sink into the eye when they shrink** unless they come from `Eyes`, which stores how far they sit from the joint.
- **Moods in ice are read from the face.** Ice is clear round the eyes, and `stiffenInIce` in `natures/helpers.ts` holds in the limbs that would stick out.
- **Everything random has to be seeded.** `fresh` seeds Blender's noise.
- **The first use of a body stutters unless `warm` has run**, with the game's own lights and on the real screen. After a lost WebGL context, call `forgetCard` and then `warm` again.
