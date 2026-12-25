# Focus and keyboard

Typing works without a click, and goes on working after the user clicks on nothing. Everything else can be reached and used from the keyboard.

## Sub-features

- `key-back` brings typing back after a click on an empty part of the page.
- `key-cue` says so when keys go somewhere else.
- `key-type-link` goes on typing after choosing `type` in the header.
- `key-reach` reaches the controls from the typing view and back.
- `key-result` restarts from the result with Tab then Enter.
- `key-shortcuts` leaves the browser's own shortcuts alone.

## How to get to it (user POV)

- Open `/` and use the keyboard. Before a test starts, Shift+Tab leaves the typing view. While one runs, Tab stays in it.

## Driving it with drive.mjs

Preconditions:

- `typer.mjs doctor` says `"ok": true`.

- **Click on nothing.** Type, click the empty page, and go on typing. No letter is lost, and Backspace works the same way.

  ```js
  await page.goto("/");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  const keys = await text();
  const typed = page.locator('[data-testid="text-display"] .text-correct');
  await type(keys.slice(0, 3));
  await page.mouse.click(30, 500);
  await expect(page.getByTestId("typing-test")).not.toBeFocused();
  await expect(page.getByTestId("focus-cue")).toHaveAttribute("aria-hidden", "true");
  await shot("clicked");
  await type(keys.slice(3, 8));
  await expect(typed).toHaveCount(8);
  await page.mouse.click(30, 500);
  await page.keyboard.press("Backspace");
  await expect(typed).toHaveCount(7);
  ```

- **Focus on a control.** Focus the `quote` button and press a letter. The text stays untouched and a cue says how to go on; a click on the text brings typing back.

  ```js
  await page.goto("/");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await page.getByRole("button", { name: "quote", exact: true }).focus();
  await page.keyboard.press("x");
  const typed = page.locator('[data-testid="text-display"] :is(.text-correct, .text-error)');
  await expect(typed).toHaveCount(0);
  const cue = page.getByTestId("focus-cue");
  await expect(cue).toHaveCSS("opacity", "1");
  await expect(cue).toHaveText("Click here to type");
  await shot("cue");
  await page.getByTestId("text-display").click();
  await type((await text()).slice(0, 3));
  await expect(typed).toHaveCount(3);
  ```

- **The type link.** Before typing, choose `type` in the header, by mouse and then from the keyboard. Typing goes on both times.

  ```js
  await page.goto("/");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  const link = page.getByRole("link", { name: "type", exact: true });
  const typed = page.locator('[data-testid="text-display"] .text-correct');
  await link.click();
  await type((await text()).slice(0, 3));
  await expect(typed).toHaveCount(3);
  await shot("after a click");
  await page.keyboard.press("Escape");
  await expect(typed).toHaveCount(0);
  for (let i = 0; i < 30 && !(await link.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Shift+Tab");
  }
  await expect(link).toBeFocused();
  await shot("reached");
  await page.keyboard.press("Enter");
  await type((await text()).slice(0, 3));
  await expect(typed).toHaveCount(3);
  ```

- **Reach the controls.** Press Shift+Tab until the mode bar has the focus, choose `words` with Space, and type. No mouse is needed.

  ```js
  await page.goto("/");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await expect(page.getByTestId("continue-card")).not.toHaveAttribute("inert", "");
  const words = page.getByRole("button", { name: "words", exact: true });
  const stops = [];
  for (let i = 0; i < 20 && !(await words.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Shift+Tab");
    stops.push(await page.evaluate(() => document.activeElement.textContent.trim().slice(0, 30)));
  }
  note("stops on the way", stops);
  await expect(words).toBeFocused();
  await shot("reached");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await type((await text()).slice(0, 3));
  await expect(page.locator('[data-testid="text-display"] .text-correct')).toHaveCount(3);
  ```

- **Tab while typing.** Press Tab and Shift+Tab in a running test. The focus stays, and the next letters still count.

  ```js
  await page.goto("/");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  const keys = await text();
  await type(keys.slice(0, 2));
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await type(keys.slice(2, 4));
  await expect(page.locator('[data-testid="text-display"] .text-correct')).toHaveCount(4);
  ```

- **From the result.** Finish a test, keep typing a little, then press Tab and Enter. The extra keys do nothing, and a fresh test starts.

  ```js
  await page.goto("/");
  await page.getByRole("button", { name: "words", exact: true }).click();
  await page.getByRole("button", { name: "10", exact: true }).click();
  await expect(page.locator('[data-testid="text-display"] > div > span')).toHaveCount(10);
  await type(`${await text()} and on `);
  await expect(page.getByTestId("results")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Redo" })).toBeFocused();
  await shot("redo");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  expect(await rows("results")).toHaveLength(1);
  ```

- **Browser shortcuts.** Press Ctrl and a letter in the typing view. Nothing is typed.

  ```js
  await page.goto("/");
  await expect(page.getByTestId("typing-test")).toBeFocused();
  await page.keyboard.press("Control+x");
  await page.keyboard.press("Alt+x");
  await expect(page.locator('[data-testid="text-display"] :is(.text-correct, .text-error)')).toHaveCount(0);
  await type((await text()).slice(0, 1));
  await expect(page.locator('[data-testid="text-display"] .text-correct')).toHaveCount(1);
  ```

## Gotchas

- `page.mouse.click(30, 500)` must hit nothing. At another window size, check that no control is there.
- A click on the empty page takes the focus away, and that is right: the next typing key brings it back. Test the typing, not the focus.
- The cue fades in after a short delay so that it doesn't flash as a mode is chosen. Wait for its opacity.
- For about a second after a test ends, typing keys are swallowed so that Space doesn't scroll the result.
