/** The very first visit: a new browser, and no shader that it has seen before. */
import { randomInt } from "node:crypto";
import { openPage, waitForPhase } from "./browser.mjs";
import { Hands, typeUntil } from "./hands.mjs";
import { LIMITS } from "./limits.mjs";

const LAUNCHES = 5;
/** Seconds of riding that are watched once a letter can be typed. */
const WATCHED = 20;
const WPM = 70;
/** After this many seconds a launch has hung, and that is a failure. */
const HUNG = 60;

/**
 * The system keeps compiled shaders for every browser on the machine. Emptying
 * that would touch other people's work, so each launch gets shaders that nobody
 * has compiled: a number of its own in every one, in a line that does nothing.
 */
function install({ number, stall }) {
	const { shaderSource } = WebGL2RenderingContext.prototype;
	WebGL2RenderingContext.prototype.shaderSource = function (shader, text) {
		const end = text.lastIndexOf("}");
		const isVertex =
			this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER;
		const line = isVertex
			? `if ( gl_VertexID == ${number} ) gl_Position.x += ${number}.0;\n`
			: `if ( gl_FragCoord.x == ${number}.5 ) discard;\n`;
		const own = text.slice(0, end) + line + text.slice(end);
		return shaderSource.call(this, shader, own);
	};

	const seen = { ready: null, stalls: [] };
	window.__cold = seen;
	let last = performance.now();
	const watch = () => {
		const now = performance.now();
		if (seen.ready !== null && now - last > stall) {
			seen.stalls.push([last, now - last]);
		}
		if (seen.ready === null) {
			const shell = document.querySelector('[data-testid="game-shell"]');
			if (shell?.dataset.phase === "waiting") seen.ready = now;
		}
		last = now;
		requestAnimationFrame(watch);
	};
	requestAnimationFrame(watch);
}

/** Null when it takes longer than that. The page may be stuck and never say. */
function within(seconds, work) {
	let timer;
	const late = new Promise((done) => {
		timer = setTimeout(() => done(null), seconds * 1000);
	});
	return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

async function visit({ url }, opened) {
	const { page } = opened;
	const stall = LIMITS.cold.stallMs;
	await page.addInitScript(install, { number: randomInt(1e5, 8e6), stall });
	await page.goto(`${url}/game?testMode=1&seed=7`);
	await waitForPhase(page, "waiting");
	await page.waitForFunction(() => window.__comeTrue);
	// It is only ready when a real key is answered.
	const hands = new Hands({ wpm: WPM, seed: 7 });
	const until = Date.now() + WATCHED * 1000;
	const now = await typeUntil(page, hands, () => Date.now() > until);
	const { ready, stalls } = await page.evaluate(() => window.__cold);
	return { ready: ready / 1000, stalls, letters: now.view.ground };
}

/** One launch, or `{ hung: true }`. */
async function launch(build) {
	const opened = await openPage({ scale: 2 });
	// Whatever is still waiting when the browser closes has nothing to say.
	const visited = visit(build, opened).catch((error) => ({ error }));
	const result = await within(HUNG, visited);
	const how = result ?? { hung: true };
	await within(10, opened.close());
	if (how.error) throw how.error;
	return how.hung || !how.letters ? { hung: true } : how;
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
	const { readySeconds, stallMs } = LIMITS.cold;
	const slowest = (visits) => visits.ready.at(-1) ?? Number.POSITIVE_INFINITY;
	const told = (visits) =>
		visits.ready.map((seconds) => seconds.toFixed(1)).join(", ");
	const verdict = (holds) => {
		if (own.hung) return "fails";
		if (doubts.length) return "not settled";
		return holds ? "holds" : "fails";
	};
	const hung = `${own.hung} of ${LAUNCHES} launches hung`;
	return [
		{
			id: "cold-ready",
			what: "a first visit can be typed at, with no shader ready",
			limit: `${readySeconds} s`,
			value: own.ready.length ? `${slowest(own).toFixed(1)} s` : "never",
			verdict: verdict(slowest(own) < readySeconds),
			at: [],
			note: [
				hung,
				own.ready.length > 0 && `each: ${told(own)}`,
				other && `${beside.name}: ${told(other)}`,
				...doubts,
			]
				.filter(Boolean)
				.join("; "),
		},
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
