/**
 * What runs inside the page to read the picture. `install` is sent there whole,
 * so it can use nothing from outside itself.
 *
 * It puts these on `window.__look`:
 *
 *   read()          the picture that was just drawn, kept for the others
 *   changes()       the cells of the picture that turned lighter, as their
 *                   numbers from 1, or darker, the same below 0
 *   follow(ls, isTurn)  told in every frame of the letters to come: which of
 *                   them are still coming up and were never seen, and whether
 *                   the turn of one has come before that. And which have gone
 *                   behind something after they were seen
 *   contrast(l)     how far the ink of a letter is from what is round it
 *   ink(l)          the two colours a letter is drawn in, and how tall it is
 *   outline(who)    how much of somebody's outline stands out, and where their
 *                   feet are
 *   shapes(whos)    a PNG with them in black on white
 */
export function install({ flash, stands, comes }) {
	const canvas = document.querySelector('[data-testid="game-world"] canvas');
	const gl = canvas.getContext("webgl2");
	const { width, height } = canvas;
	const size = width * height * 4;
	const picture = new Uint8Array(size);
	const other = new Uint8Array(size);

	const readInto = (pixels) =>
		gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

	const linear = Float32Array.from({ length: 256 }, (_, i) => {
		const c = i / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	/** Relative luminance, as WCAG has it. */
	const light = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
	const lightAt = (at) =>
		light(
			linear[picture[at]],
			linear[picture[at + 1]],
			linear[picture[at + 2]],
		);
	const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

	// ---- letters that are only just laid

	/** By id: how many frames it has been one of the next, if it was seen, and
	 * for how many frames something has been in front of it since. */
	let known = new Map();

	function follow(letters, isTurn) {
		const before = known;
		known = new Map();
		const coming = [];
		const came = [];
		const hidden = [];
		let blind = null;
		for (const [
			places,
			{ id, letter, covered, onScreen },
		] of letters.entries()) {
			const old = before.get(id) ?? { frames: 0, isSeen: false, behind: 0 };
			const isSeen = onScreen && !covered;
			const behind = old.isSeen && covered ? old.behind + 1 : 0;
			known.set(id, {
				frames: old.frames + 1,
				isSeen: old.isSeen || isSeen,
				behind,
			});
			if (behind) {
				const isNext = places === 0 && isTurn;
				hidden.push({ id, letter, isNext, frames: behind });
			}
			if (old.isSeen) continue;
			if (isSeen) {
				if (old.frames) came.push({ id, letter, places, frames: old.frames });
			} else if (places === 0 && isTurn) {
				blind = { id, letter };
			} else if (old.frames < comes) {
				coming.push(id);
			}
		}
		return { coming, came, blind, hidden };
	}

	// ---- flashing

	const { across, down, step, darkest } = flash;
	const cellWide = width / across;
	const cellHigh = height / down;
	/** The last turning point of each cell, and which way it has gone since. */
	const turned = new Float32Array(across * down).fill(-1);
	const heading = new Int8Array(across * down);

	/** The mean of the whole cell. A few points of it would call every stalk of
	 * wheat that goes by a flash. */
	function cellLight(x, y) {
		const right = Math.floor((x + 1) * cellWide);
		const top = Math.floor((y + 1) * cellHigh);
		let sum = 0;
		let count = 0;
		for (let row = Math.floor(y * cellHigh) + 1; row < top; row += 3) {
			for (
				let column = Math.floor(x * cellWide) + 1;
				column < right;
				column += 3
			) {
				sum += lightAt((row * width + column) * 4);
				count++;
			}
		}
		return sum / count;
	}

	function changes() {
		const found = [];
		for (let cell = 0; cell < turned.length; cell++) {
			const now = cellLight(cell % across, Math.floor(cell / across));
			const was = turned[cell];
			const way = heading[cell];
			if (was < 0 || way * (now - was) > 0) {
				// the first look, or it goes on the way it was going
				turned[cell] = now;
				continue;
			}
			if (Math.abs(now - was) < step || Math.min(now, was) > darkest) continue;
			heading[cell] = Math.sign(now - was);
			turned[cell] = now;
			found.push((cell + 1) * heading[cell]);
		}
		return found;
	}

	/** After a part of the ride that nobody looked at. */
	function forget() {
		turned.fill(-1);
		heading.fill(0);
	}

	// ---- letters

	function contrast({ x, y, px }) {
		const perPixel = width / innerWidth;
		const reach = { x: px * 0.55 * perPixel, y: px * 0.62 * perPixel };
		const middle = { x: x * perPixel, y: height - y * perPixel };
		const lights = [];
		for (let v = -reach.y; v <= reach.y; v++) {
			for (let u = -reach.x; u <= reach.x; u++) {
				const column = Math.round(middle.x + u);
				const row = Math.round(middle.y + v);
				if (column < 0 || row < 0 || column >= width || row >= height) continue;
				lights.push(lightAt((row * width + column) * 4));
			}
		}
		if (!lights.length) return null;
		lights.sort((a, b) => a - b);
		// The ink is one end of these and its block the other. The very ends are
		// edges and sparks.
		const at = (share) => lights[Math.floor(lights.length * share)];
		return ratio(at(0.93), at(0.12));
	}

	/** The colours round a letter, as Lab, with where each is. */
	function coloursRound({ x, y, px }) {
		const perPixel = width / innerWidth;
		const reach = { x: px * 0.5 * perPixel, y: px * 0.85 * perPixel };
		const middle = { x: x * perPixel, y: height - y * perPixel };
		const found = [];
		for (let v = -reach.y; v <= reach.y; v++) {
			for (let u = -reach.x; u <= reach.x; u++) {
				const column = Math.round(middle.x + u);
				const row = Math.round(middle.y + v);
				if (column < 0 || row < 0 || column >= width || row >= height) continue;
				const at = (row * width + column) * 4;
				const rgb = [0, 1, 2].map((c) => linear[picture[at + c]]);
				found.push({ row, colour: lab(rgb) });
			}
		}
		return found;
	}

	const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
	const middleOf = (numbers) =>
		numbers.toSorted((a, b) => a - b)[numbers.length >> 1];

	/**
	 * What is really drawn there: the colour of the ink and of its block, and how
	 * tall the ink stands in CSS pixels. The block is what most of it is, and the
	 * ink whatever is furthest from that. A heavy letter such as an "e" covers
	 * more than half of its block, and then the two have changed places: whoever
	 * compares letters has to try them both ways round.
	 */
	function ink(letter) {
		const found = coloursRound(letter);
		if (found.length < 50) return null;
		const block = [0, 1, 2].map((c) =>
			middleOf(found.map(({ colour }) => colour[c])),
		);
		const byDistance = found
			.map((one) => ({ ...one, far: apart(one.colour, block) }))
			.sort((a, b) => b.far - a.far);
		const most = byDistance[Math.floor(found.length * 0.05)].far;
		const inked = byDistance.filter(({ far }) => far > most * 0.6);
		const rows = new Map();
		for (const { row } of inked) rows.set(row, (rows.get(row) ?? 0) + 1);
		// a row with a pixel or two is an edge, or the letter next to it
		const wide = (letter.px * width) / innerWidth;
		const own = [...rows].filter(([, n]) => n > wide * 0.12);
		const at = own.map(([row]) => row);
		const colour = [0, 1, 2].map((c) =>
			middleOf(inked.map((one) => one.colour[c])),
		);
		const tall = at.length
			? ((Math.max(...at) - Math.min(...at) + 1) * innerWidth) / width
			: 0;
		return { colour, block, tall };
	}

	// ---- outlines

	const CELL = 4;
	const wide = Math.floor(width / CELL);
	const high = Math.floor(height / CELL);

	/** The cells that change when somebody is taken away: that is where they are. */
	function whereIs(who) {
		if (!__comeTrue.draw(who)) return null;
		readInto(other);
		const mask = new Uint8Array(wide * high);
		let count = 0;
		for (let y = 0; y < high; y++) {
			for (let x = 0; x < wide; x++) {
				let changed = 0;
				for (const [u, v] of [
					[0, 0],
					[2, 2],
					[0, 2],
					[2, 0],
				]) {
					const at = ((y * CELL + v) * width + x * CELL + u) * 4;
					const difference =
						Math.abs(picture[at] - other[at]) +
						Math.abs(picture[at + 1] - other[at + 1]) +
						Math.abs(picture[at + 2] - other[at + 2]);
					if (difference > 14) changed++;
				}
				if (changed < 3) continue;
				mask[y * wide + x] = 1;
				count++;
			}
		}
		return { mask, count };
	}

	function lab([r, g, b]) {
		const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
		const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
		const y = f(light(r, g, b));
		const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
		return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
	}

	/** The mean colour of the cells round this one, of them and not of them. */
	function sidesOf(mask, x, y) {
		const inside = [0, 0, 0, 0];
		const outside = [0, 0, 0, 0];
		for (let v = -2; v <= 2; v++) {
			for (let u = -2; u <= 2; u++) {
				const cell = (y + v) * wide + x + u;
				const at = (((y + v) * CELL + 1) * width + (x + u) * CELL + 1) * 4;
				const side = mask[cell] ? inside : outside;
				for (let c = 0; c < 3; c++) side[c] += linear[picture[at + c]];
				side[3]++;
			}
		}
		if (outside[3] < 3) return null;
		return [inside, outside].map(([r, g, b, n]) => [r / n, g / n, b / n]);
	}

	/** The middle of the lowest part of somebody, in CSS pixels. */
	function feetOf(mask) {
		const lowest = mask.indexOf(1);
		const row = Math.floor(lowest / wide);
		const under = [];
		for (let y = row; y < Math.min(high, row + 4); y++) {
			for (let x = 0; x < wide; x++) if (mask[y * wide + x]) under.push(x);
		}
		const toCss = (CELL * innerWidth) / width;
		return { x: middleOf(under) * toCss, y: innerHeight - row * toCss };
	}

	function outline(who) {
		const found = whereIs(who);
		if (!found || found.count < stands.fewestCells) return null;
		const { mask, count } = found;
		let edge = 0;
		let seen = 0;
		for (let y = 2; y < high - 2; y++) {
			for (let x = 2; x < wide - 2; x++) {
				const cell = y * wide + x;
				if (!mask[cell]) continue;
				const isInside =
					mask[cell - 1] &&
					mask[cell + 1] &&
					mask[cell - wide] &&
					mask[cell + wide];
				if (isInside) continue;
				const sides = sidesOf(mask, x, y);
				if (!sides) continue;
				edge++;
				const [a, b] = sides;
				const [p, q] = [lab(a), lab(b)];
				const isSeen =
					ratio(light(...a), light(...b)) >= stands.contrast ||
					apart(p, q) >= stands.colour;
				if (isSeen) seen++;
			}
		}
		if (!edge) return null;
		return {
			share: seen / edge,
			px: Math.round(Math.sqrt(count) * CELL),
			feet: feetOf(mask),
		};
	}

	function shapes(whos) {
		__comeTrue.draw();
		readInto(picture);
		const drawing = document.createElement("canvas");
		Object.assign(drawing, { width: wide, height: high });
		const context = drawing.getContext("2d");
		context.fillStyle = "#fff";
		context.fillRect(0, 0, wide, high);
		context.fillStyle = "#000";
		for (const who of whos) {
			const found = whereIs(who);
			found?.mask.forEach((is, cell) => {
				if (!is) return;
				const row = high - 1 - Math.floor(cell / wide);
				context.fillRect(cell % wide, row, 1, 1);
			});
		}
		__comeTrue.draw();
		return drawing.toDataURL("image/png").split(",")[1];
	}

	window.__look = {
		read: () => readInto(picture),
		changes,
		follow,
		forget,
		contrast,
		ink,
		outline,
		shapes,
	};
}
