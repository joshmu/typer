# Being caught, and the end of a ride

The pursuer eats the sentence behind the rider. The first time it catches him it takes his hat. The second time the ride is over: its whole sentence is shown as a page, with why it ended, and the last gap under it begins the next ride.

## Sub-features

- `caught-hat` takes the hat the first time, and the ride goes on.
- `caught-end` ends the ride the second time, and says why.
- `caught-page` shows the ride as one page, and puts it in the book.
- `caught-next` begins the next ride with the last gap, typed like any other.

## How to get to it (user POV)

- Stop typing, or type more slowly than the pursuer comes.
- Say things that make it faster.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs caught`. It takes some minutes, because the clock is real.

- **Hat, end, page, next ride.** Ride past page one and stop typing until the hat is gone. Ride on a little, and stop again until the ride is over. The page says why, the ride is in the browser's database, and typing the last gap begins another ride.

  ```js
  const page = await open("seed=7");
  await ride(({ view }) => view.chapter > 0);
  await shot("hat-on");
  const until = async (done) => {
    for (let tries = 0; tries < 6; tries++) {
      const stopped = Date.now();
      while (Date.now() - stopped < 40_000) {
        const { view, phase } = await now();
        if (done(view, phase)) return;
        await page.waitForTimeout(250);
      }
      const { ground } = (await now()).view;
      await ride(({ view }) => view.over || view.ground > ground + 15);
    }
    throw new Error("the pursuer never caught up");
  };
  await until((view) => !view.hat);
  expect((await now()).view.over).toBe("");
  await shot("hat-taken");
  const { ground } = (await now()).view;
  await ride(({ view }) => view.over || view.ground > ground + 5);
  await until((view, phase) => view.over === "lost" && phase === "ended");
  await phase("ended");
  const why = await page.getByTestId("game-why").textContent();
  note("why", why);
  expect(why.length).toBeGreaterThan(5);
  await expect(page.getByRole("status").first()).toContainText("The end caught you.");
  await shot("last-page");
  await expect.poll(async () => (await rows("rideRecords")).length).toBe(1);
  const [record] = await rows("rideRecords");
  expect(record.ended.how).toBe("caught");
  const [progress] = await rows("rideProgress");
  expect(progress.saved.book).toHaveLength(1);
  const { run } = (await now()).view;
  await ride(({ view }) => view.run > run);
  await phase("waiting");
  await expect(page.getByTestId("game-ended")).toBeHidden();
  await shot("next-ride");
  await ride(({ phase }) => phase === "riding");
  ```

## Gotchas

- Nobody is caught on page one, nor while the road turns off to a new place. If nothing comes, ride on a little and stop again, as the step does.
- The ride is over a few seconds before its page is there. `view.over` turns first, `data-phase` later.
- After the last gap there is a breath with nothing to type. `wants` is empty then.
- The rows are written just after the page appears. Poll for them.
