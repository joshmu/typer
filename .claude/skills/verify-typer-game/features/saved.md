# What is kept

What a player has done is still there after a reload: the pages of the book, what has been learnt and opened, who rode last, and the ride that was chosen next. It stays in this browser, without an account.

## Sub-features

- `saved-book` has the page of a finished ride after a reload, as text.
- `saved-again` rides a page of the book again from its first word.
- `saved-next` keeps the ride chosen on the last page until it is begun.

## How to get to it (user POV)

- Choose `the book` at the front door, while the ride waits, or on the last page.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs saved`. It loses a ride first, which takes some minutes.

- **Book after a reload.** Lose a ride, note its title, type the last gap and reload before the first letter. The book has one page with that title and its text, and the ride that was chosen is still the one that waits, once somebody has been named to ride it. Then ride the page again.

  ```js
  const page = await open("");
  await press("Enter");
  await phase("waiting");
  await ride(({ view }) => view.chapter > 0);
  for (let tries = 0; tries < 12 && !(await now()).view.over; tries++) {
    const stopped = Date.now();
    while (Date.now() - stopped < 40_000 && !(await now()).view.over) {
      await page.waitForTimeout(250);
    }
    const { ground } = (await now()).view;
    await ride(({ view }) => view.over || view.ground > ground + 15);
  }
  await phase("ended");
  const title = await page.locator("#last-page-title").textContent();
  const { run } = (await now()).view;
  await ride(({ view }) => view.run > run);
  await phase("waiting");
  const chosen = (await now()).text;
  await expect.poll(async () => Boolean((await rows("rideProgress"))[0].next)).toBe(true);
  await shot("before-reload");

  await page.reload();
  await phase("choosing");
  await page.waitForFunction(() => window.__comeTrue);
  await press("Enter");
  await phase("waiting");
  expect((await now()).text).toBe(chosen);
  expect((await now()).view.run).toBe(run + 1);
  await ride(({ view }) => view.ground > 0);
  await press("Escape");
  await page.getByRole("button", { name: "the book" }).click();
  const book = page.getByRole("dialog", { name: "the book" });
  await expect(book.getByRole("listitem")).toHaveCount(1);
  await expect(book.getByRole("heading", { level: 3 })).toHaveText(title);
  await expect(page.getByTestId("game-page-text")).not.toBeEmpty();
  await shot("book-after-reload");
  await page.getByTestId("game-ride-again").click();
  await expect(book).toBeHidden();
  await phase("waiting");
  await ride(({ view }) => view.ground > 3);
  await shot("riding-it-again");
  ```

## Gotchas

- With `?seed=` in the address the chosen ride is not taken up again. The step leaves it out for that reason, so its road is another one each time.
- `rideProgress` has no row until somebody has been chosen.
- The rows are written after the page has moved on. Poll for them.
