# Saved data survives a release

What a person has typed is kept only in their browser. A release must keep reading it: results and book places written by this version, and those written by an older one.

## Sub-features

- `saved-result` keeps a result across a reload.
- `saved-place` keeps the place in a book across a reload.
- `saved-old` opens a database of each earlier schema with nothing lost.

## How to get to it (user POV)

- Finish a test, close the tab, and come back later.
- Come back after a long time, with data that an earlier version wrote.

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

- **Old results, schema 1.** Open the site with a database that has only results, as the first version wrote them. The old result is listed under a new one, unchanged.

  ```js
  const old = { mode: "words", wpm: 41, rawWpm: 44, accuracy: 96, consistency: 70, duration: 62, charCount: 210, errorCount: 3, timestamp: 1772300000000, textHash: "old1" };
  await oldDatabase(1, { results: [old] });
  await page.goto("/");
  await page.getByRole("button", { name: "words", exact: true }).click();
  await page.getByRole("button", { name: "10", exact: true }).click();
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(10);
  await type(await text());
  const items = page.getByLabel("Recent results").getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.nth(1)).toContainText("41");
  await items.nth(1).scrollIntoViewIfNeeded();
  const all = await rows("results");
  expect(all[0]).toEqual({ ...old, id: 1 });
  note("rows", all);
  ```

- **Old results and book, schemas 2 and 3.** Open the site with a half-read book and a result from an older version. The card offers the book, it opens at the old place, and typing on moves that same place.

  ```js
  const old = { mode: "time", wpm: 52, rawWpm: 55, accuracy: 94, consistency: 72, duration: 30, charCount: 130, errorCount: 4, timestamp: 1772900000000, textHash: "old2" };
  const meta = { id: "an-author/an-old-book", title: "An Old Book", author: "An Author", description: "", language: "en", wordCount: 9, coverUrl: "", coverHeroUrl: "", chapters: ["chapter-1"], datePublished: "", dateModified: "" };
  const book = { bookId: meta.id, meta, chapters: [{ index: 0, title: "One", text: "one two three four five six seven eight nine", wordCount: 9 }], cachedAt: 1772900000000 };
  const place = { bookId: meta.id, chapterIndex: 0, wordOffset: 4, completedChapters: [], totalCharsTyped: 19, totalTimeMs: 5000, averageWpm: 45, sessionCount: 1, lastAccessedAt: 1772900000000, startedAt: 1772900000000, bookMeta: meta };
  for (const version of [2, 3]) {
    if (version === 3) {
      await page.goto("/favicon.svg");
      await page.evaluate(() => new Promise((done) => {
        localStorage.clear();
        const gone = indexedDB.deleteDatabase("TyperDB");
        gone.onsuccess = done;
      }));
    }
    await oldDatabase(version, { results: [old], cachedBooks: [book], bookProgress: [place] });
    await page.goto("/");
    const card = page.getByRole("button", { name: /^continue reading an old book/i });
    await expect(card).toBeVisible();
    await shot(`schema-${version}`);
    await card.click();
    await expect(page.getByTestId("text-display")).toHaveText(/^five six /);
    await type("five six ");
    await page.keyboard.press("Escape");
    await expect(page.getByLabel("Recent results").getByRole("listitem")).toHaveCount(2);
    expect((await rows("results"))[0]).toEqual({ ...old, id: 1 });
    const places = await rows("bookProgress");
    expect(places).toHaveLength(1);
    expect(places[0]).toMatchObject({ id: 1, wordOffset: 6, startedAt: place.startedAt });
    note(`schema ${version}`, places[0]);
  }
  ```

## Gotchas

- `oldDatabase` must run before the app is opened: once the app has the database open, an older version can't be made. It covers results and books, which is all that must survive.
- The shapes it writes come from the history of `src/lib/db.ts`. When a release adds a schema version, add the one before it to `OLD_SCHEMAS` in `drive.mjs`.
- Old rows lack fields that came later, such as `option` and `afk`. That is why an old words result never counts as a best.
- The browser's own cleaning up of storage isn't tested here, nor is a real profile of that age.
