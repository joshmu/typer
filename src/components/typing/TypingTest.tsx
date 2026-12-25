import { createMemo, createSignal, onCleanup, onMount, Show } from "solid-js";
import { createStore, produce } from "solid-js/store";
import { calculateAccuracy, calculateWPM } from "@/lib/core/calc";
import { isCharacterKey } from "@/lib/core/engine/process-keystroke";
import {
	createTypingSession,
	initTypingState,
} from "@/lib/core/engine/typing-session";
import type {
	Feed,
	StopOnError,
	TestMode,
	TypingState,
} from "@/lib/core/types";
import { keySoundFor } from "@/lib/key-sound";
import { usePreferences } from "@/lib/preferences-context";
import { allowStrayKeys, swallowStrayKeys } from "@/lib/stray-keys";
import { bindReturn, setTypingActive } from "@/lib/typing-focus";
import StatsBar from "./StatsBar";
import TextDisplay, { type TextDisplayHandle } from "./TextDisplay";
import { useKeyFocus } from "./use-key-focus";

interface TypingTestProps {
	text: string;
	mode?: TestMode;
	stopOnError?: StopOnError;
	onComplete?: (state: TypingState) => void;
	/** Replace the running test with a fresh one (Esc, or Tab then Enter). */
	onRestart?: () => void;
	/** The test was removed mid-run, by a restart or by leaving the page. */
	onAbandon?: (state: TypingState) => void;
	/** Source the test refills from */
	feed?: Feed;
}

export default function TypingTest(props: TypingTestProps) {
	const [state, setState] = createStore<TypingState>(
		initTypingState(
			props.text,
			props.mode ?? { type: "custom" },
			props.stopOnError ?? "off",
		),
	);
	const [prefs] = usePreferences();
	const keySound = keySoundFor(prefs.keySound);
	const [elapsed, setElapsed] = createSignal(0);
	const [capsLock, setCapsLock] = createSignal(false);
	/** Tab was the last key, so Enter restarts. */
	const [tabbed, setTabbed] = createSignal(false);
	let containerRef: HTMLDivElement | undefined;
	let display: TextDisplayHandle | undefined;
	let timerInterval: ReturnType<typeof setInterval> | undefined;
	let deadlineTimer: ReturnType<typeof setTimeout> | undefined;

	const wpm = createMemo(() => {
		const e = elapsed();
		if (e === 0 || !state.startTime) return 0;
		const chars = state.words.flatMap((w) => w.characters);
		return calculateWPM(chars, e);
	});

	const accuracy = createMemo(() => calculateAccuracy(state.keystrokes));

	const isContinuousMode =
		state.mode.type === "zen" || state.mode.type === "book";

	const complete = () => state.endTime !== null;
	const running = () => state.startTime !== null && !complete();
	const escapeAction = () => {
		switch (state.mode.type) {
			case "book":
				return "stop & save";
			case "zen":
				return "finish";
			case "custom":
				return "start over";
			default:
				return "restart";
		}
	};

	const session = createTypingSession({
		state,
		feed: props.feed,
		write: (mutate) => setState(produce(mutate)),
		onComplete: (s) => {
			stopTimers();
			swallowStrayKeys(containerRef);
			if (s.startTime !== null && s.endTime !== null) {
				setElapsed(s.endTime - s.startTime);
			}
			props.onComplete?.(s);
		},
	});

	function startTimers() {
		timerInterval = setInterval(() => {
			if (state.startTime) setElapsed(Date.now() - state.startTime);
		}, 100);
		armDeadline();
	}

	function armDeadline() {
		const deadline = session.deadline();
		if (deadline === null) return;
		deadlineTimer = setTimeout(
			() => {
				session.tick(Date.now());
				if (!session.complete) armDeadline();
			},
			Math.max(0, deadline - Date.now()),
		);
	}

	function stopTimers() {
		clearInterval(timerInterval);
		clearTimeout(deadlineTimer);
	}

	/** Zen and book finish; every other mode starts afresh, saving nothing. */
	function escapeTest() {
		if (!running()) return;
		if (isContinuousMode) session.key("Escape", Date.now());
		else props.onRestart?.();
	}

	function handleKeydown(e: KeyboardEvent) {
		// Detect Caps Lock state
		setCapsLock(e.getModifierState("CapsLock"));

		if (complete()) return;

		const key = e.key;

		// Don't prevent browser shortcuts
		if (e.ctrlKey || e.metaKey || e.altKey) return;

		if (key === "Escape" || (key === "Enter" && tabbed())) {
			e.preventDefault();
			escapeTest();
			return;
		}

		// Tab keeps focus in the typing area. Before the test starts, Shift+Tab
		// still leaves for the controls around it.
		setTabbed(key === "Tab" && !e.shiftKey && running() && !isContinuousMode);
		if (key === "Tab" && (!e.shiftKey || running())) {
			e.preventDefault();
			return;
		}

		// Prevent default for typing keys
		if (isCharacterKey(key) || key === "Backspace") {
			e.preventDefault();
		}

		const wasStarted = state.startTime !== null;
		const wordIndex = state.currentWordIndex;
		const outcome = session.key(key, Date.now());
		if (outcome) keySound.play(outcome !== "incorrect");
		if (outcome === "incorrect") display?.miss(wordIndex);

		if (!wasStarted && state.startTime !== null && !complete()) {
			startTimers();
			setTypingActive(true);
		}
	}

	const takeFocus = () => containerRef?.focus({ preventScroll: true });

	onMount(() => {
		allowStrayKeys();
		takeFocus();
		const warm = setTimeout(() => keySound.warm(), 0);
		onCleanup(() => clearTimeout(warm));
		onCleanup(bindReturn(() => (running() ? escapeTest() : takeFocus())));
	});

	const receiving = useKeyFocus(() => containerRef, handleKeydown);
	const showCue = () => !receiving() && !complete();

	onCleanup(() => {
		if (running()) props.onAbandon?.(state);
		stopTimers();
		setTypingActive(false);
	});

	return (
		<div
			ref={containerRef}
			class="outline-none w-full max-w-4xl mx-auto"
			role="application"
			aria-label="Typing test area"
			tabIndex={0}
			onKeyDown={handleKeydown}
			data-testid="typing-test"
		>
			<StatsBar
				wpm={wpm()}
				accuracy={accuracy()}
				elapsed={elapsed()}
				typed={state.keystrokes.correct + state.keystrokes.incorrect}
			/>
			{/* One reserved row for the Caps Lock warning and the shortcut hint,
			    so neither shifts the text when it appears. */}
			<div class="mb-2 flex h-5 items-center text-xs">
				<Show
					when={capsLock() && !complete()}
					fallback={
						<div
							class="text-text-sub transition-opacity duration-300"
							classList={{ "opacity-0": !running() }}
							aria-hidden={!running()}
							data-testid="run-hint"
						>
							<kbd class="rounded bg-bg-secondary px-1 py-0.5 text-text">
								{tabbed() ? "Enter" : "Esc"}
							</kbd>{" "}
							to {escapeAction()}
						</div>
					}
				>
					<div class="flex items-center gap-2 text-sm text-error">
						<span class="h-2 w-2 rounded-full bg-error" />
						Caps Lock is on
					</div>
				</Show>
			</div>
			<div class="relative cursor-text">
				<div
					class="transition-opacity duration-200"
					classList={{ "opacity-25 delay-200": showCue() }}
				>
					<TextDisplay
						words={state.words}
						currentWordIndex={state.currentWordIndex}
						currentCharIndex={state.currentCharIndex}
						handle={(h) => {
							display = h;
						}}
					/>
				</div>
				{/* The delay keeps it from flashing as a mode button is clicked */}
				<div
					class="pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-200"
					classList={{
						"opacity-0": !showCue(),
						"delay-200": showCue(),
					}}
					aria-hidden={!showCue()}
					data-testid="focus-cue"
				>
					<span class="rounded-lg bg-bg-secondary px-4 py-2 font-display text-sm text-text ring-1 ring-primary/50">
						Click here to {running() ? "keep typing" : "type"}
					</span>
				</div>
			</div>
			{complete() && (
				<div class="mt-8 text-center">
					<p class="text-2xl text-primary mb-2">{wpm()} WPM</p>
					<p class="text-text-sub mb-4">{accuracy()}% accuracy</p>
				</div>
			)}
		</div>
	);
}
