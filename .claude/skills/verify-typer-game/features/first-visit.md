# The first visit

Somebody who has never been here has nothing ready: no files, and no shaders for their graphics card. The game has to be there in seconds, take the first key, and then run without stopping to build something it could have built before.

## Sub-features

- `first-ready` can be typed at within 3 seconds, with shaders that this machine has never compiled.
- `first-steady` has no stall over 50 ms in the 20 seconds of typing after that.
- `first-clock` goes on when the browser hands it a frame from before it started to wait.

## How to get to it (user POV)

- Open `/game` for the first time, or after the browser or the graphics driver was updated.

## Driving it with drive.mjs

Preconditions: the baseline. The two times come from `measure.mjs`, which opens a new browser for each of five launches, gives every shader a number of its own so that no cache knows it, and calls a launch that takes over a minute hung:

```bash
.claude/skills/verify-typer-game/scripts/measure.mjs <ride.json> --only cold
```

Then run `node .claude/skills/verify-typer-game/scripts/drive.mjs first-visit` for the step below.

- **A frame from the past.** The time a browser gives the first frame can be earlier than the moment the game began to wait for it. Give it such a time, by five seconds, when a ride goes on after a pause, and then on every tenth frame. The ride goes on, forwards, at the same quality.

  ```js
  const page = await open("seed=7");
  await ride(({ view }) => view.ground > 20);
  await press("Escape");
  const before = await now();
  await page.evaluate(() => {
    const real = window.requestAnimationFrame;
    window.__past = 0;
    let frame = 0;
    window.requestAnimationFrame = (then) =>
      real((time) => {
        const isPast = frame++ % 10 === 0;
        if (isPast) window.__past++;
        then(isPast ? time - 5000 : time);
      });
  });
  await press("Escape");
  const times = [];
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(100);
    times.push((await now()).view.time);
  }
  note("frames from the past", await page.evaluate(() => window.__past));
  note("the ride's clock", times);
  expect(times.every((time, i) => time >= (times[i - 1] ?? before.view.time))).toBe(true);
  expect(times.at(-1)).toBeGreaterThan(before.view.time + 1);
  await ride(({ view }) => view.ground > before.view.ground + 20);
  const after = await now();
  expect(after.quality).toBe(before.quality);
  const { next } = await page.evaluate(() => window.__comeTrue.sample());
  expect(next.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))).toBe(true);
  await shot("goes-on");
  ```

## Gotchas

- Downloads come from this machine, so the 3 seconds are for making the world and not for fetching it over a slow line. `page-weight` in the table is the other half.
- A browser that has shown the game before, on the same machine, is quick even with an empty profile: the system keeps the shaders. That is why each launch changes them.
- A launch that hangs counts against the game, also on a busy machine.
