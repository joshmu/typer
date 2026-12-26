/** The very first visit: a new browser, and no shader that it has seen before. */
import { randomInt } from "node:crypto";
import { gameAt, openPage, waitForPhase, within } from "./browser.mjs";
import { Hands, typeUntil } from "./hands.mjs";
import { LIMITS } from "./limits.mjs";

const LAUNCHES = 5;
/** Seconds of riding that are watched once a letter can be typed. */
const WATCHED = 20;
const WPM = 70;
/** Who is typed at the question, and what it answers. */
const NAME = "toll";
const NAME_TAKEN = /on the way|carry the bell/;
/** After this many seconds a launch has hung, and that is a failure. */
const HUNG = 60;

/**
 * The system keeps compiled shaders for every browser on the machine. Emptying
 * that would touch other people's work, so each launch gets shaders that nobody
 * has compiled: a number of its own in every one, in a line that does nothing.
 */
function install({ number, stall }) {
	const { createShader, shaderSource } = WebGL2RenderingContext.prototype;
	// Remembered, because asking the browser for it waits until the card has done
	// all it was given: up to a second, and a stall that only this script makes.
	const types = new WeakMap();
	WebGL2RenderingContext.prototype.createShader = function (type) {
		const shader = createShader.call(this, type);
		if (shader) types.set(shader, type);
		return shader;
	};
	WebGL2RenderingContext.prototype.shaderSource = function (shader, text) {
		const end = text.lastIndexOf("}");
		const isVertex = types.get(shader) === this.VERTEX_SHADER;
		const line = isVertex
			? `if ( gl_VertexID == ${number} ) gl_Position.x += ${number}.0;\n`
			: `if ( gl_FragCoord.x == ${number}.5 ) discard;\n`;
		const own = text.slice(0, end) + line + text.slice(end);
		return shaderSource.call(this, shader, own);
	};

	const seen = { asks: null, ready: null, stalls: [] };
	window.__cold = seen;
	let last = performance.now();
	const watch = () => {
		const now = performance.now();
		if (seen.ready !== null && now - last > stall) {
			seen.stalls.push([last, now - last]);
		}
		const shell = document.querySelector('[data-testid="game-shell"]');
		const { phase, picture } = shell?.dataset ?? {};
		if (seen.asks === null && phase === "choosing") seen.asks = now;
		if (seen.ready === null && picture === "here" && phase === "waiting") {
			seen.ready = now;
		}
		last = now;
		requestAnimationFrame(watch);
	};
	requestAnimationFrame(watch);
}

async function visit({ url }, opened) {
	const { page } = opened;
	const stall = LIMITS.cold.stallMs;
	await page.addInitScript(install, { number: randomInt(1e5, 8e6), stall });
	await page.goto(gameAt(url, "seed=7&choose"), { waitUntil: "commit" });
	await waitForPhase(page, "choosing");
	// The name is typed at once, over a picture that isn't there yet.
	await page.keyboard.type(NAME, { delay: 60 });
	const ask = page.getByTestId("game-ask");
	await ask.filter({ hasText: NAME_TAKEN }).waitFor();
	await waitForPhase(page, "waiting");
	await page.waitForFunction(() => window.__comeTrue);
	// It is only ready when a real key is answered.
	const hands = new Hands({ wpm: WPM, seed: 7 });
	const until = Date.now() + WATCHED * 1000;
	const now = await typeUntil(page, hands, () => Date.now() > until);
	const { asks, ready, stalls } = await page.evaluate(() => window.__cold);
	return {
		asks: asks / 1000,
		ready: ready / 1000,
		stalls,
		letters: now.view.ground,
	};
}

/** Where a page is that didn't get there: stuck at its door, or only slow. */
async function reached(page) {
	const look = () => {
		const shell = document.querySelector('[data-testid="game-shell"]');
		const { phase, picture } = shell?.dataset ?? {};
		const letters = window.__comeTrue?.inspect().view.ground ?? 0;
		return `phase ${phase}, picture ${picture}, ${letters} letters typed`;
	};
	return within(5, page.evaluate(look)).catch(() => "the page doesn't answer");
}

/** One launch, or `{ hung: true }`. */
async function launch(build) {
	const opened = await openPage({ scale: 2 });
	const visited = visit(build, opened);
	// whatever is still waiting when the browser closes has nothing to say
	visited.catch(() => {});
	try {
		const how = await within(HUNG, visited);
		return how.letters ? how : { hung: true };
	} catch (error) {
		const where = await reached(opened.page);
		console.error(`${error.message.split("\n")[0]} (${where})`);
		return { hung: true };
	} finally {
		await opened.close();
	}
}

/** Every launch of every build, taking turns. */
async function launches(builds) {
	const all = builds.map(() => []);
	for (let i = 0; i < LAUNCHES; i++) {
		for (const [which, build] of builds.entries()) {
			all[which].push(await launch(build));
		}
	}
	return all.map((visits) => {
		const well = visits.filter(({ hung }) => !hung);
		const stalls = well.flatMap(({ stalls }) => stalls);
		return {
			hung: visits.length - well.length,
			asks: well.map(({ asks }) => asks).toSorted((a, b) => a - b),
			ready: well.map(({ ready }) => ready).toSorted((a, b) => a - b),
			stalls: stalls.length,
			longest: Math.max(0, ...stalls.map(([, ms]) => ms)),
		};
	});
}

/** `doubt` says why a time can't be settled, asked once it is all over. */
export async function judgeCold({ server, beside, doubt }) {
	const builds = [server, ...(beside ? [beside] : [])];
	const [own, other] = await launches(builds);
	const doubts = doubt();
	const { asksSeconds, readySeconds, stallMs } = LIMITS.cold;
	const verdict = (holds) => {
		if (own.hung) return "fails";
		if (doubts.length) return "not settled";
		return holds ? "holds" : "fails";
	};
	const hung = `${own.hung} of ${LAUNCHES} launches hung`;
	/** The slowest launch against a limit, in seconds. */
	const slowest = (id, what, seconds, pick) => {
		const worst = pick(own).at(-1) ?? Number.POSITIVE_INFINITY;
		const told = (visits) =>
			pick(visits)
				.map((each) => each.toFixed(2))
				.join(", ");
		return {
			id,
			what,
			limit: `${seconds} s`,
			value: own.hung < LAUNCHES ? `${worst.toFixed(2)} s` : "never",
			verdict: verdict(worst < seconds),
			at: [],
			note: [
				hung,
				told(own) && `each: ${told(own)}`,
				other && `${beside.name}: ${told(other)}`,
				...doubts,
			]
				.filter(Boolean)
				.join("; "),
		};
	};
	return [
		slowest(
			"cold-asks",
			"a first visit takes a name",
			asksSeconds,
			({ asks }) => asks,
		),
		slowest(
			"cold-ready",
			"and rides, with no shader ready",
			readySeconds,
			({ ready }) => ready,
		),
		{
			id: "cold-stalls",
			what: `and nothing stalls in the ${WATCHED} s after that`,
			limit: `0 over ${stallMs} ms`,
			value: own.ready.length
				? `${own.stalls}, longest ${Math.round(own.longest)} ms`
				: "never",
			verdict: verdict(own.stalls === 0),
			at: [],
			note: [
				hung,
				other &&
					`${beside.name}: ${other.stalls}, longest ${Math.round(other.longest)} ms`,
				...doubts,
			]
				.filter(Boolean)
				.join("; "),
		},
	];
}
