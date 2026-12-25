# What is kept

Everything a player does stays in this browser: the pages of the book, what has been learnt and opened, and the last rides key by key. It is there after a reload, without an account and without anything being sent.

## Sub-features

- `saved-book` has the page of a finished ride after a reload, as text.
- `saved-again` rides a page of the book again from its first word.
- `saved-next` keeps the ride chosen on the last page until it is begun.
- `saved-left` keeps what was typed of a ride that was given up.
- `saved-blocked` still works where the browser won't save, and says so.

## How to get to it (user POV)

- Choose `the book` at the front door, while the ride waits, or on the last page.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs saved`. The first step loses a ride first, which takes some minutes.

- **Book after a reload.** Lose a ride, note its title, type the last gap and reload before the first letter. The book has one page with that title and its text, and the ride that was chosen is still the one that waits. Then ride the page again.

  ```js
  const page = await open("");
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
  await phase("waiting");
  await page.waitForFunction(() => window.__comeTrue);
  expect((await now()).text).toBe(chosen);
  expect((await now()).view.run).toBe(run + 1);
  await page.getByTestId("game-book").click();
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

- **A ride given up.** Ride a little, press Esc and leave. The ride is kept key by key, as one that was left, and there is no page for it.

  ```js
  const page = await open("seed=7");
  await ride(({ view }) => view.ground > 20);
  await press("Escape");
  await page.getByTestId("game-leave").click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(async () => (await rows("rideRecords")).length).toBe(1);
  const [record] = await rows("rideRecords");
  note("ended", record.ended);
  expect(record.ended.how).toBe("left");
  expect(record.log.keys.length).toBeGreaterThan(20);
  expect(await rows("rideProgress")).toHaveLength(0);
  await shot("left");
  ```

- **Storage that is blocked.** Refuse the browser's database, and open and ride. The page says that it can't save, and the ride goes on as usual.

  ```js
  allowErrors();
  const page = await open("seed=7");
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("blocked", "SecurityError");
    };
  });
  await page.reload();
  await phase("waiting");
  await page.waitForFunction(() => window.__comeTrue);
  await expect(page.getByRole("note")).toContainText("isn't letting us save");
  await shot("says-so");
  await ride(({ view }) => view.ground > 20);
  await shot("still-rides");
  ```

## Gotchas

- With `?seed=` in the address the chosen ride is not taken up again. The first step leaves it out for that reason, so its road is another one each time.
- `rideProgress` has no row until a ride has ended. `rideRecords` has one as soon as a ride of five keys is left.
- The rows are written after the page has moved on. Poll for them.
