# The front door

The world is drawn before anything is asked. The title stands over the first letters of the road, and typing them begins a ride. Quiet mode, sound, the book and ten book spines, each another way to ride, are on a plate at the side.

## Sub-features

- `start-door` shows the world, the title and the first letters, with no start button.
- `start-key` begins the ride with the first right letter, and puts the title and the site's header away.
- `start-link` gets there from the rest of the site.
- `start-quiet` turns the pursuer off, and is remembered.
- `start-spines` gives a hint for a way to ride that is not opened yet, and does not start it.
- `start-calm` works the same for somebody who asks for less motion.

## How to get to it (user POV)

- Choose `come true` in the site's header.
- Open `/game`.
- Open a link with `?page=` that a friend sent.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs start`.

- **First key.** Open the game and type the first letter that is lit. Before it the title is there and the phase is `waiting`; after it the phase is `riding`, one letter is ridden and the title is gone.

  ```js
  const page = await open("seed=7");
  const title = page.getByRole("heading", { name: "come true" });
  await expect(title).toBeVisible();
  const { wants, text } = await now();
  expect(text.startsWith("one fine day")).toBe(true);
  await shot("door");
  await press(wants[0]);
  await phase("riding");
  await expect(title).toBeHidden();
  await expect(page.locator("header")).toHaveCSS("opacity", "0");
  expect((await now()).view.ground).toBe(1);
  await shot("riding");
  ```

- **From the site.** Open the typing view and choose `come true` in the header. The address is `/game` and the door opens.

  ```js
  const page = await open("seed=7");
  await page.goto(new URL("/", page.url()).href);
  await page.getByRole("link", { name: "come true" }).click();
  await expect(page).toHaveURL(/\/game$/);
  await phase("waiting");
  await expect(page.getByRole("heading", { name: "come true" })).toBeVisible();
  await shot("arrived");
  ```

- **Quiet mode.** Choose `the end is behind you`. It says `nobody is behind you`, also after a reload, and half a minute without a key costs nothing.

  ```js
  const page = await open("seed=7");
  const quiet = page.getByTestId("game-quiet");
  await expect(quiet).toHaveText("the end is behind you");
  await quiet.click();
  await expect(quiet).toHaveText("nobody is behind you");
  await page.reload();
  await phase("waiting");
  await expect(quiet).toHaveText("nobody is behind you");
  await ride(({ view }) => view.ground > 60);
  await page.waitForTimeout(30_000);
  const { view } = await now();
  note("danger after 30 seconds without a key", view.danger);
  expect(view.danger).toBe(0);
  expect(view.over).toBe("");
  expect(view.hat).toBe(true);
  await shot("nobody-behind");
  ```

- **Spines.** Point at the first spine and choose it. Its hint is shown, it is marked as disabled, and no other ride begins.

  ```js
  const page = await open("seed=7");
  const before = await now();
  const spines = page.locator('[data-testid^="spine-"]');
  await expect(spines).toHaveCount(10);
  const first = spines.first();
  await expect(first).toHaveAttribute("aria-disabled", "true");
  const hint = (await first.getAttribute("aria-label")).split("A hint: ")[1];
  await first.hover();
  await expect(page.getByRole("navigation", { name: "Come True" })).toContainText(hint);
  await shot("hint");
  await first.click({ force: true });
  expect((await now()).text).toBe(before.text);
  expect((await now()).phase).toBe("waiting");
  ```

- **Less motion.** Open it with the system asking for less motion, and ride. Everything still works. What it looks like is for `film.mjs --calm`, and how much it flashes is in `measure.mjs`.

  ```js
  await open("seed=7", { calm: true });
  await shot("door");
  await ride(({ view }) => view.ground > 40);
  await shot("riding");
  ```

## Gotchas

- The page is not ready when it answers. Bodies are fetched and shaders are built first, so wait for `data-phase="waiting"`.
- The link in the header has no `testMode`. The test handle is not there after following it, so read the page and not `now()`.
- Quiet mode begins a new ride at once.
- With `?seed=` the ride that was chosen on the last page is not offered. Leave it out to check that.
