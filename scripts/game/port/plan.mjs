/**
 * Where every file of the draft goes. port.mjs reads this and refuses to run
 * while a file of the draft has no place in it, so nothing is forgotten.
 *
 * A file is one of three things. Most are **made**: port.mjs writes them, from
 * the draft, whenever something here asks for them, and nobody edits them. Some
 * are taken **by hand**, because people will change them. The rest is **left
 * out**, with the reason.
 */

/** Where the game is. */
export const HOME = "src/lib/game";
export const MADE = `${HOME}/made`;

/** Folders of the draft, and what they are called here. The longest that fits. */
export const FOLDERS = {
	biomes: "places",
	core: "rules",
	heavy: "bodies",
	physics: "physics",
	road: "road",
	rogue: "rogue",
	sound: "sound",
	stage: "stage",
};

/** Files that are called something else here. */
export const RENAMED = {
	"paths.ts": "rules/paths.ts",
};

/**
 * Taken by hand already, and what stands in for each. The commit that took one
 * says what was changed in it. When its source moves on, port.mjs says so, and
 * `--diff` shows how.
 */
export const BY_HAND = {
	"contract.ts": "contract.ts",
	"../../deep/contract.ts": "contract.ts",
	"../../core/util.ts": "util.ts",
	"../../core/font.json": "road/letters.ts",
	"road/glyphs.ts": "road/glyphs.ts",
	"stage/names.ts": "choosing/names.ts",
	"heavy/own.ts": "scene/creatures.ts",
	"heavy/people/index.ts": "scene/people.ts",
	"road/road.ts": "scene/layers.ts",
	"stage/cast.ts": "scene/cast.ts",
	"stage/making.ts": "scene/shapes/making.ts",
	"stage/maker.ts": "scene/shapes/maker.ts",
	"stage/riders.ts": "scene/riders.ts",
	"stage/workshop.ts": "scene/shapes/workshop.ts",
	"stage/main.ts": "scene/world.ts",
	"stage/sample.ts": "testing/letters-seen.ts",
};

/**
 * Made for now, and to be taken by hand because people will change them. In the
 * order they can be taken: a part needs only the ones before it. To take a file,
 * move it out of made/ into the folder named here, put it in BY_HAND, and leave
 * it doing exactly what it did until its tests are there.
 *
 * A pattern is a file, or a folder with a slash at its end. The first part that
 * fits a file has it. `port.mjs --map` prints them with their sizes.
 */
export const TO_TAKE = [
	{
		part: "rules",
		to: "ride/",
		files: [
			"core/rnd.ts",
			"core/content.ts",
			"paths.ts",
			"core/world.ts",
			"core/game.ts",
			"core/heroes.ts",
			"core/quirks.ts",
			"core/pace.ts",
			"core/going.ts",
			"core/deal.ts",
			"core/upgrades.ts",
			"core/scenes.ts",
			"core/teach.ts",
			"core/layer.ts",
			"core/roads.ts",
			"core/lanes.ts",
			"core/ride.ts",
		],
	},
	{
		part: "text",
		to: "ride/",
		files: ["core/voice.ts", "core/clauses.ts", "core/tell.ts"],
	},
	{
		part: "roguelike",
		to: "ride/run/",
		files: [
			"rogue/types.ts",
			"rogue/tiers.ts",
			"rogue/sides.ts",
			"rogue/heroes.ts",
			"rogue/map.ts",
			"rogue/finds.ts",
			"rogue/build.ts",
			"rogue/run.ts",
			"rogue/glance.ts",
			"rogue/legacy.ts",
			"rogue/layer.ts",
		],
	},
	{
		part: "stand-in typists and tests of the rules",
		to: "../../../scripts/game/",
		files: [
			"core/people.ts",
			"core/play.ts",
			"core/tens.ts",
			"core/core.test.ts",
			"core/ways.test.ts",
		],
	},
	{
		part: "road",
		to: "scene/road/",
		files: [
			"stage/track.ts",
			"stage/blocks.ts",
			"stage/fly.ts",
			"stage/tear.ts",
			"stage/strip.ts",
			"stage/ways.ts",
			"stage/doors.ts",
			"stage/trail.ts",
		],
	},
	{
		part: "camera",
		to: "scene/camera/",
		files: ["stage/camera.ts", "stage/shots.ts"],
	},
	{
		part: "stage",
		to: "scene/",
		files: ["stage/brain.ts", "stage/real.ts", "stage/stage.ts"],
	},
	{
		part: "country and light",
		to: "scene/country/",
		files: [
			"stage/look.ts",
			"stage/places.ts",
			"stage/lamp.ts",
			"stage/flavours/index.ts",
			"stage/flavours/types.ts",
			"stage/country.ts",
			"stage/early.ts",
			"stage/send.ts",
			"road/smooth.ts",
		],
	},
	{
		part: "sound",
		to: "sound/",
		files: ["sound/score.ts", "sound/engine.ts", "sound/switch.ts"],
	},
	{
		part: "page",
		to: "../../components/game/",
		files: [
			"stage/who.ts",
			"stage/first.ts",
			"stage/choose.ts",
			"stage/bag.ts",
		],
	},
];

/** Not wanted here, and why. A name that ends in a slash is a whole folder. */
export const LEFT_OUT = {
	// earlier bodies, roads and pages that something replaced
	"cast-all/": "the storybook bodies and the files they were fetched from",
	"road/before.ts": "an earlier road",
	"road/bits.ts": "stage/bits.ts does this",
	"road/letters.ts": "compares ways to draw a letter",
	"road/compare.ts": "compares two roads",
	"road/main.ts": "the page of an earlier road",
	"road/scene.ts": "the scene of an earlier road",
	"road/world.ts": "stage/country.ts does this",
	// tried and not chosen
	"heavy/people/climber.ts": "a rider who isn't one of the ten",
	"heavy/people/drafts.ts": "riders who aren't among the ten",
	"heavy/people/judge.ts": "a rider who isn't one of the ten",
	"heavy/people/keeper.ts": "a rider who isn't one of the ten",
	"heavy/people/post.ts": "a rider who isn't one of the ten",
	// lists that are kept by hand here
	"heavy/heroes/index.ts": "scene/riders.ts has them",
	// tools of the draft, which this repo has its own of
	"core/gauge.ts": "measures the text; bring it back as a script if needed",
	"core/measure.ts": "scripts/game/balance.ts does this",
	"core/pages.ts": "scripts/game/play.ts does this",
	"heavy/index.ts": "for the viewer",
	"heavy/viewer.config.ts": "builds the viewer",
	"heavy/viewer.ts": "looks at one body by itself",
	"road/vite.config.ts": "builds a page",
	"rogue/mind.ts": "a typist for the draft's own measurements",
	"rogue/real.ts": "scripts/game/play.ts does this",
	"sound/hands.ts": "types for recordings of the sound",
	"sound/render.ts": "records the sound",
	"sound/sounds.ts": "sound/packs.json has it, with the names of our files",
	"sound/switch.ts": "the site has a switch",
	"stage/feet.gen.ts": "measures the storybook bodies",
	"stage/handle.ts": "testing/handle.ts does this",
	"stage/recorder.ts": "the page's own recorder does this",
	"stage/rides.ts": "types whole rides without a picture",
	"stage/vite.config.ts": "builds a page",
};

/**
 * Small changes that only this repo needs. Each has to fit exactly once, or the
 * run stops: then the draft has changed under it, and somebody has to look.
 * Keys are files of the draft.
 */
export const EDITS = {
	"stage/early.ts": [
		// and there each of these would hold up the page until its shader is made,
		// so they are waited for all together
		[
			"let done = false; void all.then(() => { done = true; });",
			'if (!r.extensions.has("KHR_parallel_shader_compile")) return all; let done = false; void all.then(() => { done = true; });',
		],
	],
	"stage/send.ts": [
		// and there a frame isn't over after twelve milliseconds: whoever draws
		// says when the next piece may come
		[
			"const frame = () => new Promise<void>((f) => setTimeout(f, 12));",
			"let frame = () => new Promise<void>((f) => setTimeout(f, 12)); export const paceBy = (next: () => Promise<void>) => { frame = next; };",
		],
		// without a graphics card each of these waits a second for its shader, and
		// the page has keys to answer in between
		[
			"if (m) asked.add(m); }); for (const m of asked) {",
			'if (m) asked.add(m); }); const isSlow = !r.extensions.has("KHR_parallel_shader_compile"); for (const m of asked) { if (isSlow) await frame();',
		],
	],
	"biomes/forms.ts": [
		// it says so in the console each time that there is nothing to do
		[
			"const n = g.toNonIndexed();",
			"const n = g.index ? g.toNonIndexed() : g.clone();",
		],
	],
	"stage/choose.ts": [
		// Enter is whoever went last time
		[
			'"Or press Enter, and be Vellum."',
			'"Or press Enter, and be " + n.usual.name + "."',
		],
		// one who can't come keeps nobody else away
		[".then(() => all[i]())", ".then(() => all[i](), () => {})"],
		[
			"await Promise.all(names.open.map(",
			"await Promise.allSettled(names.open.map(",
		],
		[
			"i < who.length; i++) { await want(",
			"i < who.length; i++) try { await want(",
		],
		["await all[i](); } })();", "await all[i](); } catch {} })();"],
		// somebody can leave the page before anybody is chosen
		[
			"private dispose() { for (const f of this.figures) f.who.dispose();",
			"leave() { this.off = 0; this.names.hear.delete(this.show); this.dispose(); } private dispose() { for (const f of this.figures) f.who.dispose();",
		],
	],
};

/**
 * Bodies that the stage asks after by their class, and the question in
 * scene/cast.ts that stands in for it. The class would bring all of their code
 * into the first download, long before anybody meets them.
 */
export const ASKED_AFTER = {
	in: "stage/",
	from: "stage/cast.ts",
	classes: {
		Bridge: "isBridge",
		Editor: "isEditor",
		Hill: "isHill",
		Wolf: "isWolf",
	},
};

/** Words in comments that only make sense where the game is drafted. The names
 * of folders and files change by themselves. */
export const REWORDED = [
	[/, in `src\/[^`]+`/, ""],
	["The demo's `story.ts` and the real game both speak this.", ""],
	["From the road lane, which only had bursts;", ""],
	[" From the road lane, with its one limit taken off:", " It has no limit:"],
	["All from the road lane's kit, so", "All from one kit, so"],
	[" From the staging lane, made endless.", " It has no end."],
	["The field is still the road lane's; the", "The"],
	[/\s*`node cold\.mjs one` is .*/, ""],
	[" and the room under the shaft are", " and a room under it are"],
	// notes that stay with the draft
	[/\s*\(`briefs\/[^`]+`\)/, ""],
	["; see RECIPE.md.", "."],
	["; PATHS.md is the same thing in words.", "."],
	[": see numbers.md.", "."],
	[" ROGUE.md is the same thing in words.", ""],
	[/ TEACH\.md says why each is where it is\./, ""],
	[/ See (?:the table in )?(?:LEAN|PATHS|README)\.md\./, ""],
	[" README.md says how to use them.", ""],
	[/ What each number means is in `[^`]*LIGHT\.md`\./, ""],
	[/ What each does to the share of runs won is in `[^`]*numbers\.md`\./, ""],
	[/ What pictures and sound do with each event is in `[^`]*CORE\.md`\./, ""],
	[/ See `[^`]*SEAM\.md` for the names, `LIST\.md` for what there is\./, ""],
	["A's side of the seam (`SEAM.md`): everything", "Everything"],
	[/`foley2`/g, "`foley/`"],
	[" if the owner wants it", ""],
	[" with `boxes_tmp.mjs`", ""],
];
