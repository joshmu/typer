/* @refresh reload */

import { Navigate, Route, Router } from "@solidjs/router";
import { render } from "solid-js/web";
import "./styles/app.css";
import App from "./App";
import { lazyPage } from "./lib/lazy-page";

const Home = lazyPage(() => import("./routes/Home"));
const About = lazyPage(() => import("./routes/About"));
const Settings = lazyPage(() => import("./routes/Settings"));
const Game = lazyPage(() => import("./routes/Game"));
const Library = lazyPage(() => import("./routes/Library"));
const NotFound = lazyPage(() => import("./routes/NotFound"));

const root = document.getElementById("root");

if (import.meta.env.DEV && !(root instanceof HTMLElement)) {
	throw new Error(
		"Root element not found. Did you forget to add it to your index.html?",
	);
}

render(
	() => (
		<Router root={App}>
			<Route path="/" component={Home} />
			<Route path="/about" component={About} />
			<Route path="/settings" component={Settings} />
			<Route path="/library" component={Library} />
			<Route path="/game" component={Game} />
			{/* /game stays canonical; /horde keeps its query (?seed, ?testMode) */}
			<Route
				path="/horde"
				component={() => (
					<Navigate href={({ location }) => `/game${location.search}`} />
				)}
			/>
			<Route path="*" component={NotFound} />
		</Router>
	),
	root!,
);
