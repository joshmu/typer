import {
	createEffect,
	createMemo,
	createSignal,
	ErrorBoundary,
	lazy,
	Match,
	on,
	onCleanup,
	onMount,
	Show,
	Switch,
} from "solid-js";
import type { Ending, Game, Pace, Phase } from "@/lib/game";
import { Names } from "@/lib/game/choosing/names";
import type { HeroId } from "@/lib/game/made/rules/paths";
import { WHO } from "@/lib/game/made/stage/who";
import type { Notice as Told } from "@/lib/game/notices";
import type { Pockets } from "@/lib/game/pockets";
import type { RideProgress } from "@/lib/game/progress";
import type { RideRecord } from "@/lib/game/recorder";
import type { LastLine, RideSetup } from "@/lib/game/scene/ride-brain";
import { isShortcut, typedLetter } from "@/lib/game/typed-letter";
import { setOverWorld, setRideLive } from "@/lib/game-chrome";
import { optionsFrom } from "@/lib/game-options";
import { usePreferences } from "@/lib/preferences-context";
import { createRideStore } from "@/lib/ride-store";
import { useReducedMotion } from "@/lib/utils/reduced-motion";
import LastPage from "./LastPage";
import LoadingScreen, { Gone, Wait } from "./LoadingScreen";
import { nextRideBegins } from "./last-line";
import Notice from "./Notice";
import Question from "./Question";
import Shelf from "./Shelf";
import SoundOffer from "./SoundOffer";
import { WORLD_INK, WORLD_PLATE } from "./world-ink";

/** Opened by few, and never first. They are fetched once the picture is here, so
 * that they open at once, and also when the connection has gone. */
const BookPanel = lazy(() => import("./BookPanel"));
const PausePanel = lazy(() => import("./PausePanel"));
const OptionsMenu = lazy(() => import("./options/OptionsMenu"));

const PACE_MS = 1000;
/** The road can go on without a key, when a word has come true. */
const WRITTEN_MS = 100;
/** A picture that takes longer than this may not be coming at all. */
const LATE_MS = 20_000;
/** Without a graphics card it is late when it takes this long. */
const LATE_PLAIN_MS = 100_000;

type GameModule = typeof import("@/lib/game");
type Making = "loading" | "ready" | "failed" | "no-picture";

const isTouchOnly = () =>
	window.matchMedia("(hover: none) and (pointer: coarse)").matches;
const openAgain = () => window.location.reload();
const properName = ({ id }: { id: string }) =>
	WHO.find((who) => who.id === id)?.name ?? id;

/**
 * Come True's page. It asks who rides, in plain letters that answer before
 * there is any picture, and then the world fills it. The game itself is
 * `@/lib/game`, loaded when this page opens. This decides what a key
 * means, when the ride waits, and what is kept.
 */
export default function GameShell() {
	let mainRef: HTMLElement | undefined;
	let hostRef: HTMLDivElement | undefined;
	let code: GameModule | undefined;
	let game: Game | undefined;
	let closed = false;
	/** There has been a key or a click, so the browser allows sound. */
	let mayBeHeard = false;
	const store = createRideStore();

	const [prefs, setPrefs] = usePreferences();
	const isSystemCalm = useReducedMotion();
	const [making, setMaking] = createSignal<Making>("loading");
	/** The picture should have been here by now. */
	const [isLate, setIsLate] = createSignal(false);
	/** Nothing but the processor draws in this browser. */
	const [isPlain, setIsPlain] = createSignal(false);
	const [phase, setPhase] = createSignal<Phase>("waiting");
	const [names, setNames] = createSignal<Names>();
	/** Goes up with each key that is typed at the question. */
	const [asked, setAsked] = createSignal(0);
	/** What the picture has to say under the names. */
	const [aside, setAside] = createSignal("");
	const [paused, setPaused] = createSignal(false);
	const [bookOpen, setBookOpen] = createSignal(false);
	const [optionsOpen, setOptionsOpen] = createSignal(false);
	const [pace, setPace] = createSignal<Pace>();
	const [notice, setNotice] = createSignal<Told | null>(null);
	/** The next letters, as text: only where the picture can't keep up. */
	const [written, setWritten] = createSignal("");
	const [road, setRoad] = createSignal("");
	const [pockets, setPockets] = createSignal<Pockets | null>(null);
	const [ending, setEnding] = createSignal<Ending>();
	const [news, setNews] = createSignal("");
	const [lastLine, setLastLine] = createSignal<LastLine>();
	const [pictureLost, setPictureLost] = createSignal(false);
	const [progress, setProgress] = createSignal<RideProgress | null>(null);
	const [records, setRecords] = createSignal<RideRecord[]>([]);
	const [keeping, setKeeping] = createSignal(true);
	const [handsOff, setHandsOff] = createSignal(isTouchOnly());

	const params = new URLSearchParams(window.location.search);
	const testMode = params.get("testMode") === "1";
	const seedAsked = Number(params.get("seed") ?? Number.NaN);
	const isPinned = Number.isFinite(seedAsked);

	/** Something lies over the ride. */
	const waits = () => paused() || bookOpen() || optionsOpen();
	const underWay = () =>
		making() === "ready" && phase() === "riding" && !handsOff();
	/** The question is on the page, with or without a picture behind it. */
	const asking = () =>
		names() && phase() === "choosing" ? names() : undefined;
	createEffect(() => setRideLive(underWay() && !waits()));
	createEffect(() =>
		setOverWorld((making() === "ready" || !!asking()) && !pictureLost()),
	);
	onCleanup(() => {
		setRideLive(false);
		setOverWorld(false);
	});
	/** For the game: a copy, with what the system asks for put in. It reads all
	 * of it, so that an effect hears of any change. */
	const options = () => {
		const now = optionsFrom(prefs.gameOptions);
		const { calm } = now.picture;
		if (calm === "system") now.picture.calm = isSystemCalm() ? "on" : "off";
		return now;
	};
	function wake() {
		mayBeHeard = true;
		game?.wake();
	}
	const tune = () => game?.setOptions(options(), prefs.keySound);
	createEffect(on([options, () => prefs.keySound], tune, { defer: true }));
	createEffect(() => {
		setIsLate(false);
		if (making() !== "loading") return;
		const timer = setTimeout(
			() => setIsLate(true),
			isPlain() ? LATE_PLAIN_MS : LATE_MS,
		);
		onCleanup(() => clearTimeout(timer));
	});
	createEffect(() => {
		if (!underWay() || !prefs.gameOptions.play.wpm) return;
		const seen = setInterval(() => setPace(game?.pace()), PACE_MS);
		onCleanup(() => clearInterval(seen));
	});

	// ---- which ride

	const offer = (module: GameModule) => ({
		saved: progress()?.saved,
		finds: progress()?.finds,
		play: optionsFrom(prefs.gameOptions).play,
		quiet: prefs.gameQuiet,
		seed: isPinned ? seedAsked : module.newSeed(),
	});

	/** The page a friend sent, the ride chosen last time, or a new one. Nobody
	 * rides it yet, unless the address says who. */
	function firstRide(module: GameModule): RideSetup {
		const ride = module.freshRide(offer(module));
		const page = module.readFriendPage(params.get("page") ?? "");
		if (page) return { ...ride, mode: "friend", page };
		if (isPinned) return { ...ride, hero: heroAsked() };
		const next = progress()?.next;
		return next
			? { ...module.chosenRide(offer(module), next), hero: undefined }
			: ride;
	}

	const heroAsked = () =>
		(WHO.find(({ id }) => id === params.get("rider"))?.rule ??
			progress()?.hero ??
			WHO[0].rule) as HeroId;

	/** Puts the question again, or for the first time. */
	function newNames() {
		setAside("");
		const now = new Names(WHO, {
			unlocks: progress()?.saved.unlocks,
			last: progress()?.hero,
		});
		now.hear.add(() => {
			setAside("");
			setAsked((count) => count + 1);
		});
		setNames(now);
		return now;
	}

	const write = () => {
		if (isPlain()) setWritten(game?.ahead() ?? "");
	};
	createEffect(() => {
		if (!isPlain() || making() !== "ready") return;
		const seen = setInterval(write, WRITTEN_MS);
		onCleanup(() => clearInterval(seen));
	});

	// ---- opening

	/** The game failed to arrive, and somebody asks for it again. A browser can
	 * hold on to a file that failed, or ask for one that a newer version of the
	 * site has replaced: then only a new page helps. */
	function onRetry() {
		if (hasRetried && navigator.onLine) openAgain();
		else void open();
		hasRetried = true;
	}
	let hasRetried = false;

	/** Keys that came before the names were there to take them. */
	const early: string[] = [];

	async function open() {
		setMaking("loading");
		try {
			setProgress(await store.progress());
			setKeeping(store.keeping());
			if (closed) return;
			const isAsked = !handsOff() && (!isPinned || params.has("choose"));
			const who = isAsked ? (names() ?? newNames()) : undefined;
			if (who) {
				setPhase("choosing");
				for (const key of early.splice(0)) who.key(key);
			}
			code = await import("@/lib/game");
			if (closed || !hostRef) return;
			setIsPlain(code.drawsPlainly());
			const opened = await code.openGame(hostRef, {
				first: firstRide(code),
				names: who,
				place: testMode ? (params.get("place") ?? undefined) : undefined,
				options: options(),
				isAloud: prefs.keySound,
				isLeft: () => closed,
				listener: {
					phase: setPhase,
					asking: (_, text) => setAside(text),
					goes: (hero) =>
						void keep((was) => ({ ...was, hero, next: undefined })),
					notice: setNotice,
					road: setRoad,
					ending: finish,
					lastLine: setLastLine,
					chosen: chooseNext,
					record: keepRecord,
					picture: (state) => setPictureLost(state === "lost"),
				},
			});
			if (closed) return opened?.close();
			if (!opened) return;
			game = opened;
			// all that was set, opened or typed while it was on its way
			tune();
			if (document.hidden || waits()) game.pause(document.hidden);
			if (mayBeHeard) game.wake();
			if (handsOff()) game.demonstrate();
			if (testMode) {
				const { createTestHandle } = await import("@/lib/game/testing/handle");
				window.__comeTrue = createTestHandle(opened);
			}
			setPhase(opened.phase);
			setMaking("ready");
			for (const later of [PausePanel, BookPanel, OptionsMenu]) {
				later.preload().catch(() => {});
			}
		} catch (error) {
			if (closed) return;
			const noPicture = error instanceof Error && error.name;
			if (noPicture !== "NoPictureError") console.error(error);
			setMaking(noPicture === "NoPictureError" ? "no-picture" : "failed");
		}
	}

	// ---- one ride after another

	/** Everything that belonged to the ride before is put away. */
	function clear() {
		setEnding(undefined);
		setNews("");
		setLastLine(undefined);
		setPaused(false);
		setBookOpen(false);
		setOptionsOpen(false);
		game?.resume();
	}

	function begin(setup: RideSetup) {
		clear();
		void game?.begin(setup);
	}

	/** Asks who rides this one. */
	function ask(setup: RideSetup) {
		clear();
		void game?.ask({ ...setup, hero: undefined }, newNames());
	}

	function chooseNext(next: RideSetup) {
		if (!code) return;
		if (!handsOff()) void keep((was) => ({ ...was, next }));
		begin(code.chosenRide(offer(code), next));
	}

	// ---- what is kept

	async function keep(edit: (was: RideProgress) => RideProgress) {
		if (handsOff() || !code) return;
		const { newProgress } = code;
		setProgress(await store.change((was) => edit(was ?? newProgress())));
		setKeeping(store.keeping());
	}

	/** A demonstration is nobody's ride, so nothing of it is kept. */
	function finish(now: Ending) {
		setEnding(now);
		if (!code) return;
		const { addEnded } = code;
		void keep((was) => {
			const added = addEnded(was, now);
			setNews(added.news);
			return added.progress;
		});
	}

	async function keepRecord(record: RideRecord) {
		if (handsOff()) return;
		await store.record(record);
		setKeeping(store.keeping());
		if (bookOpen()) setRecords(await store.records());
	}

	// ---- waiting

	async function openBook() {
		pause();
		setBookOpen(true);
		setRecords(await store.records());
	}

	function closeBook() {
		setBookOpen(false);
		if (!paused()) game?.resume();
	}

	/** A ride stops for this; a road nobody has started on needs no pause. */
	function pause(isAway = false) {
		if (!waits()) opener = document.activeElement;
		if (underWay()) {
			setPockets(game?.pockets() ?? null);
			setPaused(true);
		}
		game?.pause(isAway);
	}

	function resume() {
		setPaused(false);
		game?.resume();
	}

	/** On the key or the click itself, which is when a browser allows sound. */
	function setSound(isOn: boolean) {
		setPrefs({ keySound: isOn, soundAnswered: true });
		if (isOn) wake();
	}

	function setQuiet(quiet: boolean) {
		setPrefs("gameQuiet", quiet);
		if (code) ask(firstRide(code));
	}

	/** The settings that a road is laid by, as they were when the menu opened. */
	let laidBy = "";
	const playNow = () => {
		const { pressure, lanes } = prefs.gameOptions.play;
		return `${pressure} ${lanes}`;
	};

	function openOptions() {
		pause();
		laidBy = playNow();
		setOptionsOpen(true);
	}

	function closeOptions() {
		setOptionsOpen(false);
		if (waits()) return;
		game?.resume();
		// nobody has set off on this road yet, so another can be laid
		const isAsked = phase() === "choosing" && making() === "ready";
		if (code && isAsked && laidBy !== playNow()) ask(firstRide(code));
	}

	/** Something else is in front. */
	function onAway() {
		if (prefs.gameOptions.play.pauseAway) pause(true);
	}

	function onVisibility() {
		if (document.hidden) onAway();
		else if (waits()) game?.pause();
		else game?.resume();
	}

	// ---- keys

	/** The keys mean the road, and not whatever was chosen last. */
	const takeKeys = () => mainRef?.focus({ preventScroll: true });
	/** What had the focus when a panel came up. */
	let opener: Element | null = null;
	/** A browser can say late that a panel is gone, and by then somebody may have
	 * gone on to a button with Tab: it is his. */
	createEffect(
		on(waits, (now, before) => {
			const { activeElement: focused, body } = document;
			const isNobodys = !focused || focused === body || focused === opener;
			if (before && !now && isNobodys) takeKeys();
		}),
	);

	/** A button that is clicked keeps the focus, and with it the next space.
	 * Whoever went to it with Tab stays there: such a click has no count. */
	function onClick({ detail, target }: MouseEvent) {
		const isOnButton =
			target instanceof Element &&
			target.closest("button") &&
			!target.closest("dialog");
		if (detail > 0 && isOnButton) takeKeys();
	}

	function onKeyDown(event: KeyboardEvent) {
		if (bookOpen() || optionsOpen() || pictureLost()) return;
		if (isShortcut(event)) return;
		if (event.code === "Digit0" || event.code === "Numpad0") {
			// nobody's letter, so it can mean this everywhere
			if (!event.repeat) setSound(!prefs.keySound);
			return;
		}
		if (event.key === "Escape") return onEscape(event);
		const isEnter = event.key === "Enter" && !event.repeat;
		const letter = isEnter ? "enter" : typedLetter(event);
		if (letter === null) return;
		// Space and Enter press a button somebody has moved to; letters mean the
		// road.
		const focused = document.activeElement;
		const onControl = focused?.closest("button, a, input, dialog");
		if ((letter === " " || isEnter) && onControl) return;

		if (making() === "loading" && !names() && !isPinned) {
			early.push(letter);
			return;
		}
		const who = asking();
		if (who) {
			event.preventDefault();
			wake();
			if (letter !== " ") who.key(letter);
			return;
		}
		if (making() !== "ready" || isEnter) return;
		event.preventDefault();
		if (paused()) resume();
		if (handsOff()) {
			// A keyboard after all: the demonstration makes way for a real ride.
			setHandsOff(false);
			if (code) ask(firstRide(code));
			return;
		}
		game?.press(letter);
		write();
	}

	function onEscape(event: KeyboardEvent) {
		// held down it would go back and forth
		if (event.repeat) return event.preventDefault();
		if (paused()) resume();
		else if (underWay()) pause();
		else return;
		event.preventDefault();
	}

	onMount(() => {
		// a click on the header leaves the keyboard on its link, and Enter with it
		takeKeys();
		void open();
		// from the site's own settings
		if (params.has("settings")) openOptions();
		window.addEventListener("keydown", onKeyDown);
		mainRef?.addEventListener("click", onClick);
		document.addEventListener("visibilitychange", onVisibility);
		window.addEventListener("blur", onAway);
		window.addEventListener("focus", onVisibility);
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
			window.removeEventListener("blur", onAway);
			window.removeEventListener("focus", onVisibility);
			window.removeEventListener("pagehide", leave);
			resized.disconnect();
			delete document.documentElement.dataset.surface;
			game?.close();
			if (testMode) window.__comeTrue = undefined;
		});
	});

	/** What stands under the names: who is being typed, or how one is won. */
	const question = () => {
		asked();
		const who = names();
		const typed = who?.who;
		if (!who || !typed) return { title: "Type a name.", text: aside() };
		const isComing = !!who.done && making() === "loading";
		return {
			title: `“${typed.line}”`,
			text: isComing ? `${properName(typed)} is on the way.` : typed.how,
		};
	};
	/** Nobody would look for sound in a game that is silent. */
	const isSoundOffered = () => !prefs.keySound && !prefs.soundAnswered;
	const toBeginAgain = createMemo(() =>
		phase() === "ended" ? nextRideBegins(lastLine()) : "",
	);
	const roster = () => {
		const all = names()?.open.map(properName) ?? [];
		const sound = isSoundOffered() ? " The key 0 turns the sound on." : "";
		return `Type a name to ride as them: ${all.join(", ")}. Enter takes ${names()?.usual.name}.${sound}`;
	};

	return (
		<main
			ref={mainRef}
			tabindex={-1}
			class="relative h-dvh w-full overflow-hidden bg-bg text-text outline-none"
			data-testid="game-shell"
			data-phase={making() === "ready" || asking() ? phase() : making()}
			data-picture={making() === "ready" ? "here" : "coming"}
			aria-label="Come True"
			aria-describedby="come-true-about"
		>
			<h1 class="sr-only">Come True</h1>
			<p id="come-true-about" class="sr-only">
				A typing game. The road is a sentence, and you ride along it by typing.
				Where it leaves a gap you choose a word, and what you say comes true. It
				is told in moving pictures; what the road says is read out, and each
				finished sentence is kept as text in the book.
			</p>
			<div
				ref={hostRef}
				data-testid="game-world"
				class="absolute inset-0 [&>canvas]:block [&>canvas]:size-full"
				role="img"
				aria-label="A road of letters through a dark country"
			/>
			<div class="sr-only" aria-live="polite" data-testid="game-heard">
				<Show when={asking()}>{roster()}</Show>
				<Show when={!asking() && !ending() && making() === "ready"}>
					{road()}
				</Show>
				<Show when={ending()}>
					{(end) => (
						<>
							{end().won ? "You got away." : "The end caught you."}{" "}
							{end().page?.title}. {end().page?.why} {toBeginAgain()}
						</>
					)}
				</Show>
			</div>

			<Show when={making() !== "failed" && making() !== "no-picture"}>
				<Show when={asking()} keyed>
					{(who) => (
						<>
							<Question
								names={who}
								keys={asked()}
								taken={making() === "ready"}
								isClear={prefs.gameOptions.words.face === "clear"}
							/>
							<div
								data-testid="game-ask"
								class={`pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-[#15191d]/85 to-transparent px-[8vw] pt-10 pb-4 text-center font-display ${WORLD_INK}`}
							>
								<Show when={making() === "loading" && (isLate() || isPlain())}>
									<Wait isLate={isLate()} onAgain={openAgain} />
								</Show>
								<b class="block text-2xl font-bold leading-tight text-balance">
									{question().title}
								</b>
								<span class="block min-h-6 text-base font-medium">
									{question().text}
								</span>
								<Show when={isSoundOffered()}>
									<SoundOffer
										onSound={() => setSound(true)}
										onNo={() => setPrefs("soundAnswered", true)}
									/>
								</Show>
							</div>
						</>
					)}
				</Show>
			</Show>

			<Show when={!asking()}>
				<Notice now={notice()} />
			</Show>

			<Switch>
				<Match
					when={making() !== "ready" && (!asking() || making() !== "loading")}
				>
					<LoadingScreen
						state={making() as Exclude<Making, "ready">}
						isLate={isLate()}
						onRetry={onRetry}
						onAgain={openAgain}
					/>
				</Match>
				<Match when={pictureLost()}>
					<LoadingScreen state="lost" onAgain={openAgain} />
				</Match>
				<Match when={handsOff()}>
					<div
						data-testid="game-no-keyboard"
						class={`pointer-events-none absolute inset-x-0 top-[13vh] flex flex-col items-center gap-2 px-6 text-center font-display ${WORLD_INK}`}
					>
						<p class="text-3xl font-extrabold">this one needs a keyboard</p>
						<p class="max-w-xs text-base font-medium">
							So here it is, riding by itself. Come back to it on a computer.
						</p>
					</div>
				</Match>
				<Match when={phase() === "choosing" && making() === "ready"}>
					<Shelf
						unlocks={code?.UNLOCKS ?? []}
						opened={progress()?.saved.unlocks ?? []}
						pages={progress()?.saved.book.length ?? 0}
						quiet={prefs.gameQuiet}
						sound={prefs.keySound}
						plain={game?.world.isPlain ?? false}
						keeping={keeping()}
						onBook={() => void openBook()}
						onQuiet={setQuiet}
						onSound={setSound}
						onOptions={openOptions}
						onSpine={(id) => {
							const setup = code?.rideFor(id, offer(code));
							if (setup?.hero) begin(setup);
							else if (setup) ask(setup);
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
							news={news()}
							line={lastLine()}
							keeping={keeping()}
							onBook={() => void openBook()}
						/>
					)}
				</Match>
			</Switch>

			<Show when={underWay() && prefs.gameOptions.play.wpm && pace()}>
				{(now) => (
					<p
						data-testid="game-pace"
						class={`pointer-events-none absolute right-5 bottom-4 font-display text-sm font-medium tabular-nums ${WORLD_INK}`}
					>
						{now().wpm} words a minute, {now().accuracy}% right
					</p>
				)}
			</Show>

			<Show when={isPlain() && making() === "ready" && !handsOff()}>
				<Show when={phase() === "waiting" || phase() === "riding"}>
					<p
						data-testid="game-written"
						aria-hidden="true"
						class={`pointer-events-none absolute bottom-5 left-1/2 w-[min(36rem,90vw)] -translate-x-1/2 overflow-hidden rounded-xl px-5 py-2.5 font-mono text-2xl whitespace-pre ${WORLD_PLATE}`}
					>
						<span class="underline underline-offset-4">{written()[0]}</span>
						{written().slice(1)}
					</p>
				</Show>
			</Show>

			<ErrorBoundary
				fallback={(_, again) => (
					<Gone
						onClose={() => {
							setPaused(false);
							closeOptions();
							closeBook();
							again();
						}}
					/>
				)}
			>
				<Show when={optionsOpen()}>
					<OptionsMenu
						options={prefs.gameOptions}
						isAloud={prefs.keySound}
						onChange={(options) => setPrefs("gameOptions", options)}
						onAloud={setSound}
						onSample={(bus) => game?.sample(bus)}
						onClose={closeOptions}
					/>
				</Show>
				<Show
					when={paused() && !bookOpen() && !optionsOpen() && !pictureLost()}
				>
					<PausePanel
						pockets={pockets()}
						sound={prefs.keySound}
						onSound={setSound}
						onOptions={openOptions}
						onResume={resume}
						onAgain={() => {
							const hero = game?.brain.setup.hero;
							if (code) begin({ ...code.freshRide(offer(code)), hero });
						}}
						onWho={() => {
							if (code) ask(code.freshRide(offer(code)));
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
							if (!code) return;
							const setup = code.pageAgain(offer(code), page, first);
							if (setup.hero) begin(setup);
							else ask(setup);
						}}
					/>
				</Show>
			</ErrorBoundary>
		</main>
	);
}
