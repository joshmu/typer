# The front door

The page asks who rides, in letters that can be typed before there is any picture. Then the world comes up behind them, and whoever was named walks to the road. A book, other ways to ride, quiet mode and sound are on a shelf at the edge.

## Sub-features

- `start-door` asks for a name, with no start button.
- `start-early` takes the name while the picture is still coming.
- `start-key` begins the ride with the first right letter, and puts the site's header away.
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

- **A name before the picture.** Open the page as somebody who has never been here and type `toll` as soon as it asks. The answer is there at once, the picture is not, and when it comes Toll is the one who rides.

  ```js
  const page = await open("", { door: false });
  await phase("choosing");
  const shell = page.getByTestId("game-shell");
  await expect(page.getByTestId("game-ask")).toContainText("Type a name.");
  await shot("asks");
  await page.keyboard.type("toll", { delay: 80 });
  await expect(page.getByTestId("game-ask")).toContainText(/on the way|carry the bell/);
  note("the picture when the name was typed", await shell.getAttribute("data-picture"));
  await shot("named");
  await phase("waiting");
  await page.waitForFunction(() => window.__comeTrue);
  expect((await now()).view.hero.id).toBe("machine");
  await shot("rides");
  ```

- **First key.** Type the first letter that is lit. Before it the phase is `waiting`; after it the phase is `riding`, one letter is ridden and the header is gone.

  ```js
  const page = await open("seed=7");
  const { wants } = await now();
  await shot("door");
  await press(wants[0]);
  await phase("riding");
  await expect(page.locator("header")).toHaveCSS("opacity", "0");
  expect((await now()).view.ground).toBe(1);
  await shot("riding");
  ```

- **From the site.** Open the typing view and choose `come true` in the header. The address is `/game`, and it asks who rides.

  ```js
  const page = await open("seed=7");
  await page.goto(new URL("/", page.url()).href);
  await page.getByRole("link", { name: "come true" }).click();
  await expect(page).toHaveURL(/\/game$/);
  await phase("choosing");
  await expect(page.getByTestId("game-ask")).toBeVisible();
  await shot("arrived");
  ```

- **Quiet mode.** Choose `the end is behind you`. It says `nobody is behind you`, also after a reload, and half a minute without a key costs nothing.

  ```js
  const page = await open("");
  const quiet = page.getByTestId("game-quiet");
  await expect(quiet).toHaveText("the end is behind you");
  await quiet.click();
  await expect(quiet).toHaveText("nobody is behind you");
  await page.reload();
  await phase("choosing");
  await page.waitForFunction(() => window.__comeTrue);
  await expect(quiet).toHaveText("nobody is behind you");
  await press("Enter");
  await phase("waiting");
  await ride(({ view }) => view.ground > 60);
  await page.waitForTimeout(30_000);
  const { view } = await now();
  note("danger after 30 seconds without a key", view.danger);
  expect(view.danger).toBe(0);
  expect(view.over).toBe("");
  expect(view.hat).toBe(true);
  await shot("nobody-behind");
  ```

- **Spines.** Open `other ways` and point at the first spine. Its hint is shown, it is marked as disabled, and choosing it begins no other ride.

  ```js
  const page = await open("");
  const ways = page.getByTestId("game-ways");
  await ways.click();
  await expect(ways).toHaveAttribute("aria-expanded", "true");
  const spines = page.locator('[data-testid^="spine-"]');
  const first = spines.first();
  await expect(first).toHaveAttribute("aria-disabled", "true");
  const hint = (await first.getAttribute("aria-label")).split("A hint: ")[1];
  note("spines", await spines.count());
  await first.hover();
  await expect(page.getByRole("navigation", { name: "Come True" })).toContainText(hint);
  await shot("hint");
  const before = (await now()).text;
  await first.click({ force: true });
  expect((await now()).text).toBe(before);
  expect((await now()).phase).toBe("choosing");
  ```

- **Less motion.** Open it with the system asking for less motion, and ride. Everything still works. What it looks like is for `film.mjs --calm`, and how much it flashes is in `measure.mjs`.

  ```js
  await open("seed=7", { calm: true });
  await shot("door");
  await ride(({ view }) => view.ground > 40);
  await shot("riding");
  ```

## Gotchas

- The page answers long before the picture is there. `data-phase="choosing"` says that a name can be typed, `data-picture="here"` that there is something to see. The test handle only comes with the picture.
- With `?seed=` nobody is asked, and the ride that was chosen on the last page is not offered.
- The link in the header has no `testMode`. The test handle is not there after following it, so read the page and not `now()`.
- Quiet mode lays a new ride at once and asks again.
