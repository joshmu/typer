# Results and history

Every finished test shows its speed, accuracy and a chart, and is kept in the browser. The result screen lists the last ten.

## Sub-features

- `result-screen` shows the numbers of the test just finished.
- `result-kept` writes one row per finished test, which a reload keeps.
- `result-best` says whether the result is a best in its mode and option.
- `result-list` lists earlier results under the new one.

## How to get to it (user POV)

- Finish any test. There is no page for history: the list is under the result.

## Driving it with drive.mjs

Preconditions:

- `typer.mjs doctor` says `"ok": true`.

- **Screen and row agree.** Finish a test with one mistake. The numbers on the screen are those in the database.

  ```js
  await page.goto("/");
  await page.getByRole("button", { name: "words", exact: true }).click();
  await page.getByRole("button", { name: "25", exact: true }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  const keys = await text();
  await type(`${keys[0]}${keys[1] === "z" ? "q" : "z"}${keys.slice(1)}`);
  await expect(page.getByLabel("Recent results")).toBeVisible();
  const all = await rows("results");
  expect(all).toHaveLength(1);
  const [row] = all;
  expect(row.accuracy).toBeLessThan(100);
  await expect(page.getByTestId("result-wpm")).toHaveText(String(row.wpm));
  await expect(page.getByTestId("stat-accuracy")).toHaveText(`${row.accuracy}%`);
  await expect(page.getByTestId("stat-raw")).toHaveText(String(row.rawWpm));
  note("row", row);
  ```

- **Kept across a reload.** Finish a test, reload, and finish another. The first row is unchanged, and the list shows both, newest first.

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
  await page.reload();
  expect(await rows("results")).toEqual(before);
  await finish();
  const items = page.getByLabel("Recent results").getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.nth(1)).toContainText(String(before[0].wpm));
  note("rows", await rows("results"));
  ```

- **Best.** Finish the same test slowly, then fast. The first is `first PB`, and the faster one says by how much it is better.

  ```js
  const finish = async (delay) => {
    await expect(page.getByTestId("typing-test")).toBeFocused();
    await page.keyboard.type(await text(), { delay });
    await expect(page.getByLabel("Recent results")).toBeVisible();
  };
  await page.goto("/");
  await page.getByRole("button", { name: "words", exact: true }).click();
  await page.getByRole("button", { name: "10", exact: true }).click();
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(10);
  await finish(150);
  await expect(page.getByTestId("pb-chip")).toHaveText("first PB");
  await shot("first");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await finish(30);
  const [slow, fast] = await rows("results");
  await expect(page.getByTestId("pb-chip")).toHaveText(`+${fast.wpm - slow.wpm} PB`);
  ```

## Gotchas

- The list comes last, about two seconds after the test ends. Wait for `Recent results`, not for a fixed time.
- Bests are kept per mode and option: 10 words and 25 words don't compete. Zen, custom and books have none. A run under 75% accuracy, or of fewer than 30 characters outside time mode, never counts.
- A time test with no key in its last five seconds is marked `AFK detected` and is no best.
- If the browser refuses the database, the test still works and the result says `Couldn't save this result`. A row that is missing with no such line is a fault.
