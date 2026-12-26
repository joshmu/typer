# Who rides

Ten riders, each with a rule and a way of moving of their own. Four are there from the start; the shelf and the question say how the others are won.

## Sub-features

- `who-names` shows every name that can be typed, whole and easy to read.
- `who-each` lets each of the four be chosen by typing the name, and it is they who ride.
- `who-differs` looks and moves differently for each.
- `who-locked` doesn't answer to somebody who has not been won.
- `who-kept` offers whoever went last to Enter, after a reload too.
- `who-again` lets somebody else ride while the ride waits.

## How to get to it (user POV)

- Type a name at the front door.
- Press Esc in a ride and choose `be somebody else`.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs characters`.

- **Every name can be read.** Look at the question on a first visit, and again as somebody who has won all ten. Nothing stands in front of a letter, each is in the picture, tall enough and light enough against its block. The names on the old road behind are smaller. Look at the shots. The same without contrast is in `e2e/game-handle.spec.ts`.

  ```js
  const look = async (page, name) => {
    await page.locator('[data-testid="game-shell"][data-picture="here"]').waitFor();
    await page.waitForTimeout(2500);
    await seen("rider");
    const letters = await page.evaluate(() =>
      __comeTrue.sample().options.map((one) => ({ ...one, contrast: __look.contrast(one) })),
    );
    const least = (key) => Math.min(...letters.map((one) => one[key]));
    note(name, { letters: letters.length, px: least("px"), contrast: least("contrast") });
    await shot(name);
    expect(letters.filter(({ covered, onScreen }) => covered || !onScreen)).toEqual([]);
    expect(least("px")).toBeGreaterThan(18);
    expect(least("contrast")).toBeGreaterThan(4.5);
    return letters.length;
  };
  expect(await look(await open(""), "first-visit")).toBe(18);
  const page = await open("", { runs: 3 });
  await page.waitForFunction(() => __comeTrue.game.choose);
  await page.evaluate(
    () =>
      new Promise((done) => {
        const { all } = __comeTrue.game.choose.names;
        const open = indexedDB.open("TyperDB");
        open.onsuccess = () => {
          const change = open.result.transaction("rideProgress", "readwrite");
          const table = change.objectStore("rideProgress");
          const row = table.get("come-true");
          row.onsuccess = () => {
            row.result.saved.unlocks = all.map(({ rule }) => `hero:${rule}`);
            table.put(row.result);
          };
          change.oncomplete = () => done(open.result.close());
        };
      }),
  );
  await page.reload();
  await phase("choosing");
  await page.waitForFunction(() => window.__comeTrue);
  expect(await look(page, "all-ten")).toBe(53);
  ```

- **Each of the four.** Type each name, ride forty letters, and look at the rider. The rules know them, and the four pictures are not the same. Look at the shots.

  ```js
  const four = { vellum: "wizard", toll: "machine", juno: "juno", holt: "fox" };
  const across = {};
  for (const [name, id] of Object.entries(four)) {
    const page = await open("");
    await page.keyboard.type(name, { delay: 60 });
    await phase("waiting");
    expect((await now()).view.hero.id).toBe(id);
    await ride(({ view }) => view.ground > 40);
    across[name] = (await seen("rider"))?.px;
    await shot(name);
  }
  note("pixels across", across);
  expect(new Set(Object.values(across)).size).toBeGreaterThan(1);
  ```

- **Not won yet.** Type the first letter of somebody who is not there yet. Nothing happens, and the page still asks.

  ```js
  const page = await open("");
  const ask = page.getByTestId("game-ask");
  await press("b");
  await page.waitForTimeout(500);
  await expect(ask).toContainText("Type a name.");
  expect((await now()).phase).toBe("choosing");
  await expect(page.getByTestId("game-heard")).not.toContainText("Benthe");
  await shot("nobody-of-that-name");
  ```

- **Remembered, and changed.** Ride as Juno, reload, and press Enter: it is Juno again. Press Esc in the ride and choose `be somebody else`: it asks.

  ```js
  const page = await open("");
  await page.keyboard.type("juno", { delay: 60 });
  await phase("waiting");
  await ride(({ view }) => view.ground > 5);
  await page.reload();
  await phase("choosing");
  await expect(page.getByTestId("game-heard")).toContainText("Enter takes Juno");
  await page.waitForFunction(() => window.__comeTrue);
  await press("Enter");
  await phase("waiting");
  expect((await now()).view.hero.id).toBe("juno");
  await ride(({ view }) => view.ground > 5);
  await press("Escape");
  await page.getByTestId("game-who").click();
  await phase("choosing");
  await page.keyboard.type("vellum", { delay: 60 });
  await phase("waiting");
  expect((await now()).view.hero.id).toBe("wizard");
  await shot("somebody-else");
  ```

## Gotchas

- The rules call riders by kind: Vellum is `wizard`, Toll `machine`, Mrs Holt `fox`.
- Any letter can change the mind, so more of a name that isn't there may begin another: the `h` in Benthe is Mrs Holt's.
- `mrs` isn't typed: the name is `holt`.
- `COME_TRUE='rider=toll'` puts one rider in every ride with a seed, for `ride.mjs` and `measure.mjs`.
