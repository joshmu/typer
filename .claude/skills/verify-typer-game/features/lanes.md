# Lanes

In places the road runs in two or three lanes side by side, each a clause of its own with something on it. Typing on stays in the lane; the first letter of another lane's clause goes over to it. What stands on a lane can do me good or harm, by the same rules as everywhere.

## Sub-features

- `lane-stay` rides straight on for whoever types what is in front.
- `lane-hop` goes over to another lane by its first letter, and the letter counts.
- `lane-shows` has the rider in the other lane in the picture.

## How to get to it (user POV)

- Ride past page one.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs lanes`.

- **Going over.** Ride to the first lanes, and to where a letter would change over. Type it. The rules have him in the other lane, he has moved to the side in the world, and the next letter in the picture is of that lane.

  ```js
  const page = await open("seed=7", { quiet: true });
  const rider = () => page.evaluate(() => window.__comeTrue.bodies().find(({ who }) => who === "rider").at);
  const before = await ride(({ view, wants, options }) => view.lane && wants.length > 1 && !options.length);
  note("letters that would do", before.wants);
  await page.waitForTimeout(800);
  await shot("before");
  const [mine] = before.text;
  const other = before.wants.find((letter) => letter !== mine);
  await press(other);
  const after = await now();
  expect(after.view.hops).toBe(before.view.hops + 1);
  expect(after.view.lane.mine).not.toBe(before.view.lane.mine);
  expect(after.view.ground).toBe(before.view.ground + 1);
  const from = await rider();
  for (let i = 0; i < 6; i++) {
    await press((await now()).wants[0]);
    await page.waitForTimeout(120);
  }
  const to = await rider();
  note("the rider before and after", [from, to]);
  await shot("other-lane");
  const { next } = await page.evaluate(() => window.__comeTrue.sample());
  const { text } = await now();
  expect(next[0].letter).toBe(text.trim()[0]);
  ```

- **Staying.** Ride through all the lanes of the first place without changing over. Nothing is lost by it but what lies on them.

  ```js
  await open("seed=7", { quiet: true });
  await ride(({ view }) => view.lane);
  const { view } = await ride(({ view }) => !view.lane);
  note("changes of lane", view.hops);
  expect(view.over).toBe("");
  await shot("through");
  ```

## Gotchas

- `options` is empty in lanes, because nothing has to be chosen. `wants` has more than one letter where he could change over.
- What a lane costs or gives is in letters of lead. `view.lead` moves with the end too, so it doesn't settle by itself what a lane was worth: the rules are held by the recorded rides.
