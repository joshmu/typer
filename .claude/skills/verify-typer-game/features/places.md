# Places

Nine places: the field, the library, the harbour, the winter, the nursery, the circus, the valley, the mirror and the last page. Each has its own country and light, and most have one law that holds for everything in them.

## Sub-features

- `place-law` is what the page says when somebody arrives.
- `place-look` is different in each.
- `place-readable` keeps the letters readable, in the dark ones too.

## How to get to it (user POV)

- Ride on past the first fork. Which places a ride goes through depends on its ways.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs places`.

- **Look at each.** Keep a ride in each place in turn and ride eighty letters of it. The letters to type are in the picture, uncovered and large enough in all of them. Then look at the nine shots side by side.

  ```js
  const places = ["field", "library", "harbour", "winter", "nursery", "circus", "valley", "mirror", "last"];
  const smallest = {};
  for (const place of places) {
    const page = await open(`seed=7&place=${place}`);
    expect((await now()).view.place).toBe(place);
    await ride(({ view }) => view.ground > 80);
    await page.waitForTimeout(600);
    const { next } = await page.evaluate(() => window.__comeTrue.sample());
    smallest[place] = Math.round(Math.min(...next.map(({ px }) => px)));
    for (const letter of next.slice(0, 5)) expect(letter).toMatchObject({ onScreen: true, covered: false });
    await shot(place);
  }
  note("smallest letter in pixels", smallest);
  ```

- **A law that holds.** Ride until a place with a law. The page says its law, and the rules hold everybody there to it: what stands on the road has that number moved the way the place says.

  ```js
  const laws = { library: ["body", -1], harbour: ["water", 1], winter: ["heat", -1], nursery: ["noise", -1], circus: ["heart", -1] };
  const page = await open("seed=7", { runs: 6, quiet: true });
  const { view } = await ride(({ view }) => view.place in laws && view.ahead.length > 0);
  const [number, way] = laws[view.place];
  note("place, and who is there", { place: view.place, ahead: view.ahead.map((one) => [one.noun, one[number]]) });
  expect(view.ahead.some((one) => one[number] * way > 0)).toBe(true);
  await expect(page.getByTestId("game-notice")).toBeVisible();
  await shot("law");
  ```

## Gotchas

- `&place=` is only heard with `testMode`. It keeps the **picture** in a place; the rules go on through theirs. So `view.place` says the picture's, and a law can't be checked with it.
- To hold one place to all the limits: `COME_TRUE='place=nursery' ride.mjs --for 60`, then `measure.mjs` with the same.
