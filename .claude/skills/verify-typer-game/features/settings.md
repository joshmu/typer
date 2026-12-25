# Settings

Four short pages, sound, picture, words and play, set in the road's own stones beside the picture. What is changed is seen and heard at once, while the ride stands still.

## Sub-features

- `settings-open` opens from the front door, from a ride that waits, and from the site's own settings.
- `settings-keys` can be set without a mouse: with the arrows, or by typing what a line is called.
- `settings-back` goes back one step with Esc, and never loses a ride.
- `settings-now` changes the picture and the sound behind it at once.
- `settings-kept` is as it was left after a reload, and `as it was` puts one page back.

## How to get to it (user POV)

- Choose `settings` on the shelf at the front door.
- Press Esc in a ride and choose `settings`.
- Choose `Open the game's settings` in the site's settings.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs settings`.

- **From a ride, and back to it.** Press Esc in a ride, open the settings, type `picture` and then `quality`, and choose with the arrows. The picture is drawn at the level that was chosen. Esc goes back to the ride that waits, Esc again rides on, and not a letter is lost.

  ```js
  const page = await open("seed=7");
  await ride(({ view }) => view.ground > 20);
  const before = await now();
  await press("Escape");
  await page.getByTestId("game-settings").click();
  const menu = page.getByRole("dialog", { name: "settings" });
  await expect(menu).toBeVisible();
  await page.keyboard.type("picture", { delay: 40 });
  await page.keyboard.type("quality", { delay: 40 });
  await expect(menu.getByRole("radio", { name: "auto" })).toBeFocused();
  await press("ArrowRight");
  await expect(menu.getByRole("radio", { name: "low" })).toBeChecked();
  expect((await now()).quality).toBe("low");
  await page.waitForTimeout(3000);
  await shot("low");
  await press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByTestId("game-paused")).toBeVisible();
  await press("Escape");
  await expect(page.getByTestId("game-paused")).toBeHidden();
  const after = await now();
  expect(after.view.ground).toBe(before.view.ground);
  await ride(({ view }) => view.ground > before.view.ground + 5);
  ```

- **Kept, and as it was.** Turn on `speed` on the page about play. It stands in the corner of a ride, also after a reload, and `as it was` takes it away again.

  ```js
  const page = await open("");
  await page.getByTestId("game-settings").click();
  const menu = page.getByRole("dialog", { name: "settings" });
  await expect(menu).toBeVisible();
  await page.keyboard.type("play", { delay: 40 });
  await page.keyboard.type("speed", { delay: 40 });
  await press("Enter");
  await expect(menu.getByRole("switch", { name: "speed" })).toBeChecked();
  await shot("on");
  await press("Escape");
  await page.reload();
  await phase("choosing");
  await page.waitForFunction(() => window.__comeTrue);
  await press("Enter");
  await phase("waiting");
  await ride(({ view }) => view.ground > 40);
  await expect(page.getByTestId("game-pace")).toContainText("words a minute");
  note("the corner says", await page.getByTestId("game-pace").textContent());
  await shot("corner");
  await press("Escape");
  await page.getByTestId("game-settings").click();
  await page.keyboard.type("play", { delay: 40 });
  await page.keyboard.type("as it was", { delay: 40 });
  await press("Enter");
  await expect(menu.getByRole("switch", { name: "speed" })).not.toBeChecked();
  ```

## Gotchas

- A line is only there when the part of the game that it is for knows it. `WAITING` in `src/components/game/options/lines.ts` has those that are not, and its test says when that is no longer true.
- Letters go to the menu while it is open, and a letter that begins nothing there does nothing.
