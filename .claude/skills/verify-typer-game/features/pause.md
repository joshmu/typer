# The ride waits

Esc makes the ride wait and offers the way out. The next letter, Esc or a button goes on. A hidden tab makes it wait too, so nobody is caught while they are looking at something else.

## Sub-features

- `pause-esc` stops the clock and the pursuer, and shows what can be done.
- `pause-letter` goes on with the next letter, which counts.
- `pause-keyboard` can be left and used with Tab, Enter and Esc alone.
- `pause-hidden` waits when the tab is hidden.
- `pause-leave` goes back to the site, and the game opens again at once.
- `pause-again` begins another ride. The map and the finds that are shown meanwhile are in [map](./map.md) and [finds](./finds.md).

## How to get to it (user POV)

- Press Esc while riding.
- Go to another tab.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs pause`.

- **Esc and on.** Ride, press Esc, wait three seconds. The ride's clock has not moved. The next letter closes the panel and is ridden.

  ```js
  const page = await open("seed=7");
  await ride(({ view, text }) => view.ground > 20 && text && text[0] !== " ");
  await press("Escape");
  const waits = page.getByRole("dialog", { name: "the ride waits" });
  await expect(waits).toBeVisible();
  const before = await now();
  await page.waitForTimeout(3000);
  const after = await now();
  expect(after.view.time).toBe(before.view.time);
  expect(after.view.lead).toBe(before.view.lead);
  await shot("waits");
  await press(before.wants[0]);
  await expect(waits).toBeHidden();
  expect((await now()).view.ground).toBe(before.view.ground + 1);
  await press("Escape");
  await expect(waits).toBeVisible();
  await press("Escape");
  await expect(waits).toBeHidden();
  await shot("goes-on");
  ```

- **Keyboard only.** Press Esc and then Tab. The button that goes on has the focus first, every control is reached, and Enter works.

  ```js
  const page = await open("seed=7");
  await ride(({ view }) => view.ground > 10);
  await press("Escape");
  const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim());
  const reached = [await focused()];
  for (let i = 0; i < 6; i++) {
    await press("Tab");
    reached.push(await focused());
  }
  note("reached with Tab", reached);
  expect(reached).toEqual(["Ride on", "Leave", "start again", "be somebody else", "the book", "sound off", "settings"]);
  await shot("focus");
  await press("Shift+Tab");
  await press("Shift+Tab");
  await press("Enter");
  await expect(page.getByRole("dialog", { name: "the book" })).toBeVisible();
  await press("Escape");
  await expect(page.getByRole("dialog", { name: "the book" })).toBeHidden();
  await expect(page.getByRole("dialog", { name: "the ride waits" })).toBeVisible();
  ```

- **Hidden tab.** Tell the page that it is hidden, as the browser does. The ride waits by itself.

  ```js
  const page = await open("seed=7");
  await ride(({ view }) => view.ground > 10);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByTestId("game-paused")).toBeVisible();
  await shot("hidden");
  ```

- **Leave and come back.** Press Esc and choose `Leave`, then `come true` in the header. The typing view is there in between, and the game is ready again with one picture and not two.

  ```js
  const page = await open("seed=7");
  await ride(({ view }) => view.ground > 10);
  await press("Escape");
  await page.getByTestId("game-leave").click();
  await expect(page.getByTestId("typing-test")).toBeVisible();
  await shot("left");
  const from = Date.now();
  await page.getByRole("link", { name: "come true" }).click();
  await phase("choosing");
  await expect(page.getByTestId("game-shell")).toHaveAttribute("data-picture", "here");
  note("milliseconds to come back", Date.now() - from);
  await expect(page.locator('[data-testid="game-world"] canvas')).toHaveCount(1);
  await shot("back");
  ```

- **Start again.** Press Esc and choose `start again`. The ride begins from its first letter.

  ```js
  const page = await open("seed=7");
  await ride(({ view }) => view.ground > 10);
  await press("Escape");
  await page.getByRole("button", { name: "start again" }).click();
  await phase("waiting");
  await expect(page.getByTestId("game-paused")).toBeHidden();
  expect((await now()).view.ground).toBe(0);
  await ride(({ view }) => view.ground > 3);
  await shot("another-ride");
  ```

## Gotchas

- A browser that is driven by a script never really hides its tab, so the step sends the event itself. What a real browser does with a hidden tab's clock is not proved by it.
- At the front door there is nothing to pause, and Esc does nothing.
