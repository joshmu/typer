# Settings and themes

The settings page changes the theme, the caret, the text size, what a mistake does, live speed and sound. Each change is kept at once, with no save button.

## Sub-features

- `set-theme` picks one of the themes, and hovering tries one on.
- `set-caret` changes the caret's shape and whether it glides.
- `set-text` changes the size of the text to type.
- `set-typing` changes what a mistake does, and shows or hides live speed.
- `set-sound` turns the sound on, which is Come True's as well.
- `set-words` draws the words from a list of the most common 200, 1,000 or 5,000.
- `set-mode` remembers the last mode and option of the typing view.

## How to get to it (user POV)

- Choose the gear in the header, named `Settings`, or open `/settings`.
- The mode, its option and the word list are chosen in the typing view itself.

## Driving it with drive.mjs

Preconditions:

- `typer.mjs doctor` says `"ok": true`.

- **Theme kept across a reload.** Choose `Dracula`, go to the typing view and reload. The page is in that theme before the app starts, and the text is in its colours.

  ```js
  await page.goto("/");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Dracula" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dracula");
  await shot("chosen");
  await page.getByRole("link", { name: "type", exact: true }).click();
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      const root = document.querySelector("#root");
      if (!root) return;
      observer.disconnect();
      window.__first = [document.documentElement.dataset.theme, root.childElementCount];
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  // the theme, and what the app had drawn, as the page's empty root arrived
  expect(await page.evaluate(() => window.__first)).toEqual(["dracula", 0]);
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(40, 42, 54)");
  await expect(page.locator(".text-text-pending").first()).toHaveCSS("color", "rgb(127, 145, 197)");
  ```

- **Theme tried on.** Hover a theme without choosing it. The page takes its colours, and gives them back when the pointer leaves.

  ```js
  await page.goto("/settings");
  const root = page.locator("html");
  const body = page.locator("body");
  const own = await body.evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.getByRole("button", { name: "Nord" }).hover();
  await expect(root).toHaveAttribute("data-theme", "nord");
  await expect(body).toHaveCSS("background-color", "rgb(46, 52, 64)");
  await shot("on");
  await page.getByRole("heading", { name: "Settings", exact: true }).hover();
  await expect(root).toHaveAttribute("data-theme", "lamplight");
  await expect(body).toHaveCSS("background-color", own);
  ```

- **Every theme.** Choose each theme in turn. The page takes the background that its tile shows, and no two themes look alike.

  ```js
  await page.goto("/settings");
  const tiles = page.locator("[data-theme-grid] button");
  await expect(tiles.first()).toBeVisible();
  const looks = {};
  for (const tile of await tiles.all()) {
    const name = await tile.getAttribute("aria-label");
    const promised = await tile.evaluate((el) => getComputedStyle(el).backgroundColor);
    await tile.click();
    await expect(tile).toHaveAttribute("aria-pressed", "true");
    await page.mouse.move(5, 795);
    await expect(page.locator("body")).toHaveCSS("background-color", promised);
    const colour = await page.getByRole("heading", { name: "Settings", exact: true }).evaluate((el) => getComputedStyle(el).color);
    looks[name] = `${promised} ${colour}`;
  }
  note("looks", looks);
  expect(new Set(Object.values(looks)).size).toBe(Object.keys(looks).length);
  ```

- **Caret, size and live speed.** Choose 30px text, no glide and no live speed, and each shape of caret. All hold in the typing view and after a reload, and the caret stands on the next letter in its shape.

  ```js
  await page.goto("/settings");
  await page.getByRole("button", { name: "Smooth caret" }).click();
  await page.getByRole("button", { name: "30px" }).click();
  await page.getByRole("button", { name: "Live WPM" }).click();
  await shot("chosen");
  for (const shape of ["line", "underline", "block"]) {
    await page.goto("/settings");
    await page.getByRole("button", { name: shape, exact: true }).click();
    await page.getByRole("link", { name: "type", exact: true }).click();
    for (const when of ["at once", "after a reload"]) {
      await expect(page.getByTestId("typing-test")).toBeFocused();
      await expect(page.getByTestId("text-display")).toHaveCSS("font-size", "30px");
      await type((await text()).slice(0, 3));
      await cursorAt(3);
      const caret = page.getByTestId("caret");
      await expect(caret).toHaveCSS("transition-duration", "0s");
      const { width, height } = await caret.boundingBox();
      const letter = await page.locator('[data-testid="text-display"] > div > span > span').first().boundingBox();
      note(`${shape} ${when}`, { width, height, letter: letter.width });
      const wide = Math.abs(width - letter.width) < 2;
      const tall = height > letter.height * 0.8;
      expect({ wide, tall }).toEqual({ wide: shape !== "line", tall: shape !== "underline" });
      await expect(page.getByTestId("live-wpm")).toHaveCount(0);
      await shot(`${shape} ${when}`);
      if (when === "at once") await page.reload();
    }
  }
  ```

- **Stop on error.** Type a wrong letter with each setting. `off` goes on to the next letter, `letter` holds the cursor, and `word` starts the word again at its end.

  ```js
  const typed = page.locator('[data-testid="text-display"] :is(.text-correct, .text-error)');
  const after = { off: ["txe", 3], letter: ["txh", 2], word: ["txe ", 0] };
  for (const [setting, [keys, left]] of Object.entries(after)) {
    await page.goto("/settings");
    await page.getByRole("button", { name: setting, exact: true }).click();
    await page.goto("/");
    await page.getByRole("button", { name: "custom", exact: true }).click();
    await page.getByTestId("text-input").fill("the quick brown fox");
    await page.getByTestId("start-button").click();
    await type(keys);
    await expect(typed).toHaveCount(left);
    await shot(setting);
  }
  ```

- **Sound.** Turn the sound on and type. It is off at first, stays on after a reload, and each key makes a sound.

  ```js
  await page.addInitScript(() => {
    window.__sounds = 0;
    const start = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (...when) {
      window.__sounds++;
      return start.apply(this, when);
    };
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...when) {
      window.__sounds++;
      return play.apply(this, when);
    };
  });
  await page.goto("/settings");
  const toggle = page.getByRole("button", { name: "Sound" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "type", exact: true }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  const before = await page.evaluate(() => window.__sounds);
  await type((await text()).slice(0, 5));
  await expect.poll(() => page.evaluate(() => window.__sounds)).toBe(before + 5);
  ```

- **Word list.** Choose `200`, `1k` and `5k` under a time test. The words come from the list of that name, and the larger lists bring words that the smaller don't have. The choice holds for `words` too, and after a reload.

  ```js
  const quoted = (code) => [...code.matchAll(/"([a-z]+)"/g)].map(([, word]) => word);
  const folder = "src/lib/core/text";
  const lists = {
    200: quoted((await source(`${folder}/words.ts`)).match(/top200 = \[([^\]]+)/)[1]),
    "1k": quoted(await source(`${folder}/data/english-1k.json`)),
    "5k": quoted(await source(`${folder}/data/english-5k.json`)),
  };
  note("sizes", Object.values(lists).map((list) => list.length));
  expect(lists["1k"]).toHaveLength(1000);
  expect(lists["5k"]).toHaveLength(5000);
  const check = async (size, smaller) => {
    const words = (await text()).split(" ");
    const strange = words.filter((word) => !lists[size].includes(word));
    const rarer = words.filter((word) => !lists[smaller]?.includes(word));
    note(`${size}, ${words.length} words`, { rarer: rarer.length, some: rarer.slice(0, 5) });
    expect(strange).toEqual([]);
    // about two in three; by chance never under a third
    expect(rarer.length).toBeGreaterThan(words.length / 3);
  };
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await check("200");
  for (const [size, smaller] of [["1k", "200"], ["5k", "1k"]]) {
    await choose(size);
    await expect(button(size)).toHaveAttribute("aria-pressed", "true");
    await check(size, smaller);
    await shot(size);
  }
  await choose("words");
  await choose("100");
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(100);
  await check("5k", "1k");
  await page.reload();
  await expect(button("5k")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(100);
  await check("5k", "1k");
  ```

- **Last mode.** Choose `words` and `50`, and reload. The same mode and option are ready.

  ```js
  await page.goto("/");
  await choose("words");
  await choose("50");
  await page.reload();
  await expect(page.getByRole("button", { name: "words", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "50", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(50);
  ```

## Gotchas

- Preferences are in `localStorage` under `typer-preferences`, results in IndexedDB: clearing one leaves the other.
- Clicking a theme also hovers it. Move the pointer away before saying that a theme was chosen.
- Custom mode is not remembered, as its text is not kept: `/` opens a time test instead.
- Contrast in every theme is measured, not judged by eye: `measure.mjs contrast`.
- The Sound step counts sounds started, not sound heard. Nobody has listened to it.
- The list called `200` holds 185 words.
- Lamplight, the default theme, lights the page behind the text. Its worst letter sits where the pool of light is brightest, and should measure 4.6 to 1 or more. The unit test works out that light from `app.css`, so a change to the pool or the grain needs both: `themes.test.ts` and `measure.mjs contrast`.
