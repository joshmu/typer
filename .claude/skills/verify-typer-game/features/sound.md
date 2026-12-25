# Sound

The game has music and effects, some recorded and the rest made in the browser. They follow the site's own sound switch, which is off until somebody turns it on. While the ride waits the music steps back and the place goes on breathing, a long way off.

## Sub-features

- `sound-off` makes no audio at all until it is asked for.
- `sound-on` plays from the first key after it is switched on.
- `sound-key` is the key 0, wherever somebody is. How loud it is, and what of, is in [settings](./settings.md).
- `sound-kept` is still on after a reload, and is the same switch as in the settings.
- `sound-waits` is quieter while the ride waits, and comes back. It is silent as soon as another tab is in front, unless `go on` is set.
- `sound-files` are fetched for the place somebody is in. Without them the game plays what it makes itself.

## How to get to it (user POV)

- Choose `sound off` on the shelf at the front door, or while the ride waits.
- Turn on key sounds in the site's settings.

## Driving it with drive.mjs

Preconditions: the baseline. Run `node .claude/skills/verify-typer-game/scripts/drive.mjs sound`. Nothing is heard on this machine: the browser is muted, and the step listens inside the page.

- **Off by default.** Ride a while without touching the switch. No audio context is ever made.

  ```js
  const page = await open("");
  await page.evaluate(() => {
    window.__made = 0;
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(...how) {
        super(...how);
        window.__made++;
      }
    };
  });
  await expect(page.getByTestId("game-sound")).toHaveText("sound off");
  await press("Enter");
  await phase("waiting");
  await ride(({ view }) => view.ground > 60);
  expect(await page.evaluate(() => window.__made)).toBe(0);
  await shot("silent");
  ```

- **On, waiting, and kept.** Switch it on and ride: something is heard. Press Esc: less is. Look at another tab: nothing is. Come back and go on: it is back. After a reload the switch is still on.

  ```js
  const page = await open("");
  await page.evaluate(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode && !window.__ear) {
        window.__ear = new AnalyserNode(this.context, { fftSize: 2048 });
        connect.call(this, window.__ear);
      }
      return connect.call(this, to, ...rest);
    };
    window.__loudest = async (seconds) => {
      const samples = new Float32Array(2048);
      let most = 0;
      const until = performance.now() + seconds * 1000;
      while (performance.now() < until) {
        window.__ear.getFloatTimeDomainData(samples);
        most = Math.max(most, ...samples.map(Math.abs));
        await new Promise((done) => setTimeout(done, 40));
      }
      return most;
    };
  });
  const sound = page.getByTestId("game-sound");
  await sound.click();
  await expect(sound).toHaveText("sound on");
  await shot("switched-on");
  await sound.blur();
  await press("Enter");
  await phase("waiting");
  await ride(({ view }) => view.ground > 40);
  const state = () => page.evaluate(() => window.__ear.context.state);
  expect(await state()).toBe("running");
  const riding = await page.evaluate(() => window.__loudest(2));
  await press("Escape");
  await page.waitForTimeout(1500);
  expect(await state()).toBe("running");
  const waiting = await page.evaluate(() => window.__loudest(2));
  await shot("waits");
  const look = (away) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event("visibilitychange"));
    }, away);
  await look(true);
  await expect.poll(state).toBe("suspended");
  await look(false);
  await expect.poll(state).toBe("running");
  await press("Escape");
  await press("0");
  await expect.poll(state).toBe("suspended");
  await press("0");
  await expect.poll(state).toBe("running");
  await ride(({ view }) => view.ground > 60);
  const again = await page.evaluate(() => window.__loudest(2));
  note("loudest sample, 0 to 1", { riding, waiting, again });
  expect(riding).toBeGreaterThan(0.01);
  expect(riding).toBeLessThanOrEqual(1);
  expect(waiting).toBeLessThan(riding / 2);
  expect(again).toBeGreaterThan(0.01);
  await page.reload();
  await phase("choosing");
  await expect(sound).toHaveText("sound on");
  await shot("after-a-reload");
  ```

- **No files.** Every recorded sound is refused. The ride sounds all the same, and nothing is asked for again at each key.

  ```js
  allowErrors();
  const page = await open("");
  const wanted = [];
  await page.route("**/sounds/**", (route) => {
    wanted.push(new URL(route.request().url()).pathname);
    return route.fulfill({ status: 404, contentType: "text/plain", body: "gone" });
  });
  await page.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.__played = 0;
    AudioBufferSourceNode.prototype.start = function (...when) {
      window.__played++;
      return start.apply(this, when);
    };
  });
  await page.getByTestId("game-sound").click();
  await page.getByTestId("game-sound").blur();
  await press("Enter");
  await phase("waiting");
  await ride(({ view }) => view.ground > 60);
  const played = await page.evaluate(() => window.__played);
  note("sounds played, files asked for", { played, asked: wanted.length, files: new Set(wanted).size });
  expect(wanted.length).toBeGreaterThan(0);
  expect(wanted.length).toBeLessThan(40);
  expect(played).toBeGreaterThan(60);
  await shot("without-files");
  ```

## Gotchas

- Browsers only allow sound after a key or a click, so there is no music at the front door even when it is on.
- These steps prove that there is sound and that it steps back and stops. Whether it is any good, and whether it fits what happens, needs ears.
