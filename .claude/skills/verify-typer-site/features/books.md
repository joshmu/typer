# Read a book by typing it

The library offers classic books from Standard Ebooks. The user types a book a stretch at a time, and Typer keeps their place.

## Sub-features

- `book-open` finds a book and opens it in the typing view.
- `book-text` gives the book's words, all of them and in order, and keeps the line being typed in view.
- `book-percent` says how much of the book is typed.
- `book-place` keeps the place across a stop, a reload and leaving partway.
- `book-close` closes a book and offers it again from the typing view.
- `book-finish` ends the book on its last word and goes back to the library.

## How to get to it (user POV)

- Choose `library` in the header, a book, then `Start reading`.
- Choose the card under the text on `/`: `Type a classic book`, or `Continue reading` once a book is under way.
- Open `/` again: a book that was being read opens at its place.

## Driving it with drive.mjs

Preconditions:

- `typer.mjs doctor` says `"ok": true`.
- `drive.mjs` answers for standardebooks.org with the test book of `e2e/fixtures`: 72 words in two chapters, so its end is within reach. With `--url` it doesn't, and the real library is used.

- **Open.** Find the book in the library and start it. The typing view opens with the book's name and `0%` in place of the mode bar.

  ```js
  await page.goto("/");
  await page.getByRole("link", { name: "library", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search books" }).fill("test");
  await page.getByText("Test Book").first().click();
  await shot("details");
  await page.getByRole("button", { name: /start reading/i }).click();
  await expect(page.getByTestId("book-header")).toContainText("Test Book");
  await expect(page.getByTestId("book-header")).toContainText("0%");
  await expect(page.getByTestId("mode-selector")).toHaveCount(0);
  await expect(page.getByTestId("typing-test")).toBeFocused();
  ```

- **Place kept across a reload.** Type three words, press Esc, and reload. The book opens at the fourth word, and the place is in the database.

  ```js
  await page.goto("/library");
  await page.getByText("Test Book").first().click();
  await page.getByRole("button", { name: /start reading/i }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  const words = (await text()).split(" ");
  await type(`${words.slice(0, 3).join(" ")} `);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Continue Reading" })).toBeVisible();
  await expect(page.getByLabel("Recent results")).toBeVisible();
  await shot("stopped");
  const [place] = await rows("bookProgress");
  expect(place).toMatchObject({ chapterIndex: 0, wordOffset: 3 });
  note("place", { chapterIndex: place.chapterIndex, wordOffset: place.wordOffset });
  await page.reload();
  await expect(page.getByTestId("book-header")).toContainText("Test Book");
  await expect(page.getByTestId("text-display")).toHaveText(new RegExp(`^${words[3]} ${words[4]} `));
  ```

- **Place kept on leaving.** Type two words and a letter, then choose `Settings`. The two whole words count, no result is written, and `/` opens at the third.

  ```js
  await page.goto("/library");
  await page.getByText("Test Book").first().click();
  await page.getByRole("button", { name: /start reading/i }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  const words = (await text()).split(" ");
  await type(`${words[0]} ${words[1]} ${words[2][0]}`);
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect.poll(async () => (await rows("bookProgress"))[0]?.wordOffset).toBe(2);
  expect(await rows("results")).toHaveLength(0);
  await page.goto("/");
  await expect(page.getByTestId("text-display")).toHaveText(new RegExp(`^${words[2]} `));
  ```

- **Second chapter.** Type into the second chapter and stop. The result says how much of the book that is, and after a reload the book opens there.

  ```js
  await page.goto("/library");
  await page.getByText("Test Book").first().click();
  await page.getByRole("button", { name: /start reading/i }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await type((await text()).split(" ").slice(0, 25).join(" "));
  await type(" ");
  await page.keyboard.press("Escape");
  // 25 of 72 words
  await expect(page.getByText("34% complete")).toBeVisible();
  await page.getByRole("button", { name: "Continue Reading" }).click();
  await expect(page.getByTestId("book-header")).toContainText("34%");
  await type((await text()).split(" ").slice(0, 25).join(" "));
  await type(" ");
  await page.keyboard.press("Escape");
  await expect(page.getByText("69% complete")).toBeVisible();
  await expect(page.getByLabel("Recent results")).toBeVisible();
  await shot("second chapter");
  // the first chapter has 48 words
  const [place] = await rows("bookProgress");
  expect(place).toMatchObject({ chapterIndex: 1, wordOffset: 2, completedChapters: [0] });
  await page.reload();
  await expect(page.getByTestId("book-header")).toContainText("Chapter 2");
  await expect(page.getByTestId("book-header")).toContainText("69%");
  await expect(page.getByTestId("text-display")).toHaveText(/^brown fox jumps /);
  await cursorAt(0);
  ```

- **Close and continue.** Close a book under way. A time test takes its place with a card that names the book, and the card opens it again.

  ```js
  await page.goto("/library");
  await page.getByText("Test Book").first().click();
  await page.getByRole("button", { name: /start reading/i }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await type(`${(await text()).split(" ")[0]} `);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Continue Reading" }).click();
  await page.getByRole("button", { name: "Close book", exact: true }).click();
  const card = page.getByRole("button", { name: /^continue reading test book/i });
  await expect(card).toBeVisible();
  await shot("card");
  await card.click();
  await expect(page.getByTestId("book-header")).toContainText("Test Book");
  ```

- **Finish.** Type the whole book. Its text is that of the source, word for word, and the letter about to be typed stays in view with the caret on it. It ends by itself at `100% complete`, and the way on is the library.

  ```js
  const [, passage] = (await source("e2e/fixtures/standardebooks.ts")).match(/lorem =\s*"([^"]+)"/);
  await page.goto("/library");
  await page.getByText("Test Book").first().click();
  await page.getByRole("button", { name: /start reading/i }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  const showing = () => page.evaluate(() => document.querySelector('[data-testid="text-display"]')?.textContent ?? "");
  // more of the book loads as the end of the shown text comes near
  let typed = "";
  let lines = 0;
  for (let shown = await showing(); shown.length > typed.length; shown = await showing()) {
    await cursorAt(typed.length);
    const [word] = shown.slice(typed.length).match(/^\S+ ?|^ /);
    await type(word);
    typed += word;
    lines = await page.evaluate((was) => {
      const words = [...document.querySelectorAll('[data-testid="text-display"] > div > span')];
      return Math.max(was, new Set(words.map((each) => each.firstElementChild.offsetTop)).size);
    }, lines);
  }
  // two paragraphs in the first chapter, one in the second
  expect(typed).toBe([passage, passage, passage].join(" "));
  expect(lines).toBeGreaterThan(5);
  await expect(page.getByText("100% complete")).toBeVisible();
  await expect(page.getByLabel("Recent results")).toBeVisible();
  await shot("finished");
  note("place", (await rows("bookProgress"))[0].completedChapters);
  await page.getByRole("button", { name: "Back to Library" }).click();
  await expect(page).toHaveURL(/\/library$/);
  ```

## Gotchas

- Only whole words move the place. A word left partway is typed again.
- The place is one row per book. A run that is left writes the place but no result.
- A finished book has no `Continue Reading`, and `/` no longer opens it.
- On the real library, pick a short stretch and never the whole book: chapters are thousands of words.
