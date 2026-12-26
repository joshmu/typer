# Without the picture

The game says what is wrong, and what to do about it, when a computer draws without a graphics card, has no WebGL 2, loses the picture in the middle of a ride or can't download the world.

## Sub-features

- `picture-plain` says early that there is no graphics card, draws more simply, answers every key at once, and writes the next words as text.
- `picture-none` says what to turn on when there is no WebGL 2, and offers the typing view.
- `picture-lost` waits while the browser has taken the picture away, and goes on when it is back.
- `picture-download` offers another try when the download fails.

## How to get to it (user POV)

- Turn hardware acceleration off in the browser's settings.
- Come back to a tab after the computer has slept, on a machine that takes graphics memory away.
- Lose the connection while the world is loading.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs no-picture`.

- **No graphics card.** Draw in software. The page says so while the names are asked, before there is a picture. Then a note says it again, the level is `low`, and the next words stand under the picture as text. While riding no key waits a quarter of a second for the page, however long a frame takes.

  ```js
  const page = await open("", { drawnBy: "software", size: { width: 900, height: 560 }, door: false });
  await expect(page.getByTestId("game-wait")).toContainText("without a graphics card");
  await shot("says-so-early");
  await expect(page.locator('[data-picture="here"]')).toBeVisible({ timeout: 180_000 });
  await page.waitForFunction(() => window.__comeTrue);
  await expect(page.getByRole("note")).toContainText("without a graphics card");
  expect((await now()).quality).toBe("low");
  await shot("says-so");
  await press("Enter");
  await phase("waiting");
  const written = page.getByTestId("game-written");
  await expect(written).not.toBeEmpty();
  await page.evaluate(() => {
    window.__waits = [];
    window.addEventListener("keydown", (event) => __waits.push(performance.now() - event.timeStamp), true);
  });
  await ride(({ view }) => view.ground > 40);
  const waits = (await page.evaluate(() => window.__waits)).toSorted((a, b) => a - b);
  note("a key waits, in ms", { usual: waits[Math.floor(waits.length / 2)], longest: waits.at(-1) });
  expect(waits.at(-1)).toBeLessThan(250);
  const { wants } = await now();
  expect((await written.textContent())[0]).toBe(wants[0]);
  await shot("rides");
  ```

- **No WebGL.** Open it in a browser without any. It names WebGL 2 and says what to do, and the link goes to the typing view.

  ```js
  allowErrors();
  const page = await open("seed=7", { drawnBy: "nothing", door: false });
  await expect(page.getByTestId("game-no-picture")).toContainText("WebGL 2");
  await shot("says-so");
  await page.getByRole("link", { name: "Type something else" }).click();
  await expect(page.getByTestId("typing-test")).toBeVisible();
  await shot("typing-view");
  ```

- **Lost and given back.** Take the picture away in the middle of a ride. The ride waits and says so; its clock stands still. Give it back, and the ride goes on where it was.

  ```js
  allowErrors();
  const page = await open("seed=7");
  await ride(({ view }) => view.ground > 20);
  await page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="game-world"] canvas');
    window.__loss = canvas.getContext("webgl2").getExtension("WEBGL_lose_context");
    window.__loss.loseContext();
  });
  await expect(page.getByTestId("game-lost")).toBeVisible();
  await shot("lost");
  const { view } = await now();
  await page.waitForTimeout(2000);
  expect((await now()).view.time).toBe(view.time);
  await page.evaluate(() => window.__loss.restoreContext());
  await expect(page.getByTestId("game-lost")).toBeHidden();
  await ride((later) => later.view.ground > view.ground + 10);
  await shot("back");
  ```

- **A download that fails.** Refuse the code of the game, open the page, then let it through and choose `Try again`. It says that the connection may have dropped, and then the door opens.

  ```js
  allowErrors();
  const page = await open("seed=7");
  // the largest script is three.js and the game round it
  const GAME = await page.evaluate(() => {
    const scripts = performance.getEntriesByType("resource").filter(({ name }) => name.endsWith(".js"));
    return scripts.toSorted((a, b) => b.decodedBodySize - a.decodedBodySize)[0].name;
  });
  await page.route(GAME, (route) => route.abort());
  await page.reload();
  await expect(page.getByTestId("game-failed")).toBeVisible();
  await shot("failed");
  await page.unroute(GAME);
  await page.getByRole("button", { name: "Try again" }).click();
  await phase("waiting");
  await shot("second-try");
  ```

## Gotchas

- Losing the picture writes an error to the console, and so does a refused download. Those steps allow it.
- Without a card this machine draws a few frames a second, so that step uses a small window. The picture takes half a minute and more, and now and then the whole browser stands still while it builds a shader. Keys are dealt with all the same.
- The way to take WebGL away is a flag for the whole browser. A browser that has WebGL 1 and not 2 is not covered.
