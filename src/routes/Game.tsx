import { lazy } from "solid-js";
import GameShell from "@/components/game/GameShell";

const NewGame = lazy(() => import("@/components/game/NewGame"));

export default function Game() {
	const params = new URLSearchParams(window.location.search);
	const isNew = params.get("testMode") === "1" && params.has("new");
	return isNew ? <NewGame /> : <GameShell />;
}
