export interface Theme {
	name: string;
	label: string;
	bg: string;
	bgSecondary: string;
	text: string;
	/** Secondary UI text (labels, hints), at least 4.5:1 on bg and bgSecondary. */
	textSub: string;
	/** Text not typed yet: at least 4.5:1 on bg, and half as bright as typed text. */
	textPending: string;
	primary: string;
	/** The accent as text (links, numbers), at least 4.5:1 on bg and bgSecondary. */
	primaryText: string;
	/** Text and icons on a primary fill, at least 4.5:1 against primary. */
	onPrimary: string;
	warning: string;
	error: string;
	errorExtra: string;
	caret: string;
	correct: string;
}

/** The default: a reading lamp in a dark room. Warm ink, paper text, ember. */
const lamplight: Theme = {
	name: "lamplight",
	label: "Lamplight",
	bg: "#1c1a17",
	bgSecondary: "#25221d",
	text: "#ece4d2",
	textSub: "#9a8f7f",
	textPending: "#988e7f",
	primary: "#f2873d",
	primaryText: "#f2873d",
	onPrimary: "#1c1a17",
	warning: "#e8b04a",
	error: "#ff6382",
	errorExtra: "#7a2338",
	caret: "#ffb35c",
	correct: "#fef7e6",
};

const serikaDark: Theme = {
	name: "serika-dark",
	label: "Serika Dark",
	bg: "#323437",
	bgSecondary: "#2c2e31",
	text: "#d1d0c5",
	textSub: "#9b9da0",
	textPending: "#9b9da0",
	primary: "#e2b714",
	primaryText: "#e2b714",
	onPrimary: "#323437",
	warning: "#e8a020",
	error: "#fe888d",
	errorExtra: "#7e2a33",
	caret: "#e2b714",
	correct: "#eae9de",
};

const serikaLight: Theme = {
	name: "serika-light",
	label: "Serika Light",
	bg: "#e1e1e3",
	bgSecondary: "#d1d1d3",
	text: "#323437",
	textSub: "#565a5e",
	textPending: "#606468",
	primary: "#e2b714",
	primaryText: "#6e5801",
	onPrimary: "#323437",
	warning: "#d4921a",
	error: "#9c162f",
	errorExtra: "#7e2a33",
	caret: "#8d7105",
	correct: "#2c2e31",
};

const dracula: Theme = {
	name: "dracula",
	label: "Dracula",
	bg: "#282a36",
	bgSecondary: "#21222c",
	text: "#f8f8f2",
	textSub: "#7f91c5",
	textPending: "#7f91c5",
	primary: "#bd93f9",
	primaryText: "#be94fa",
	onPrimary: "#282a36",
	warning: "#ffb86c",
	error: "#fe716c",
	errorExtra: "#8b0000",
	caret: "#bd93f9",
	correct: "#f8f8f2",
};

const monokai: Theme = {
	name: "monokai",
	label: "Monokai",
	bg: "#272822",
	bgSecondary: "#1e1f1c",
	text: "#f8f8f2",
	textSub: "#938f7b",
	textPending: "#938f7b",
	primary: "#a6e22e",
	primaryText: "#a6e22e",
	onPrimary: "#272822",
	warning: "#e6db74",
	error: "#ff648c",
	errorExtra: "#8b0045",
	caret: "#a6e22e",
	correct: "#f8f8f2",
};

const nord: Theme = {
	name: "nord",
	label: "Nord",
	bg: "#2e3440",
	bgSecondary: "#272c36",
	text: "#d8dee9",
	textSub: "#929db3",
	textPending: "#929db3",
	primary: "#88c0d0",
	primaryText: "#88c0d0",
	onPrimary: "#2e3440",
	warning: "#ebcb8b",
	error: "#f28e96",
	errorExtra: "#8b3a42",
	caret: "#88c0d0",
	correct: "#e5e9f0",
};

const solarizedDark: Theme = {
	name: "solarized-dark",
	label: "Solarized Dark",
	bg: "#002b36",
	bgSecondary: "#073642",
	text: "#b0c2c4",
	textSub: "#93a1a1",
	textPending: "#839496",
	primary: "#b58900",
	primaryText: "#c1941d",
	onPrimary: "#002b36",
	warning: "#cb4b16",
	error: "#ff7b6f",
	errorExtra: "#8b1a18",
	caret: "#b58900",
	correct: "#eee8d5",
};

const tokyoNight: Theme = {
	name: "tokyo-night",
	label: "Tokyo Night",
	bg: "#1a1b26",
	bgSecondary: "#16161e",
	text: "#a9b1d6",
	textSub: "#7882ae",
	textPending: "#7882ae",
	primary: "#7aa2f7",
	primaryText: "#7aa2f7",
	onPrimary: "#1a1b26",
	warning: "#e0af68",
	error: "#f7768e",
	errorExtra: "#8b3a4a",
	caret: "#7aa2f7",
	correct: "#c0caf5",
};

const catppuccinMocha: Theme = {
	name: "catppuccin-mocha",
	label: "Catppuccin Mocha",
	bg: "#1e1e2e",
	bgSecondary: "#181825",
	text: "#cdd6f4",
	textSub: "#9399b2",
	textPending: "#82869c",
	primary: "#cba6f7",
	primaryText: "#cba6f7",
	onPrimary: "#1e1e2e",
	warning: "#fab387",
	error: "#f38ba8",
	errorExtra: "#8b4560",
	caret: "#cba6f7",
	correct: "#cdd6f4",
};

const gruvboxDark: Theme = {
	name: "gruvbox-dark",
	label: "Gruvbox Dark",
	bg: "#282828",
	bgSecondary: "#1d2021",
	text: "#ebdbb2",
	textSub: "#a89984",
	textPending: "#988d85",
	primary: "#fabd2f",
	primaryText: "#fabd2f",
	onPrimary: "#282828",
	warning: "#fe8019",
	error: "#fe6d58",
	errorExtra: "#8b2820",
	caret: "#fabd2f",
	correct: "#ebdbb2",
};

const oneDark: Theme = {
	name: "one-dark",
	label: "One Dark",
	bg: "#282c34",
	bgSecondary: "#21252b",
	text: "#abb2bf",
	textSub: "#8c94a2",
	textPending: "#8c94a2",
	primary: "#61afef",
	primaryText: "#62b0f0",
	onPrimary: "#282c34",
	warning: "#e5c07b",
	error: "#f27c84",
	errorExtra: "#8b4046",
	caret: "#61afef",
	correct: "#d7dae0",
};

const rosePine: Theme = {
	name: "rose-pine",
	label: "Rose Pine",
	bg: "#191724",
	bgSecondary: "#1f1d2e",
	text: "#e0def4",
	textSub: "#908caa",
	textPending: "#837f9c",
	primary: "#c4a7e7",
	primaryText: "#c4a7e7",
	onPrimary: "#191724",
	warning: "#f6c177",
	error: "#eb6f92",
	errorExtra: "#8b4058",
	caret: "#c4a7e7",
	correct: "#e0def4",
};

const carbonDark: Theme = {
	name: "carbon-dark",
	label: "Carbon Dark",
	bg: "#161616",
	bgSecondary: "#1e1e1e",
	text: "#f4f4f4",
	textSub: "#8d8d8d",
	textPending: "#8d8d8d",
	primary: "#0f62fe",
	primaryText: "#78a9ff",
	onPrimary: "#ffffff",
	warning: "#f1c21b",
	error: "#ff5a62",
	errorExtra: "#8b1218",
	caret: "#0f62fe",
	correct: "#f4f4f4",
};

export const themes: Record<string, Theme> = {
	lamplight,
	"serika-dark": serikaDark,
	"serika-light": serikaLight,
	dracula,
	monokai,
	nord,
	"solarized-dark": solarizedDark,
	"tokyo-night": tokyoNight,
	"catppuccin-mocha": catppuccinMocha,
	"gruvbox-dark": gruvboxDark,
	"one-dark": oneDark,
	"rose-pine": rosePine,
	"carbon-dark": carbonDark,
};

export const themeNames = Object.keys(themes);

export const DEFAULT_THEME = "lamplight";

export function getTheme(name: string): Theme {
	return themes[name] ?? themes[DEFAULT_THEME];
}

/** Theme colour to the CSS custom property it paints. Shared with the boot script. */
export const THEME_CSS_VARS: readonly (readonly [keyof Theme, string])[] = [
	["bg", "--bg"],
	["bgSecondary", "--bg-secondary"],
	["text", "--text"],
	["textSub", "--text-sub"],
	["textPending", "--text-pending"],
	["primary", "--primary"],
	["primaryText", "--primary-text"],
	["onPrimary", "--on-primary"],
	["warning", "--warning"],
	["error", "--error"],
	["errorExtra", "--error-extra"],
	["caret", "--caret"],
	["correct", "--correct"],
];

export function applyTheme(theme: Theme): void {
	const root = document.documentElement;
	root.setAttribute("data-theme", theme.name);
	for (const [key, cssVar] of THEME_CSS_VARS) {
		root.style.setProperty(cssVar, theme[key]);
	}
}
