# Being caught, and the end of a ride

The pursuer eats the sentence behind the rider. The first time it catches him it takes his hat. The second time the ride is over: its whole sentence is shown as a page, with why it ended, and the last gap under it begins the next ride.

## Sub-features

- `caught-gains` brings the pursuer nearer while nobody types, and the rider stands still.
- `caught-hat` takes the hat the first time, and the ride goes on.
- `caught-end` ends the ride the second time, and says why.
- `caught-page` shows the ride as one page, and puts it in the book.
- `caught-next` begins the next ride with the last gap, typed like any other.

## How to get to it (user POV)

- Stop typing, or type more slowly than the pursuer comes.
- Say things that make it faster.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs caught`. It takes some minutes, because the clock is real.

- **It gains.** Ride past page one and stop until the pursuer has made up ten letters, by the rules. Measure in the world, twice a second, how far it is behind the rider. It has come nearer there too, by at least four units, and the rider stands still. Where it waits, because the road is turning off to a new place, ride on a little and stop again.

  ```js
  const page = await open("seed=7");
  const look = () =>
    page.evaluate(() => {
      const at = (name) => window.__comeTrue.bodies().find(({ who }) => who === name)?.at;
      return { rider: at("rider"), pursuer: at("pursuer"), lead: window.__comeTrue.inspect().view.lead };
    });
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  await ride(({ view }) => view.chapter > 0);
  let looks = [];
  const gained = () => looks.length > 1 && looks[0].lead - looks.at(-1).lead >= 10;
  for (let tries = 0; tries < 10 && !gained(); tries++) {
    const { ground } = (await now()).view;
    await ride(({ view }) => view.ground > ground + 15);
    await page.waitForTimeout(1000);
    await shot("stopped");
    looks = [await look()];
    for (let i = 0; i < 20 && !gained(); i++) {
      await page.waitForTimeout(500);
      looks.push(await look());
    }
  }
  expect(gained()).toBe(true);
  await shot("nearer");
  const behind = looks.map(({ rider, pursuer }) => flat(rider, pursuer));
  note("letters behind, by the rules", looks.map(({ lead }) => lead));
  note("units behind, in the world", behind);
  expect(flat(looks[0].rider, looks.at(-1).rider)).toBeLessThan(1);
  expect(behind.at(-1)).toBeLessThan(behind[0] - 4);
  ```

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

- **It gains** fails today, and it is the game's fault: while nobody types, the rules bring the pursuer nearer letter by letter, and in the picture it stands still until the moment it takes the hat. The stage only asks the ride where the pursuer is when something has happened (`take` in `stage.ts` returns early when there are no events).
- Nobody is caught on page one, nor while the road turns off to a new place. If nothing comes, ride on a little and stop again, as the step does.
- The ride is over a few seconds before its page is there. `view.over` turns first, `data-phase` later.
- After the last gap there is a breath with nothing to type. `wants` is empty then.
- The rows are written just after the page appears. Poll for them.
