import type { LastLine } from "@/lib/game/scene/ride-brain";

/** How the next ride begins, for whoever hears the last page and doesn't see
 * it. It stays the same while the line is typed, so it is read out once. */
export function nextRideBegins(line: LastLine | undefined): string {
	if (!line) return "";
	if (line.key) return `Press ${line.key}.`;
	const whole = ({
		typed,
		next,
		rest,
	}: Pick<LastLine, "typed" | "next" | "rest">) =>
		`${typed}${next}${rest}`.trim();
	const words = line.options.map(whole).join(", or ");
	return `To ride again, type: ${whole(line)}. Then one of these: ${words}.`;
}
