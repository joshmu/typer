# Forks

At the end of a stretch the road divides. Each way has a word of its own (_climb the shrine_, _dive after the boar_) and a sign for what lies there. The first letter decides, and the way leads to a place.

## Sub-features

- `fork-ways` offers two or three ways that begin with different letters.
- `fork-goes` takes the way whose word is typed, by the move that it names.
- `fork-arrives` comes to a place, and says its name.

## How to get to it (user POV)

- Ride on after page one. The first fork comes after about 800 letters on a first ride, and after 480 later.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs forks`. Each ride to the fork takes two minutes.

- **Both ways.** Ride to the first fork twice, and take the first way once and the last way once. Both end in a new place that the page names, and the sentences say different things.

  ```js
  const went = {};
  for (const which of ["first", "last"]) {
    const page = await open("seed=7", { runs: 6, quiet: true });
    let road = "";
    const fork = await ride((now) => {
      const isFork = now.options.length > 1 && now.options.every((way) => way.includes(" "));
      road = now.text || road;
      return isFork;
    });
    note(`ways, ${which}`, fork.options);
    expect(new Set(fork.options.map(([letter]) => letter)).size).toBe(fork.options.length);
    await shot(`fork-${which}`);
    const way = fork.options.at(which === "first" ? 0 : -1);
    for (const letter of way) await press(letter);
    await page.waitForTimeout(900);
    await shot(`going-${which}`);
    const { view, sentence } = await ride(({ view }) => view.over || view.place !== fork.view.place);
    expect(view.over).toBe("");
    expect(sentence.join(" ")).toContain(way);
    went[which] = { way, place: view.place };
    await expect(page.getByTestId("game-notice")).toBeVisible();
    await shot(`arrived-${which}`);
  }
  note("where they led", went);
  expect(went.first.way).not.toBe(went.last.way);
  ```

## Gotchas

- Both ways can lead to the same place. What differs then is what waits there.
- The notice with the place's name stands for a few seconds and waits its turn behind others.
