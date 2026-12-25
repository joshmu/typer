# Recorded sounds are there

Come True's recorded sounds are not in git and not in the build. They lie in a store, and the site passes `/sounds/` on to it. If one is missing the game goes on with a sound that it makes itself, so nobody would notice.

## Sub-features

- `sounds-there` has every file that this commit's game can ask for, as sound and whole.

## How to get to it (user POV)

- Ride with the sound on, through every place.

## Driving it with drive.mjs

Preconditions:

- The checkout is of the commit that is live: the step reads the names of the files from it.

Run with `.claude/skills/verify-typer-site/scripts/drive.mjs .claude/skills/verify-typer-release/features/sounds.md --url https://typer.joshmu.dev`. Before a merge, run it against a local build: that passes `/sounds/` on to the same store.

- **Every file.** Ask for each file in `packs.json` at the site's own address. Each answers 200 with audio, as long as the index says, and its content has the hash that is in its name.

  ```js
  const { createHash } = await import("node:crypto");
  const index = JSON.parse(await source("src/lib/game/sound/packs.json"));
  const files = Object.values(index).flat();
  const wrong = [];
  let bytes = 0;
  for (const { file } of files) {
    const answer = await page.request.get(`/sounds/${file}`);
    const type = answer.headers()["content-type"] ?? "";
    const body = await answer.body();
    const hash = createHash("sha256").update(body).digest("hex");
    bytes += body.length;
    const isRight = answer.status() === 200 && type.startsWith("audio/") && file.includes(`.${hash.slice(0, 10)}.`);
    if (!isRight) wrong.push(`${file}: ${answer.status()} ${type}, ${body.length} bytes`);
  }
  note("files", { asked: files.length, megabytes: (bytes / 1e6).toFixed(1), wrong });
  expect(files.length).toBeGreaterThan(0);
  expect(wrong).toEqual([]);
  ```

## Gotchas

- A host can answer 200 with a page for a file that isn't there. That is why the step looks at the type and the content too.
- The files are kept for four hours, the host's default. Nothing depends on more: their names change with their content.
- This proves that the files are there, not that anybody hears them. `verify-typer-game` listens inside the page.
