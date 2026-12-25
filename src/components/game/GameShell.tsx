import {
	createEffect,
	createSignal,
	Match,
	on,
	onCleanup,
	onMount,
	Show,
	Switch,
} from "solid-js";
import type { Caption, Ending, Game, Phase } from "@/lib/game";
import type { RideProgress } from "@/lib/game/progress";
import type { RideRecord } from "@/lib/game/recorder";
import type { Setup } from "@/lib/game/ride/ride";
import type { LastLine } from "@/lib/game/scene/ride-brain";
import { typedLetter } from "@/lib/game/typed-letter";
import { setOverWorld, setRideLive } from "@/lib/game-chrome";
import { usePreferences } from "@/lib/preferences-context";
import { createRideStore, type RideStore } from "@/lib/ride-store";
import { useReducedMotion } from "@/lib/utils/reduced-motion";
import BookPanel from "./BookPanel";
import LastPage from "./LastPage";
import LoadingScreen from "./LoadingScreen";
import PausePanel from "./PausePanel";
import TitleScreen from "./TitleScreen";
import { WORLD_INK } from "./world-ink";

type GameModule = typeof import("@/lib/game");
type Making = "loading" | "ready" | "failed" | "no-picture";

const isTouchOnly = () =>
	window.matchMedia("(hover: none) and (pointer: coarse)").matches;

/**
 * Come True's page: the world fills it, and everything written on top of it is
 * here. The game itself is `@/lib/game`, loaded when this page opens. This
 * decides what a key means, when the ride waits, and what is kept.
 */
export default function GameShell() {
	let hostRef: HTMLDivElement | undefined;
	let code: GameModule | undefined;
	let game: Game | undefined;
	let store: RideStore | undefined;
	let closed = false;

	const [prefs, setPrefs] = usePreferences();
	const calm = useReducedMotion();
	const [making, setMaking] = createSignal<Making>("loading");
	const [share, setShare] = createSignal(0);
	const [phase, setPhase] = createSignal<Phase>("waiting");
	const [paused, setPaused] = createSignal(false);
	const [bookOpen, setBookOpen] = createSignal(false);
	const [caption, setCaption] = createSignal<Caption>();
	const [ending, setEnding] = createSignal<Ending>();
	const [lastLine, setLastLine] = createSignal<LastLine>();
	const [pictureLost, setPictureLost] = createSignal(false);
	const [progress, setProgress] = createSignal<RideProgress | null>(null);
	const [records, setRecords] = createSignal<RideRecord[]>([]);
	const [keeping, setKeeping] = createSignal(true);
	const [handsOff, setHandsOff] = createSignal(isTouchOnly());

	const params = new URLSearchParams(window.location.search);
	const testMode = params.get("testMode") === "1";
	const pinned = Number(params.get("seed") ?? Number.NaN);
	const volume = () => (prefs.keySound ? prefs.gameVolume : 0);

	/** Still at the front door: nothing typed since the page was opened. */
	const [atDoor, setAtDoor] = createSignal(true);
	createEffect(() => {
		if (phase() === "riding") setAtDoor(false);
	});
	const underWay = () =>
		making() === "ready" && !atDoor() && !handsOff() && phase() !== "ended";
	createEffect(() => setRideLive(underWay() && !paused() && !bookOpen()));
	createEffect(() => setOverWorld(making() === "ready" && !pictureLost()));
	onCleanup(() => {
		setRideLive(false);
		setOverWorld(false);
	});
	createEffect(on(volume, (level) => game?.setVolume(level), { defer: true }));

	const offer = (module: GameModule) => ({
		saved: progress()?.saved,
		quiet: prefs.gameQuiet,
		seed: Number.isFinite(pinned) ? pinned : module.newSeed(),
	});

	/** The page a friend sent, the ride chosen last time, or a new one. */
	function firstRide(module: GameModule): Setup {
		const page = module.readFriendPage(params.get("page") ?? "");
		if (page) {
			return { ...module.freshRide(offer(module)), mode: "friend", page };
		}
		const next = Number.isFinite(pinned) ? undefined : progress()?.next;
		return next ? withSaved(next) : module.freshRide(offer(module));
	}

	/** What is known now goes with every ride, whenever it was chosen. */
	function withSaved(setup: Setup): Setup {
		const saved = progress()?.saved;
		return {
			...setup,
			...(saved ? { saved } : {}),
			quiet: prefs.gameQuiet || undefined,
		};
	}

	async function open() {
		setMaking("loading");
		setShare(0);
		try {
			code = await import("@/lib/game");
			const { newSaved } = code;
			store ??= createRideStore(newSaved);
			setProgress(await store.progress());
			setKeeping(store.keeping());
			if (closed || !hostRef) return;
			const opened = await code.openGame(hostRef, {
				first: firstRide(code),
				calm: calm(),
				onProgress: setShare,
				listener: {
					phase: setPhase,
					caption: (now) => setCaption(now ?? undefined),
					ending: finish,
					lastLine: setLastLine,
					chosen: (next) => begin(withSaved(next), next),
					record: keepRecord,
					picture: (state) => setPictureLost(state === "lost"),
				},
			});
			if (closed) return opened.close();
			game = opened;
			game.setVolume(volume());
			if (handsOff()) game.demonstrate();
			if (testMode) {
				const { createTestHandle } = await import("@/lib/game/testing/handle");
				window.__comeTrue = createTestHandle(opened);
			}
			setMaking("ready");
		} catch (error) {
			if (closed) return;
			const noPicture = error instanceof Error && error.name;
			if (noPicture !== "NoPictureError") console.error(error);
			setMaking(noPicture === "NoPictureError" ? "no-picture" : "failed");
		}
	}

	/** Lays a ride. `chosen` is one to offer again if it is never begun. */
	function begin(setup: Setup, chosen?: Setup) {
		setAtDoor(false);
		setEnding(undefined);
		setLastLine(undefined);
		setPaused(false);
		setBookOpen(false);
		game?.resume();
		game?.begin(setup);
		if (chosen && !handsOff()) void store?.setNext(chosen);
	}

	/** A demonstration is nobody's ride, so nothing of it is kept. */
	async function finish(now: Ending) {
		setEnding(now);
		if (handsOff() || !store) return;
		setProgress(await store.finish(now));
		setKeeping(store.keeping());
	}

	async function keepRecord(record: RideRecord) {
		if (handsOff() || !store) return;
		await store.record(record);
		setKeeping(store.keeping());
		if (bookOpen()) setRecords(await store.records());
	}

	async function openBook() {
		pause();
		setBookOpen(true);
		setRecords((await store?.records()) ?? []);
	}

	function closeBook() {
		setBookOpen(false);
		if (!paused()) game?.resume();
	}

	/** A ride stops for this; a road nobody has started on needs no pause. */
	function pause() {
		if (underWay()) setPaused(true);
		game?.pause();
	}

	function resume() {
		setPaused(false);
		game?.resume();
	}

	function setQuiet(quiet: boolean) {
		setPrefs("gameQuiet", quiet);
		if (!code) return;
		begin(firstRide(code));
		setAtDoor(true);
	}

	function onKeyDown(event: KeyboardEvent) {
		if (making() !== "ready" || bookOpen() || pictureLost()) return;
		if (event.key === "Escape") {
			if (paused()) resume();
			else if (underWay()) pause();
			else return;
			event.preventDefault();
			return;
		}
		const letter = typedLetter(event);
		if (letter === null) return;
		// Space presses a button somebody has moved to; letters mean the road.
		const focused = document.activeElement;
		const onControl = focused?.closest("button, a, input, [role=dialog]");
		if (letter === " " && onControl) return;
		event.preventDefault();
		if (paused()) resume();
		if (handsOff()) {
			// A keyboard after all: the demonstration makes way for a real ride.
			setHandsOff(false);
			if (code) begin(firstRide(code));
		}
		game?.press(letter);
	}

	function onVisibility() {
		if (document.hidden && underWay()) pause();
	}

	onMount(() => {
		void open();
		window.addEventListener("keydown", onKeyDown);
		document.addEventListener("visibilitychange", onVisibility);
		const leave = () => game?.leave();
		window.addEventListener("pagehide", leave);
		const resized = new ResizeObserver(() => game?.resize());
		if (hostRef) resized.observe(hostRef);
		// The world has its own light, so the site's background stays out of it.
		document.documentElement.dataset.surface = "game";
		onCleanup(() => {
			closed = true;
			window.removeEventListener("keydown", onKeyDown);
			document.removeEventListener("visibilitychange", onVisibility);
			window.removeEventListener("pagehide", leave);
			resized.disconnect();
			delete document.documentElement.dataset.surface;
			game?.close();
			if (testMode) window.__comeTrue = undefined;
		});
	});

	return (
		<main
			class="relative h-dvh w-full overflow-hidden bg-bg text-text"
			data-testid="game-shell"
			data-phase={making() === "ready" ? phase() : making()}
			aria-label="Come True"
			aria-describedby="come-true-about"
		>
			<p id="come-true-about" class="sr-only">
				A typing game. The road is a sentence, and you ride along it by typing.
				Where it leaves a gap you choose a word, and what you say comes true. It
				is told in moving pictures; each finished sentence is also kept as text
				in the book.
			</p>
			<div
				ref={hostRef}
				data-testid="game-world"
				class="absolute inset-0 [&>canvas]:block [&>canvas]:size-full"
				role="img"
				aria-label="A road of letters through a storybook country"
			/>
			<p class="sr-only" role="status">
				<Show when={ending()}>
					{(end) => (
						<>
							{end().won ? "You got away." : "The end caught you."}{" "}
							{end().page?.title}. {end().page?.why}
						</>
					)}
				</Show>
			</p>

			<Show when={caption()} keyed>
				{(now) => (
					<p
						data-testid="game-caption"
						class={`pointer-events-none absolute inset-x-0 top-[9vh] text-center font-display motion-safe:animate-[caption-in_2.6s_ease-out_both] ${WORLD_INK}`}
					>
						<b class="block text-4xl font-extrabold leading-tight">
							{now.title}
						</b>
						<span class="text-xl font-semibold">{now.text}</span>
					</p>
				)}
			</Show>

			<Switch>
				<Match when={making() !== "ready"}>
					<LoadingScreen
						state={making() as Exclude<Making, "ready">}
						share={share()}
						onRetry={() => void open()}
					/>
				</Match>
				<Match when={pictureLost()}>
					<LoadingScreen state="lost" share={1} onRetry={() => {}} />
				</Match>
				<Match when={atDoor() || handsOff()}>
					<TitleScreen
						unlocks={code?.UNLOCKS ?? []}
						opened={progress()?.saved.unlocks ?? []}
						pages={progress()?.saved.book.length ?? 0}
						quiet={prefs.gameQuiet}
						sound={prefs.keySound}
						volume={prefs.gameVolume}
						plain={game?.world.plain ?? false}
						keeping={keeping()}
						noKeyboard={handsOff()}
						onBook={() => void openBook()}
						onQuiet={setQuiet}
						onSound={(on) => setPrefs("keySound", on)}
						onVolume={(level) => setPrefs("gameVolume", level)}
						onSpine={(id) => {
							const setup = code?.rideFor(id, offer(code));
							if (setup) begin(setup);
						}}
						friendLink={() => {
							const page = progress()?.friend;
							return page && code
								? `${window.location.origin}/game?page=${code.writeFriendPage(page)}`
								: null;
						}}
					/>
				</Match>
				<Match when={phase() === "ended" && ending()}>
					{(end) => (
						<LastPage
							ending={end()}
							line={lastLine()}
							keeping={keeping()}
							onBook={() => void openBook()}
						/>
					)}
				</Match>
			</Switch>

			<Show when={paused() && !bookOpen()}>
				<PausePanel
					sound={prefs.keySound}
					volume={prefs.gameVolume}
					onSound={(on) => setPrefs("keySound", on)}
					onVolume={(level) => setPrefs("gameVolume", level)}
					onResume={resume}
					onAgain={() => {
						if (code) begin(code.freshRide(offer(code)));
					}}
					onBook={() => void openBook()}
				/>
			</Show>
			<Show when={bookOpen()}>
				<BookPanel
					pages={progress()?.saved.book ?? []}
					records={records()}
					keeping={keeping()}
					onClose={closeBook}
					onRide={(page, first) => {
						if (code) begin(code.pageAgain(offer(code), page, first));
					}}
				/>
			</Show>
		</main>
	);
}
