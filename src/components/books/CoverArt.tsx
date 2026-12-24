import type { CoverMotif } from "@/lib/book-cover";

interface Art {
	/** Filled shapes. */
	fill?: string;
	/** Stroked lines. */
	line?: string;
	width?: number;
}

const f = (n: number) => +n.toFixed(2);

/** Each motif over a 100-wide box of the given height, standing on its foot. */
const MOTIFS: Record<CoverMotif, (h: number) => Art> = {
	rays(h) {
		const wedges = 22;
		const at = (r: number, i: number) => {
			const a = (Math.PI * i) / wedges;
			return `${f(50 - r * Math.cos(a))} ${f(h - r * Math.sin(a))}`;
		};
		let fill = `M34 ${h}A16 16 0 0 1 66 ${h}Z`;
		for (let i = 0.5; i < wedges; i += 2) {
			fill += `M${at(23, i)}L${at(200, i)}L${at(200, i + 1)}L${at(23, i + 1)}Z`;
		}
		return { fill };
	},
	arches(h) {
		let line = "";
		for (let r = 8; r < h + 40; r += 11) {
			line += `M${50 - r} ${h}A${r} ${r} 0 0 1 ${50 + r} ${h}`;
		}
		return { line, width: 5 };
	},
	scallops(h) {
		let line = "";
		for (let row = 0, y = h; y > -20; row++, y -= 12.5) {
			for (let x = row % 2 ? -12.5 : 0; x <= 112.5; x += 25) {
				for (const r of [12.5, 8, 3.5]) {
					line += `M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}`;
				}
			}
		}
		return { line, width: 1.3 };
	},
	pillars(h) {
		const heights = [0.46, 0.7, 0.34, 0.58, 0.84, 0.5, 0.74, 0.4, 0.62];
		const fill = heights
			.map((share, i) => {
				const x = f(1.8 + i * 11);
				const top = f(h * (1 - share));
				return `M${x} ${h}V${top}a4.2 4.2 0 0 1 8.4 0V${h}Z`;
			})
			.join("");
		return { fill };
	},
	waves(h) {
		let line = "";
		for (let y = h - 4; y > -8; y -= 9) {
			line += `M-10 ${y}q7.5 -9 15 0${"t15 0".repeat(8)}`;
		}
		return { line, width: 2.4 };
	},
	moon(h) {
		const cy = f(h * 0.4);
		let fill = `M26 ${cy}a24 24 0 1 0 48 0a24 24 0 1 0 -48 0Z`;
		for (let y = cy + 33, i = 0; y < h; y += 7, i++) {
			const inset = Math.max(0, 30 - i * 8);
			fill += `M${inset} ${f(y)}H${100 - inset}v${f(1.2 + i * 0.45)}H${inset}Z`;
		}
		return { fill };
	},
};

/** A cover's motif in the current colour, cropped to fill its box. */
export default function CoverArt(props: {
	motif: CoverMotif;
	/** Box height for a width of 100. */
	height: number;
	class?: string;
}) {
	const art = () => MOTIFS[props.motif](props.height);
	return (
		<svg
			viewBox={`0 0 100 ${props.height}`}
			preserveAspectRatio="xMidYMax slice"
			class={props.class}
			aria-hidden="true"
		>
			<path d={art().fill ?? ""} fill="currentColor" />
			<path
				d={art().line ?? ""}
				fill="none"
				stroke="currentColor"
				stroke-width={art().width}
				stroke-linecap="round"
			/>
		</svg>
	);
}
