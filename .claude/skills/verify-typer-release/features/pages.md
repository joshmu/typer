# Every page opens

Each page that the header and the footer lead to opens on the live site, by a click and by its own address, with no error in the browser's console.

## Sub-features

- `pages-click` opens each page from the links on `/`.
- `pages-address` opens each page by its address, as from a bookmark.
- `pages-library` fills the library from Standard Ebooks itself.
- `pages-unknown` says so when there is no such page.
- `pages-gone` answers 404 for code that isn't there, so that nothing keeps a page in its place.

## How to get to it (user POV)

- Open <https://typer.joshmu.dev> and choose a link in the header or the footer.
- Open an address such as <https://typer.joshmu.dev/settings> directly.

## Driving it with drive.mjs

Preconditions:

- `live.mjs` says `"live": true`, or the proof is of some other commit.

Run with `.claude/skills/verify-typer-site/scripts/drive.mjs .claude/skills/verify-typer-release/features/pages.md --url https://typer.joshmu.dev`. A step fails by itself if the console has an error.

- **By click.** From `/`, choose each link in the header and the footer in turn. Each page shows content of its own under its own heading, and the browser's address is that page's.

  ```js
  await page.goto("/");
  const links = page.locator('header a[href^="/"], footer a[href^="/"]');
  await expect(links.first()).toBeVisible();
  const paths = [...new Set(await links.evaluateAll((all) => all.map((a) => a.getAttribute("href"))))];
  note("pages", paths);
  const headings = { "/library": "Library", "/settings": "Settings", "/about": "About Typer" };
  const seen = {};
  for (const path of paths) {
    await page.goto("/");
    await page.locator(`:is(header, footer) a[href="${path}"]`).last().click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    const content = page.locator("#root > div > header + :not(footer)");
    await expect(content).toBeVisible();
    await expect(content).not.toBeEmpty();
    await page.waitForLoadState("networkidle");
    if (path === "/") await expect(page.getByTestId("typing-test")).toBeVisible();
    if (headings[path]) await expect(page.getByRole("heading", { name: headings[path], exact: true })).toBeVisible();
    seen[path] = await content.innerText();
    await shot(path === "/" ? "home" : path);
  }
  expect(new Set(Object.values(seen)).size).toBe(paths.length);
  ```

- **By address.** Open each of the same pages by its address. The page shows the same content.

  ```js
  await page.goto("/");
  const links = page.locator('header a[href^="/"], footer a[href^="/"]');
  await expect(links.first()).toBeVisible();
  const paths = [...new Set(await links.evaluateAll((all) => all.map((a) => a.getAttribute("href"))))];
  const headings = { "/library": "Library", "/settings": "Settings", "/about": "About Typer" };
  for (const path of paths) {
    const answer = await page.goto(path);
    expect(answer.status()).toBe(200);
    const content = page.locator("#root > div > header + :not(footer)");
    await expect(content).toBeVisible();
    await expect(content).not.toBeEmpty();
    if (path === "/") await expect(page.getByTestId("typing-test")).toBeVisible();
    if (headings[path]) await expect(page.getByRole("heading", { name: headings[path], exact: true })).toBeVisible();
    await page.waitForLoadState("networkidle");
  }
  ```

- **Library.** Open the library and one book. The books come from standardebooks.org, not from a stub, and the book has chapters.

  ```js
  await page.goto("/library");
  const search = page.getByRole("searchbox", { name: "Search books" });
  await search.fill("pride and prejudice");
  await page.getByText("Pride and Prejudice").first().click();
  await expect(page.getByRole("dialog")).toContainText("Jane Austen");
  await expect(page.getByRole("button", { name: /start reading/i })).toBeVisible();
  await shot("book");
  ```

- **Unknown page.** Open an address that doesn't exist. The page says so and leads back to typing.

  ```js
  await page.goto("/no/such-page");
  await expect(page.getByRole("heading", { name: "There's no page here" })).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Start typing" }).click();
  await expect(page.getByTestId("typing-test")).toBeFocused();
  ```

- **Code that is gone.** Ask for a file under `/assets/` that no build ever made. The host says 404, and doesn't answer with the home page.

  ```js
  const answer = await page.request.get("/assets/gone-00000000.js");
  note("answer", { status: answer.status(), type: answer.headers()["content-type"] });
  expect(answer.status()).toBe(404);
  ```

## Gotchas

- `#root > div > header + :not(footer)` is a page's content. A page whose code didn't load has none, and the header is followed by the footer.
- Every address outside `/assets/` answers 200 with the same page. An answer of 200 proves nothing: look at what the page shows.
- A tab that was open during a deploy asks for files that are gone and gets a 404. It then reloads once, at the address asked for. These steps start fresh and don't meet it; `e2e/stale-tab.spec.ts` does.
- The Library step needs standardebooks.org. If it fails, look there before blaming the release.
