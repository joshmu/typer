# Finds

Things that lie at the end of a lane or are offered at a stop. A find changes what a word, a mistake or a leap is worth until the ride is over. Commas are what they cost.

## Sub-features

- `find-start` gives each rider the find they set off with.
- `find-take` takes what is typed, and says its name and what it does.
- `find-kept` has it on the page while the ride waits, for the rest of the ride.
- `find-opens` keeps what a ride has opened for the rides after it.

## How to get to it (user POV)

- Ride more than twice: the first rides have only the road in them.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs finds`. It rides about three minutes.

- **Finding something.** Ride as somebody who has been here six times, change lane wherever that is possible, and go on until there is one find more than at the start. The page says its name, and it is in the list that Esc shows.

  ```js
  const page = await open("seed=5", { runs: 6, quiet: true });
  await ride(({ view }) => view.ground > 3);
  const start = (await now()).finds;
  note("set off with", start);
  let found = await now();
  for (let typed = 0; typed < 1400 && found.finds.length === start.length; typed++) {
    // the second letter that would do: at lanes, the one that changes over
    if (found.wants.length) await press(found.wants[Math.min(1, found.wants.length - 1)]);
    await page.waitForTimeout(80);
    found = await now();
  }
  const name = found.finds.at(-1);
  note("found", { name, after: found.view.ground });
  expect(found.finds.length).toBeGreaterThan(start.length);
  await expect(page.getByTestId("game-notice").filter({ hasText: name })).toBeVisible();
  await shot("found");
  await press("Escape");
  const list = page.getByTestId("game-finds");
  for (const each of found.finds) await expect(list).toContainText(each);
  await shot("carried");
  ```

## Gotchas

- Most finds lie on the lanes, so hands that only type on, as `ride()` does, hardly meet any.
- With another draft of the rules the same seed can lead past everything. Then try other seeds, and write the one that finds something into the step.
- What a find is worth can't be seen in one picture. The recorded rides in `scripts/game/port/rides.json` keep what was carried at the end of each.
