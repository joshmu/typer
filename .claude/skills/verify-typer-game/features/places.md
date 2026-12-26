# Places

Nine places: the field, the library, the harbour, the winter, the nursery, the circus, the valley, the mirror and the last page. Each has its own country and light, and most have one law that holds for everything in them.

## Sub-features

- `place-law` holds for everybody there.
- `place-name` is said when there is room for it.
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

- **A law that holds.** Ride until somebody stands on the road of a place with a law and has that number moved the way the place says.

  ```js
  const laws = { library: ["body", -1], harbour: ["water", 1], winter: ["heat", -1], nursery: ["noise", -1], circus: ["heart", -1] };
  const page = await open("seed=7", { runs: 6, quiet: true });
  const isHeld = ({ place, ahead }) => {
    const [number, way] = laws[place] ?? [];
    return ahead.some((one) => one[number] * way > 0);
  };
  const { view } = await ride(({ view }) => view.over || isHeld(view));
  const [number] = laws[view.place] ?? [];
  note("place, and who is there", { place: view.place, ahead: view.ahead.map((one) => [one.noun, one[number]]) });
  expect(isHeld(view)).toBe(true);
  await shot("law");
  ```

- **Its name.** Ride on from where a new place begins. Its name stands over the world for a moment, once nobody large is in the way and nothing has to be chosen.

  ```js
  const page = await open("seed=7", { runs: 6, quiet: true });
  const { view: old } = await now();
  const { view } = await ride(({ view }) => view.place !== old.place);
  const said = page.getByTestId("game-notice").filter({ hasText: view.place });
  let ground = view.ground;
  while (!(await said.count()) && ground < view.ground + 300) {
    ground += 3;
    await ride((later) => later.view.ground >= ground);
  }
  note("letters until it was said", ground - view.ground);
  await expect(said).toBeVisible({ timeout: 1000 });
  await shot("named");
  ```

## Gotchas

- A law is not true before a scene has shown it, so the first people of a place may not be held to it.
- The name waits fourteen seconds for a quiet moment. Where none comes it isn't said at all, and that is meant.
- `&place=` is only heard with `testMode`. It keeps the **picture** in a place; the rules go on through theirs. So `view.place` says the picture's, and a law can't be checked with it.
- To hold one place to all the limits: `COME_TRUE='place=nursery' ride.mjs --for 60`, then `measure.mjs` with the same.
