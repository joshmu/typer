# No keyboard

On a phone or a tablet the page says that the game needs a keyboard, and the game rides by itself so that there is something to see. The first key from a keyboard that is there after all asks who rides.

## Sub-features

- `touch-says` says so, kindly, and doesn't offer controls that need keys.
- `touch-rides` rides by itself, choosing words.
- `touch-keeps-nothing` keeps nothing of that ride.
- `touch-key` asks who rides at the first key.

## How to get to it (user POV)

- Open `/game` on a phone or a tablet.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs no-keyboard`.

- **Rides by itself.** Open it as a phone. It says that it needs a keyboard, and moves on without a key. Nothing goes wider than the screen, and nothing is saved.

  ```js
  const page = await open("seed=7", { touch: true, door: false });
  await expect(page.getByText("this one needs a keyboard")).toBeVisible();
  await page.waitForFunction(() => window.__comeTrue);
  await shot("says-so");
  await expect.poll(async () => (await now()).view.ground).toBeGreaterThan(30);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
  await shot("rides-by-itself");
  await page.goto(new URL("/", page.url()).href);
  expect(await rows("rideRecords")).toHaveLength(0);
  ```

- **A keyboard after all.** Press a letter. The words about the keyboard go, and the page asks who rides, as it asks everybody. The ride then waits for its first letter.

  ```js
  const page = await open("seed=7", { touch: true, door: false });
  await page.waitForFunction(() => window.__comeTrue);
  await expect.poll(async () => (await now()).view.ground).toBeGreaterThan(10);
  await press("o");
  await phase("choosing");
  await press("Enter");
  await phase("waiting");
  await expect(page.getByText("this one needs a keyboard")).toBeHidden();
  await page.waitForTimeout(3000);
  expect((await now()).view.ground).toBe(0);
  await ride(({ view }) => view.ground > 15);
  await shot("a-real-ride");
  ```

## Gotchas

- The page doesn't stop at `waiting` here, because the ride begins by itself. Wait for the test handle and not for the phase.
- This is a desktop browser that says it is a phone. A real one draws more slowly, and that is not proved.
