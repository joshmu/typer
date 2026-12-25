# When something never comes

A slow computer is slow, and never stuck. Whatever the game waits for at its opening has an end: it is done another way, left out, or said, with a way to begin again.

## Sub-features

- `stuck-helper` makes the shapes in the page when the worker beside it says nothing, or can't be had.
- `stuck-card` goes on when a shader or the first picture never counts as ready, and makes another picture when the first one is lost before it was seen.
- `stuck-storage` asks its question though the browser's storage never answers, and says that nothing is kept.
- `stuck-download` says that the picture is late, and offers to begin again.
- `stuck-offline` goes on when the connection drops, once the picture is there, and opens the menu and the book.
- `stuck-rider` rides by the rules of whoever was chosen, though his body can't be had.

## How to get to it (user POV)

- Open the game on a computer that is out of memory, or has a hundred other things to do.
- Open it on a train, as it goes into a tunnel.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs stuck`. Each step breaks one thing for good and then opens the page, so most of them take as long as the game is willing to wait.

- **A silent helper.** Workers can be had, and never say a word. The world is made without them.

  ```js
  allowErrors();
  const page = await open("seed=7", { door: false });
  await page.addInitScript(() => {
    window.Worker = class extends EventTarget {
      postMessage() { window.__silent = (window.__silent ?? 0) + 1; }
      terminate() {}
    };
  });
  await page.reload();
  await phase("waiting");
  expect(await page.evaluate(() => window.__silent)).toBeGreaterThan(0);
  await ride(({ view }) => view.ground > 10);
  await shot("rides");
  ```

- **No helper at all.** Making a worker throws.

  ```js
  allowErrors();
  const page = await open("seed=7", { door: false });
  await page.addInitScript(() => {
    window.Worker = class { constructor() { throw new Error("no workers here"); } };
  });
  await page.reload();
  await phase("waiting");
  await ride(({ view }) => view.ground > 10);
  ```

- **Shaders that are never ready.** The card goes on saying that it is still at work, on its shaders and on its first picture. After twenty seconds of each the ride begins.

  ```js
  allowErrors();
  const page = await open("seed=7", { door: false });
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const { getProgramParameter } = gl;
    const COMPLETION_STATUS = 0x91b1;
    window.__asked = 0;
    gl.getProgramParameter = function (program, what) {
      if (what !== COMPLETION_STATUS) return getProgramParameter.call(this, program, what);
      window.__asked++;
      return false;
    };
    gl.clientWaitSync = () => gl.TIMEOUT_EXPIRED;
  });
  await page.reload();
  await phase("waiting");
  expect(await page.evaluate(() => window.__asked)).toBeGreaterThan(0);
  await ride(({ view }) => view.ground > 10);
  await shot("rides");
  ```

- **Lost before it was seen.** The first picture is taken away while it is being made. A second one is made in its place.

  ```js
  allowErrors();
  const page = await open("seed=7", { door: false });
  await page.addInitScript(() => {
    const { shaderSource } = WebGL2RenderingContext.prototype;
    window.__lost = 0;
    WebGL2RenderingContext.prototype.shaderSource = function (...all) {
      if (!window.__lost++) this.getExtension("WEBGL_lose_context").loseContext();
      return shaderSource.apply(this, all);
    };
  });
  await page.reload();
  await phase("waiting");
  expect(await page.evaluate(() => window.__lost)).toBeGreaterThan(1);
  await ride(({ view }) => view.ground > 10);
  await shot("rides");
  ```

- **Storage that never answers.** The names are asked for a few seconds late, and the page says that nothing is kept.

  ```js
  allowErrors();
  const page = await open("", { door: false });
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => new EventTarget();
  });
  await page.reload();
  await phase("choosing");
  await page.waitForFunction(() => window.__comeTrue);
  await expect(page.getByRole("note")).toContainText("isn't letting us save");
  await press("Enter");
  await phase("waiting");
  await ride(({ view }) => view.ground > 10);
  ```

- **A download that stands still.** The code of the game never arrives, and never fails. The names can be typed; after twenty seconds the page says that it is late, and `Open it again` does what it says.

  ```js
  const page = await open("");
  const GAME = await page.evaluate(() => {
    const scripts = performance.getEntriesByType("resource").filter(({ name }) => name.endsWith(".js"));
    return scripts.toSorted((a, b) => b.decodedBodySize - a.decodedBodySize)[0].name;
  });
  await page.route(GAME, () => {});
  await page.reload();
  await phase("choosing");
  await page.keyboard.type("toll", { delay: 80 });
  await expect(page.getByTestId("game-ask")).toContainText("on the way");
  const again = page.getByRole("button", { name: "Open it again" });
  await expect(again).toBeVisible();
  await shot("late");
  await page.unroute(GAME);
  await again.click();
  await page.waitForFunction(() => window.__comeTrue);
  ```

- **Offline.** Pull the plug a few seconds after the picture is there. Somebody who wasn't in it is chosen and comes, letters are typed for a while, and the menu opens.

  ```js
  allowErrors();
  const page = await open("");
  // everybody's code comes right after the picture
  await page.waitForLoadState("networkidle");
  await page.context().setOffline(true);
  await page.keyboard.type("juno", { delay: 80 });
  await phase("waiting");
  await ride(({ view }) => view.ground > 150);
  await shot("rides");
  await press("Escape");
  await page.getByTestId("game-settings").click();
  await expect(page.getByRole("dialog", { name: "settings" })).toBeVisible();
  await shot("menu");
  ```

- **Files of an older site.** After a deploy the host answers for a file that is gone with the page itself. The first `Try again` asks once more; the second begins a new page, which knows the new names.

  ```js
  allowErrors();
  const page = await open("");
  const GAME = await page.evaluate(() => {
    const scripts = performance.getEntriesByType("resource").filter(({ name }) => name.endsWith(".js"));
    return scripts.toSorted((a, b) => b.decodedBodySize - a.decodedBodySize)[0].name;
  });
  await page.route(GAME, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.reload();
  const again = page.getByRole("button", { name: "Try again" });
  await again.click();
  await expect(again).toBeVisible();
  await page.unroute(GAME);
  await Promise.all([page.waitForEvent("load"), again.click()]);
  await phase("choosing");
  await page.waitForFunction(() => window.__comeTrue);
  ```

- **A rider who can't come.** Toll's body is refused, and Toll is chosen. The ride begins all the same, on his rules.

  ```js
  allowErrors();
  const page = await open("", { door: false });
  let refused = 0;
  await page.route(/toll[^/]*\.js/i, (route) => { refused++; return route.abort(); });
  await page.reload();
  await phase("choosing");
  await page.keyboard.type("toll", { delay: 80 });
  await phase("waiting");
  expect(refused).toBeGreaterThan(0);
  expect((await now()).view.hero.id).toBe("machine");
  await ride(({ view }) => view.ground > 10);
  await shot("rides");
  ```

## Gotchas

- The console has errors or warnings in most of these, and should: the steps allow them.
- Nothing here says that the game is quick on a slow computer, only that it gets there.
