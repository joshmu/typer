# Results and history

Every finished test shows its speed, accuracy and a chart, and is kept in the browser. The result screen lists the last ten.

## Sub-features

- `result-screen` shows the numbers of the test just finished, and they are right.
- `result-chart` draws the speed of each second.
- `result-kept` writes one row per finished test, which a reload keeps.
- `result-best` says whether the result is a best in its mode and option.
- `result-list` lists earlier results under the new one.

## How to get to it (user POV)

- Finish any test. There is no page for history: the list is under the result.

## Driving it with drive.mjs

Preconditions:

- `typer.mjs doctor` says `"ok": true`.

- **Numbers.** Type 25 words at our own pace, with one mistake put right. Speed, raw speed, accuracy, time and counts are those worked out here from the keys pressed and the time they took. The row in the database says the same.

  ```js
  await page.goto("/");
  await choose("words");
  await choose("25");
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(25);
  const keys = await text();
  // enough wrong keys to tell raw speed from speed; a fifth in a row would move on
  const wrong = keys[0] === "z" ? "qqqq" : "zzzz";
  const time = await type(`${wrong}${keys}`, 50);
  await expect(page.getByLabel("Recent results")).toBeVisible();
  const number = async (id) => Number.parseInt(await page.getByTestId(id).textContent());
  const speed = await number("result-wpm");
  const raw = await number("stat-raw");
  const fits = { speed: wpm(keys.length, time), raw: wpm(keys.length + 4, time) };
  note("worked out here", { ...time, ...fits });
  for (const [shown, { least, most }] of [[speed, fits.speed], [raw, fits.raw]]) {
    expect(shown).toBeGreaterThanOrEqual(least);
    expect(shown).toBeLessThanOrEqual(most);
  }
  expect(raw).toBeGreaterThan(speed);
  const accuracy = Math.floor((100 * keys.length) / (keys.length + 4));
  await expect(page.getByTestId("stat-accuracy")).toHaveText(`${accuracy}%`);
  const seconds = await number("stat-time");
  expect(seconds).toBeGreaterThanOrEqual(Math.round(time.least / 1000));
  expect(seconds).toBeLessThanOrEqual(Math.round(time.most / 1000));
  const all = await rows("results");
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ wpm: speed, rawWpm: raw, accuracy, charCount: keys.length, errorCount: 0 });
  note("row", all[0]);
  ```

- **Even and uneven.** Type evenly, then in bursts with pauses. The first is far more consistent than the second. The chart of the second adds up to the letters typed, as each second is read from it with the pointer.

  ```js
  await page.goto("/");
  await choose("words");
  await choose("25");
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(25);
  const consistency = async () => Number.parseInt(await page.getByTestId("stat-consistency").textContent());
  await type(await text(), 60);
  await expect(page.getByLabel("Recent results")).toBeVisible();
  const even = await consistency();
  await shot("even");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(25);
  await expect(page.getByTestId("typing-test")).toBeFocused();
  const keys = await text();
  const part = Math.ceil(keys.length / 4);
  const began = performance.now();
  for (let from = 0; from < keys.length; from += part) {
    if (from > 0) await page.waitForTimeout(2500);
    await type(keys.slice(from, from + part), 5);
  }
  const took = (performance.now() - began) / 1000;
  await expect(page.getByLabel("Recent results")).toBeVisible();
  const uneven = await consistency();
  note("consistency", { even, uneven });
  expect(even).toBeGreaterThan(uneven + 25);
  const chart = page.getByRole("img", { name: /^WPM over/ });
  await expect(chart.locator('path[stroke="var(--primary)"]')).toHaveCSS("stroke-dashoffset", "0px");
  await chart.scrollIntoViewIfNeeded();
  const box = await chart.boundingBox();
  const readout = page.getByTestId("chart-readout");
  const seconds = new Map();
  for (let x = 36; x <= box.width - 12; x += 8) {
    await page.mouse.move(box.x + x, box.y + box.height / 2);
    const [, second, speed] = (await readout.innerText()).match(/^(\S+) ·[\s\S]*?(\d+) wpm/);
    seconds.set(second, Number(speed));
  }
  await shot("chart");
  note("chart", { took, seconds: Object.fromEntries(seconds) });
  // a word is five letters, so 12 wpm for a second is one letter; the last
  // sample covers what is left of the time, not a whole second
  const last = seconds.size - 1;
  const letters = [...seconds.values()].reduce((sum, speed, i) => sum + (speed / 12) * (i === last ? took - last : 1), 0);
  note("letters", { inTheChart: letters, typed: keys.length });
  expect(Math.abs(letters - keys.length)).toBeLessThan(keys.length * 0.15);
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
  await choose("words");
  await choose("10");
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

- **Best.** Finish the same test slowly, then fast, then slowly again. The first is `first PB`, the faster one says by how much it is better, and the last names the best that stands. Then finish a test of 25 words: that is a first again.

  ```js
  const finish = async (delay) => {
    await expect(page.getByTestId("typing-test")).toBeFocused();
    await page.keyboard.type(await text(), { delay });
    await expect(page.getByLabel("Recent results")).toBeVisible();
  };
  await page.goto("/");
  await choose("words");
  await choose("10");
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(10);
  await finish(150);
  await expect(page.getByTestId("pb-chip")).toHaveText("first PB");
  await shot("first");
  const again = async () => {
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
  };
  await again();
  await finish(30);
  const speed = async () => Number(await page.getByTestId("result-wpm").textContent());
  const fast = await speed();
  const [slow] = await rows("results");
  expect(fast).toBeGreaterThan(slow.wpm);
  await expect(page.getByTestId("pb-chip")).toHaveText(`+${fast - slow.wpm} PB`);
  await again();
  await finish(150);
  await expect(page.getByTestId("pb-chip")).toHaveText(`PB ${fast}`);
  await again();
  await choose("25");
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(25);
  await finish(100);
  await expect(page.getByTestId("pb-chip")).toHaveText("first PB");
  ```

- **Last ten.** Finish eleven tests. The list has the last ten, newest first, each with the speed and accuracy that its own result showed.

  ```js
  await page.goto("/");
  await choose("words");
  await choose("10");
  const shown = [];
  for (let i = 0; i < 11; i++) {
    await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(10);
    await expect(page.getByTestId("typing-test")).toBeFocused();
    const keys = await text();
    const wrong = keys[0] === "z" ? "q" : "z";
    await type(`${i % 2 ? wrong : ""}${keys}`, 5 + i * 4);
    const accuracy = await page.getByTestId("stat-accuracy").textContent();
    await expect.poll(async () => (await rows("results")).length).toBe(i + 1);
    const { wpm: speed } = (await rows("results"))[i];
    await expect(page.getByTestId("result-wpm")).toHaveText(String(speed));
    shown.unshift(`${speed}${accuracy}words`);
    if (i === 10) break;
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
  }
  const items = page.getByLabel("Recent results").getByRole("listitem");
  await expect(items).toHaveCount(10);
  const listed = await items.allTextContents();
  note("listed", listed);
  shown.slice(0, 10).forEach((start, i) => expect(listed[i]).toContain(start));
  ```

## Gotchas

- `wpm()` allows for what can't be known here: the moment within a call at which the app saw the key. On a slow machine the range gets wider, never wrong.
- The list comes last, about two seconds after the test ends. Wait for `Recent results`, not for a fixed time.
- Bests are kept per mode and option: 10 words and 25 words don't compete. Zen, custom and books have none. A run under 75% accuracy, or of fewer than 30 characters outside time mode, never counts.
- A time test with no key in its last five seconds is marked `AFK detected` and is no best.
- `Copy image` on the result has no step here. Try it by hand if a change touches it.
- If the browser refuses the database, the test still works and the result says `Couldn't save this result`. A row that is missing with no such line is a fault.
