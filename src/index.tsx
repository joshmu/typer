/* @refresh reload */

import { Navigate, Route, Router } from "@solidjs/router";
import { lazy } from "solid-js";
import { render } from "solid-js/web";
import "./styles/app.css";
import App from "./App";

const Home = lazy(() => import("./routes/Home"));
const About = lazy(() => import("./routes/About"));
const Settings = lazy(() => import("./routes/Settings"));
const Game = lazy(() => import("./routes/Game"));
const Library = lazy(() => import("./routes/Library"));
const NotFound = lazy(() => import("./routes/NotFound"));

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
