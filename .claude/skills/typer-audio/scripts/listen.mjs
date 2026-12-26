#!/usr/bin/env node
/**
 * One blind listen, by a model that can hear. It costs money.
 *
 *   listen.mjs <sound or film> <question file> --most <US dollars> [--model id]
 *
 * It goes through OpenRouter (https://openrouter.ai), which needs a key in
 * OPENROUTER_API_KEY, and `ffmpeg` on this machine. `--most` is what the owner
 * of that key has allowed for this one call: the script works out the worst that
 * the call can cost, and doesn't ask when that is more. The key is never
 * printed. The file's name and whatever is written in it stay here; only its
 * sound is sent, and the question.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const API = "https://openrouter.ai/api/v1";
const USAGE =
	"listen.mjs <sound or film> <question file> --most <US dollars>, with OPENROUTER_API_KEY set";
const MOST_OUT = 6000;
/** What a second of sound counts as, and the most that a question does. */
const TOKENS_A_SECOND = 32;
const TOKENS_A_QUESTION = 3000;

/** The sound alone, as an mp3 without a word in it about where it is from. */
function soundOf(file) {
	const mp3 = join(mkdtempSync(join(tmpdir(), "typer-listen-")), "sound.mp3");
	execFileSync("ffmpeg", [
		...["-v", "error", "-y", "-i", file],
		...["-vn", "-map_metadata", "-1", "-ac", "2", "-b:a", "160k", mp3],
	]);
	const seconds = execFileSync("ffprobe", [
		...["-v", "error", "-show_entries", "format=duration"],
		...["-of", "csv=p=0", mp3],
	]);
	return {
		sound: readFileSync(mp3).toString("base64"),
		seconds: Number(seconds.toString()),
	};
}

/** Dollars for a token of each kind. */
async function pricesOf(model) {
	const { data } = await (await fetch(`${API}/models`)).json();
	const entry = data.find(({ id }) => id === model);
	if (!entry?.architecture?.input_modalities?.includes("audio")) {
		throw new Error(`${model} is not on OpenRouter, or can't hear`);
	}
	const { audio, prompt, completion } = entry.pricing;
	const [heard, said] = [Number(audio ?? prompt), Number(completion)];
	if (!(heard >= 0 && said >= 0)) throw new Error(`${model} has no price`);
	return { heard, said };
}

async function main() {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: {
			most: { type: "string" },
			model: { type: "string", default: "google/gemini-3.1-pro-preview" },
		},
	});
	const [file, ask] = positionals;
	const most = Number(values.most);
	const key = process.env.OPENROUTER_API_KEY;
	if (!file || !ask || !(most > 0) || !key) throw new Error(USAGE);

	const { sound, seconds } = soundOf(file);
	const { heard, said } = await pricesOf(values.model);
	const tokens = seconds * TOKENS_A_SECOND + TOKENS_A_QUESTION;
	const worst = tokens * heard + MOST_OUT * said;
	if (worst > most) {
		throw new Error(
			`not asked: it could cost $${worst.toFixed(3)}, and $${most} is allowed`,
		);
	}
	const content = [
		{ type: "text", text: readFileSync(ask, "utf8") },
		{ type: "input_audio", input_audio: { data: sound, format: "mp3" } },
	];
	const reply = await fetch(`${API}/chat/completions`, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${key}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			model: values.model,
			max_tokens: MOST_OUT,
			usage: { include: true },
			provider: { data_collection: "deny" },
			messages: [{ role: "user", content }],
		}),
	});
	const body = await reply.json();
	if (!reply.ok) {
		throw new Error(`${reply.status}: ${body.error?.message ?? "no reason"}`);
	}
	console.log(body.choices?.[0]?.message?.content ?? "no answer");
	console.log(`\n[$${(body.usage?.cost ?? worst).toFixed(4)}]`);
}

main().catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});
