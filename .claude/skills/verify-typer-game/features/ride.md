# Riding and choosing a word

The road is one long sentence. Typing its letters takes the rider along it, and every few seconds it leaves a gap with two or three words. The first letter decides, and what is typed comes true, first for the thing it is about.

## Sub-features

- `ride-type` moves on one letter for each right key.
- `ride-wrong` marks a wrong key, does not move, and lets the next right one go straight on.
- `ride-choose` lays the word whose first letter is typed, and changes the thing it is about.
- `ride-other` gives a different sentence and a different thing for another word.
- `ride-place` leaves page one for the first new place.

## How to get to it (user POV)

- Type at the front door.
- Type the last gap of a finished ride.
- Choose `Ride it again` in the book, or `start again` while the ride waits.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs ride`.

- **Right and wrong keys.** Type a few letters, then one that is not wanted, then the right one. The wrong key moves nothing and ends the run of right ones. The next right key goes on.

  ```js
  await open("seed=7");
  await ride(({ view, options, text }) => view.ground > 5 && !options.length && text[0] !== " ");
  const before = await now();
  const wrong = ["q", "z", "x"].find((key) => !before.wants.includes(key));
  await press(wrong);
  const slipped = await now();
  expect(slipped.view.ground).toBe(before.view.ground);
  expect(slipped.view.streak).toBe(0);
  await shot("wrong-key");
  await press(before.wants[0]);
  expect((await now()).view.ground).toBe(before.view.ground + 1);
  ```

- **Choose a word.** Ride to the first gap and type the whole of its first word. The sentence has the word in it, and the thing has changed.

  ```js
  await open("seed=7");
  const gap = await ride(({ options }) => options.length > 1);
  note("options", gap.options);
  await shot("gap");
  const [word] = gap.options;
  const wasLike = gap.view.ahead[0];
  for (const letter of word) await press(letter);
  await ride(({ view }) => view.ground > gap.view.ground + word.length + 3);
  const after = await now();
  expect(after.sentence.join(" ")).toContain(` is ${word}`);
  const isLike = [...after.view.behind, ...after.view.ahead].find(({ noun }) => noun === wasLike.noun);
  note("the thing before and after", { wasLike, isLike });
  expect(JSON.stringify(isLike)).not.toBe(JSON.stringify(wasLike));
  await shot("came-true");
  ```

- **The other word.** The same gap on the same road, with its last word. The option that was not taken is not in the sentence.

  ```js
  await open("seed=7");
  const gap = await ride(({ options }) => options.length > 1);
  const word = gap.options.at(-1);
  for (const letter of word) await press(letter);
  await ride(({ view }) => view.ground > gap.view.ground + word.length + 3);
  const told = (await now()).sentence.join(" ");
  note("told", told);
  expect(told).toContain(` is ${word}`);
  expect(told).not.toContain(` is ${gap.options[0]}`);
  await shot("came-true");
  ```

- **A new place.** Ride until page one is over. The chapter and the place are new, the hat is still on, and the road has said what it is.

  ```js
  await open("seed=7");
  const first = await now();
  const later = await ride(({ view }) => view.chapter > 0 && view.place !== first.view.place);
  note("from and to", [first.view.place, later.view.place]);
  expect(later.view.hat).toBe(true);
  expect(later.sentence.join(" ").length).toBeGreaterThan(100);
  await shot("new-place");
  ```

## Gotchas

- `wants` has one letter for each option at a gap. Pressing the first of them is a choice.
- A letter passed over wrong is not ridden, so `view.ground` can be less than the number of right keys.
- After a word there may be more to say (`not wet`, `wet wet`). `options` is then not empty, and typing the road's next letter rides on.
- The hands of `ride()` make mistakes now and then on purpose. They are the same for the same seed, but the clock is real, so two runs can meet different things after page one.
