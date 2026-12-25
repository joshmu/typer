# Type a test

A test gives the user a text to type, shows speed and accuracy while they type, and ends in a result. There are five modes: time, words, quote, zen and custom.

## Sub-features

- `test-modes` starts and ends a test in each mode, by that mode's own rule.
- `test-skip` ends a word early on Space and counts the letters left as missed.
- `test-extra` counts a letter typed where a space belongs, without moving the text.
- `test-corrected` keeps counting a mistake after it is put right.
- `test-leave` restarts or leaves a running test and saves nothing.

## How to get to it (user POV)

- Open `/`: a 30 second time test is ready, or the last mode used. Start typing, no click needed.
- Choose `time`, `words`, `quote`, `zen` or `custom` in the bar above the text, then an option under it (`15s`, `10`, `short`).
- Choose `type` in the header from any other page.
- Choose `Redo` on a result, or press Tab then Enter.

## Driving it with drive.mjs

Preconditions:

- `typer.mjs doctor` says `"ok": true`.
- Nothing else: every step has a browser profile of its own.

Run all steps with `.claude/skills/verify-typer-site/scripts/drive.mjs typing-test`, or one with `--step "Zen"`.

- **First visit.** Open `/` and type without clicking. A time test of 30 seconds is ready, and the mode bar steps away at the first key.

  ```js
  await page.goto("/");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await expect(page.getByRole("button", { name: "30s" })).toHaveAttribute("aria-pressed", "true");
  await shot("ready");
  await type((await text()).slice(0, 12));
  await expect(page.locator('[data-testid="text-display"] .text-correct')).toHaveCount(12);
  await expect(page.getByTestId("mode-selector")).toHaveAttribute("inert", "");
  ```

- **Time.** Choose `time` and `15s`, and type for the whole time. The test ends by itself at 15 seconds and the row says so.

  ```js
  await page.goto("/");
  await page.getByRole("button", { name: "15s" }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  const keys = await text();
  for (const key of keys) {
    if (await page.getByTestId("results").isVisible()) break;
    await page.keyboard.press(key === " " ? "Space" : key);
    await page.waitForTimeout(60);
  }
  await expect(page.getByTestId("stat-time")).toHaveText("15s");
  await expect(page.getByTestId("result-mode")).toHaveText(/15/);
  await expect(page.getByLabel("Recent results")).toBeVisible();
  const [row] = await rows("results");
  expect(row).toMatchObject({ mode: "time", duration: 15 });
  note("row", row);
  ```

- **Words.** Choose `words` and `10`, and type the text. The test ends on the last letter.

  ```js
  await page.goto("/");
  await page.getByRole("button", { name: "words", exact: true }).click();
  await page.getByRole("button", { name: "10", exact: true }).click();
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(10);
  await type(await text());
  await expect(page.getByTestId("stat-accuracy")).toHaveText("100%");
  await expect(page.getByLabel("Recent results")).toBeVisible();
  const [row] = await rows("results");
  expect(row).toMatchObject({ mode: "words", option: "10", errorCount: 0 });
  note("row", row);
  ```

- **Quote.** Choose `quote` and `short`, and type it. The test ends on the last letter.

  ```js
  await page.goto("/");
  await page.getByRole("button", { name: "quote", exact: true }).click();
  await page.getByRole("button", { name: "short", exact: true }).click();
  await expect(page.getByRole("button", { name: "short", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await type(await text());
  await expect(page.getByTestId("stat-accuracy")).toHaveText("100%");
  await expect(page.getByLabel("Recent results")).toBeVisible();
  const [row] = await rows("results");
  expect(row).toMatchObject({ mode: "quote", option: "short" });
  note("row", row);
  ```

- **Zen.** Choose `zen`, type past the words first shown, and press Esc. More words come as the user types, and Esc ends the test with a result.

  ```js
  await page.goto("/");
  await page.getByRole("button", { name: "zen", exact: true }).click();
  const words = page.locator('[data-testid="text-display"] > div > span');
  await expect(words).toHaveCount(30);
  await type(await text());
  expect(await words.count()).toBeGreaterThan(30);
  await expect(page.getByTestId("run-hint")).toHaveText("Esc to finish");
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Recent results")).toBeVisible();
  const [row] = await rows("results");
  expect(row).toMatchObject({ mode: "zen" });
  note("row", row);
  ```

- **Custom.** Choose `custom`, paste a text with curly quotes and a long dash, and type it with plain keys. Every key counts as correct.

  ```js
  await page.goto("/");
  await page.getByRole("button", { name: "custom", exact: true }).click();
  await expect(page.getByTestId("text-input")).toBeFocused();
  await page.getByTestId("text-input").fill("It’s “ok” — a–b…");
  await page.getByTestId("start-button").click();
  await shot("pasted");
  await type('It\'s "ok" -- a-b...');
  await expect(page.getByTestId("stat-accuracy")).toHaveText("100%");
  await expect(page.getByLabel("Recent results")).toBeVisible();
  expect(await rows("results")).toHaveLength(1);
  ```

- **Skipped letters.** Press Space partway through a word. The letters left are marked as missed, and typing goes on at the next word.

  ```js
  await page.goto("/");
  await page.getByRole("button", { name: "custom", exact: true }).click();
  await page.getByTestId("text-input").fill("the quick brown fox");
  await page.getByTestId("start-button").click();
  await type("the qu ");
  const words = page.locator('[data-testid="text-display"] > div > span');
  await expect(words.nth(1).locator(".char-missed")).toHaveCount(3);
  await expect(words.nth(2)).toHaveAttribute("data-word-active", "true");
  await shot("missed");
  await type("brown fox");
  const missed = page.locator(".breakdown-item", { hasText: "missed" }).locator(".breakdown-count");
  await expect(missed).toHaveAttribute("data-count", "3");
  await expect(page.getByLabel("Recent results")).toBeVisible();
  note("row", (await rows("results"))[0]);
  ```

- **Extra letters.** Type two letters too many where the space belongs. They show on the space, no letter of the text moves, and Space goes on.

  ```js
  await page.goto("/");
  await page.getByRole("button", { name: "custom", exact: true }).click();
  await page.getByTestId("text-input").fill("the quick brown fox");
  await page.getByTestId("start-button").click();
  const words = page.locator('[data-testid="text-display"] > div > span');
  const places = () => words.evaluateAll((all) => all.flatMap((w) => [...w.children].map((c) => [c.offsetLeft, c.offsetTop])));
  const before = await places();
  await type("thexx");
  await expect(words.nth(0).locator(".char-extra")).toHaveCount(1);
  await expect(page.locator(".word-miss")).toHaveCount(0);
  expect(await places()).toEqual(before);
  await shot("extra");
  await type(" quick brown fox");
  const extra = page.locator(".breakdown-item", { hasText: "extra" }).locator(".breakdown-count");
  await expect(extra).toHaveAttribute("data-count", "2");
  await expect(page.getByLabel("Recent results")).toBeVisible();
  note("row", (await rows("results"))[0]);
  ```

- **Corrected mistakes.** Type a wrong letter, then the right one. The letter ends up correct but keeps a mark, and accuracy stays under 100%.

  ```js
  await page.goto("/");
  await page.getByRole("button", { name: "custom", exact: true }).click();
  await page.getByTestId("text-input").fill("the quick brown fox");
  await page.getByTestId("start-button").click();
  await type("thx");
  await expect(page.locator(".char-wrong")).toHaveCount(1);
  await shot("wrong");
  await type("e");
  await expect(page.locator(".char-corrected")).toHaveCount(1);
  await shot("corrected");
  await type(" quick brown fox");
  await expect(page.getByTestId("stat-accuracy")).toHaveText("95%");
  await expect(page.getByLabel("Recent results")).toBeVisible();
  note("row", (await rows("results"))[0]);
  ```

- **Restart.** Restart a running test with Esc, with Tab then Enter, and with `type` in the header. Each gives a fresh test with nothing typed, and nothing is saved.

  ```js
  await page.goto("/");
  const typed = page.locator('[data-testid="text-display"] :is(.text-correct, .text-error)');
  const ways = {
    esc: () => page.keyboard.press("Escape"),
    tab: async () => { await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); },
    link: () => page.getByRole("link", { name: "type", exact: true }).click(),
  };
  for (const [name, restart] of Object.entries(ways)) {
    await expect(page.getByTestId("typing-test")).toBeFocused();
    await type((await text()).slice(0, 5));
    await expect(typed).toHaveCount(5);
    await restart();
    await expect(typed).toHaveCount(0);
    await shot(name);
  }
  expect(await rows("results")).toHaveLength(0);
  ```

- **Leave.** Leave a running test by a link in the header, then come back. Nothing is saved, and a fresh test is ready.

  ```js
  await page.goto("/");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await type((await text()).slice(0, 5));
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await page.getByRole("link", { name: "type", exact: true }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await expect(page.locator('[data-testid="text-display"] .text-correct')).toHaveCount(0);
  expect(await rows("results")).toHaveLength(0);
  ```

## Gotchas

- Read the text from the page before typing: it is random. `text()` holds only the words loaded so far, and time and zen load more while the user types.
- Mode buttons need `exact: true`: `time` and `words` also match other labels.
- Stop on error is `letter` by default, so a wrong letter holds the cursor until the right key, five misses, or Space.
- The big number on the result counts up for about a second. Take a picture once `Recent results` is there, which comes last.
- A row's `duration` is in whole seconds, rounded down, and the screen rounds to the nearest: 1.6 seconds is `1` in the row and `2s` on screen.
