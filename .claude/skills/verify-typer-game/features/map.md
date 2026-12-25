# The map

While the ride waits, the page shows where I am: the stops of this ride, the ways between them, and what the signs say of those that can be read from here. A screen reader is told the same in words.

## Sub-features

- `map-here` marks the stop I am at.
- `map-ahead` tells what can still be reached from what can't.
- `map-moves` moves on when I have taken a fork.
- `map-said` is one sentence for whoever can't see it.

## How to get to it (user POV)

- Press Esc in a ride.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs map`.

- **Before and after a fork.** Press Esc at the start and read the map. Ride past the first fork and read it again. What it says has changed, and it names where I am.

  ```js
  const page = await open("seed=7", { runs: 6, quiet: true });
  await ride(({ view }) => view.ground > 5);
  const map = page.getByTestId("game-map");
  const read = async (name) => {
    await press("Escape");
    await expect(map).toBeVisible();
    const words = await map.getAttribute("aria-label");
    note(name, words);
    await shot(name);
    await press("Escape");
    await expect(map).toBeHidden();
    return words;
  };
  const first = await read("at-the-start");
  const { view } = await now();
  const there = await ride((later) => later.view.over || later.view.place !== view.place);
  expect(there.view.over).toBe("");
  const later = await read("after-a-fork");
  expect(first.length).toBeGreaterThan(20);
  expect(later).not.toBe(first);
  ```

## Gotchas

- How far ahead the signs can be read depends on the tier.
