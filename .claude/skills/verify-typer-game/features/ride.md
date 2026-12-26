# Riding and choosing a word

The road is one long sentence. Typing its letters takes the rider along it, and every few seconds it leaves a gap with two or three words. The first letter decides, and what is typed comes true, first for the thing it is about.

## Sub-features

- `ride-type` moves on one letter for each right key.
- `ride-wrong` marks a wrong key, does not move, and lets the next right one go straight on.
- `ride-choose` lays the word whose first letter is typed, and changes the thing it is about.
- `ride-shows` shows in the picture what the word did, and another word shows something else.
- `ride-counts` counts the letters, the time and the speed that were really typed.
- `ride-moves` takes the rider along the road with the typing, and lights the letter that is wanted.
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

- **Count and clock.** Type 420 right keys, one every 120 ms, and count and time them here. The game has counted the same letters, its clock keeps up with this one and is not ahead of it, and its idea of the pace has come close to the real one, which is 100 words of five letters in a minute.

  ```js
  await open("seed=7");
  const keys = 420;
  const from = performance.now();
  for (let i = 0; i < keys; i++) {
    await press((await now()).wants[0]);
    const due = from + (i + 1) * 120;
    await new Promise((done) => setTimeout(done, Math.max(0, due - performance.now())));
  }
  const seconds = (performance.now() - from) / 1000;
  const { view } = await now();
  const wpm = ((keys / seconds) * 60) / 5;
  note("counted here", { keys, seconds, wpm });
  note("the game says", { keys: view.ground, seconds: view.time, wpm: view.wpm });
  expect(view.ground).toBe(keys);
  expect(view.time).toBeLessThan(seconds * 1.05);
  expect(view.time).toBeGreaterThan(seconds * 0.7);
  expect(Math.abs(view.wpm - wpm) / wpm).toBeLessThan(0.2);
  ```

- **The picture follows.** Ride 40 letters and compare two pictures of the world. The rider has gone about a letter's width for each key, the first letter in the picture is the one that is wanted, and without a key he stands still. `measure.mjs --only moves` holds a whole ride to the same, from the pixels.

  ```js
  const page = await open("seed=7");
  await ride(({ view }) => view.ground >= 10);
  const rider = () => page.evaluate(() => window.__comeTrue.bodies().find(({ who }) => who === "rider").at);
  const settled = async () => {
    await page.waitForTimeout(1500);
    return rider();
  };
  const start = await settled();
  await shot("before");
  let keys = 0;
  for (; keys < 40; keys++) {
    await press((await now()).wants[0]);
    await page.waitForTimeout(90);
  }
  const end = await settled();
  await shot("after");
  const went = Math.hypot(end[0] - start[0], end[2] - start[2]);
  note("units for each key", went / keys);
  expect(went / keys).toBeGreaterThan(0.35);
  expect(went / keys).toBeLessThan(0.9);
  const { next } = await page.evaluate(() => window.__comeTrue.sample());
  expect(next[0].letter).toBe((await now()).text.trim()[0]);
  const later = await settled();
  expect(Math.hypot(later[0] - end[0], later[2] - end[2])).toBeLessThan(0.05);
  ```

- **Choose a word.** Ride to the first gap and type the whole of its first word. The sentence has the word in it, and the thing has moved the way that this word means: each of the twelve moves one number up or down.

  ```js
  await open("seed=7");
  const means = {
    enormous: ["size", 1], tiny: ["size", -1], burning: ["heat", 1], frozen: ["heat", -1],
    wet: ["water", 1], dry: ["water", -1], loud: ["noise", 1], asleep: ["noise", -1],
    kind: ["heart", 1], hungry: ["heart", -1], iron: ["body", 1], paper: ["body", -1],
  };
  const gap = await ride(({ options }) => options.length > 1);
  note("options", gap.options);
  await shot("gap");
  const [word] = gap.options;
  const [number, way] = means[word];
  const wasLike = gap.view.ahead[0];
  for (const letter of word) await press(letter);
  const { view, sentence } = await now();
  expect(sentence.join(" ")).toContain(` is ${word}`);
  const isLike = [...view.behind, ...view.ahead].find(({ noun }) => noun === wasLike.noun);
  note("the thing before and after", { word, number, before: wasLike[number], after: isLike[number] });
  expect((isLike[number] - wasLike[number]) * way).toBeGreaterThanOrEqual(1);
  await shot("came-true");
  ```

- **It shows.** Ride to the same gap twice, and say `tiny` once and `enormous` once. A moment later the enormous wolf takes up at least twice as much of the picture from side to side as the tiny one, counted in pixels, and the sentences are different.

  ```js
  const sizes = {};
  const told = {};
  for (const word of ["tiny", "enormous"]) {
    const page = await open("seed=7");
    const gap = await ride(({ options }) => options.length > 1);
    expect(gap.options).toContain(word);
    for (const letter of word) await press(letter);
    await page.waitForTimeout(700);
    sizes[word] = (await seen("ahead"))?.px;
    told[word] = (await now()).sentence.join(" ");
    await shot(word);
  }
  note("pixels across", sizes);
  expect(sizes.enormous).toBeGreaterThan(2 * sizes.tiny);
  expect(told.tiny).toContain(" is tiny");
  expect(told.enormous).toContain(" is enormous");
  expect(told.enormous).not.toContain(" is tiny");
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

- `measure.mjs` fails today on these, and it is the game's fault. Take a line out when it holds:
  - The letter to type is orange on the cream blocks of a chosen word, about 2 to 1.
  - Two options at a gap run into each other just after the choice, so letters are covered for a moment.
  - For a second or two at some gaps the camera looks ahead, and the next letters are left of the picture.
  - The thing ahead blends in where it has the colour of its place, such as ice on snow.
  - Planted feet slide, hands and feet go through the road, and the pursuer jumps when it dashes.
- The game follows the pace of the hands slowly, a stretch of road at a time, so `view.wpm` is far too low in the first half minute. It adds a tenth on purpose. No player is shown it.
- Every key moves the ride on by 4 ms more than the clock on a fast machine, where a key draws a frame of its own. At 100 words a minute the ride's clock is 3 in 100 ahead.
- `wants` has one letter for each option at a gap. Pressing the first of them is a choice.
- A letter passed over wrong is not ridden, so `view.ground` can be less than the number of right keys.
- After a word there may be more to say (`not wet`, `wet wet`). `options` is then not empty, and typing the road's next letter rides on.
- The hands of `ride()` make mistakes now and then on purpose. They are the same for the same seed, but the clock is real, so two runs can meet different things after page one.
