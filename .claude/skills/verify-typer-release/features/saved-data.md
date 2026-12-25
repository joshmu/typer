# Saved data survives a release

What a person has typed is kept only in their browser. On the live site, a result and a place in a book must still be there after a reload.

## Sub-features

- `saved-result` keeps a result across a reload.
- `saved-place` keeps the place in a book across a reload.

## How to get to it (user POV)

- Finish a test, close the tab, and come back later.

## Driving it with drive.mjs

Preconditions:

- `live.mjs` says `"live": true`, or the proof is of some other commit.
- Nothing else: each step writes in a browser profile of its own, which is thrown away.

Run with `.claude/skills/verify-typer-site/scripts/drive.mjs .claude/skills/verify-typer-release/features/saved-data.md --url https://typer.joshmu.dev`. Without `--url` it runs on this checkout, which is the time to find a fault: before the merge.

- **Result.** Finish a test and reload. The row is still there, and the next result lists it.

  ```js
  const finish = async () => {
    await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(10);
    await expect(page.getByTestId("typing-test")).toBeFocused();
    await type(await text());
    await expect(page.getByLabel("Recent results")).toBeVisible();
  };
  await page.goto("/");
  await page.getByRole("button", { name: "words", exact: true }).click();
  await page.getByRole("button", { name: "10", exact: true }).click();
  await finish();
  await shot("before-reload");
  const before = await rows("results");
  expect(before).toHaveLength(1);
  await page.reload();
  expect(await rows("results")).toEqual(before);
  await finish();
  await expect(page.getByLabel("Recent results").getByRole("listitem")).toHaveCount(2);
  note("rows", await rows("results"));
  ```

- **Place in a book.** Start the first book of the library, type three words, stop, and reload. The book opens at the fourth word.

  ```js
  await page.goto("/library");
  await page.locator("main button:has(p[title])").first().click();
  await page.getByRole("button", { name: /start reading/i }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused({ timeout: 60_000 });
  const words = (await text()).split(" ");
  await type(`${words.slice(0, 3).join(" ")} `);
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Recent results")).toBeVisible();
  const [place] = await rows("bookProgress");
  note("place", { book: place.bookId, chapterIndex: place.chapterIndex, wordOffset: place.wordOffset });
  expect(place.wordOffset).toBe(3);
  await page.reload();
  await expect(page.getByTestId("book-header")).toContainText(place.bookMeta.title);
  expect((await text()).split(" ").slice(0, 2)).toEqual(words.slice(3, 5));
  ```

## Gotchas

- Each step writes and reads with the same version of the site. Data that another version wrote isn't tested.
- The browser's own cleaning up of storage isn't tested either.
- The place step needs standardebooks.org, and types in whatever book the library shows first.
