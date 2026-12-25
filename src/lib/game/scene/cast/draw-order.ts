import * as THREE from "three";

/** How many steps a body is cut into from nose to tail. */
const STEPS = 48;
/** A triangle longer than this share of the body belongs to no step. There are few of them. */
const LONG = 0.08;
/** How far a change may be ahead of its own line, because the line is ragged. In the file's units. */
const RAGGED = 0.1;

/**
 * One skin, its triangles in order from nose to tail, so that part of a body can be drawn while it changes from one skin to another.
 *
 * The list of triangles holds: what is worn (cap and bow), the long ones, the rest in order, the long ones again, and what is worn
 * again. So any run of it that starts at the front or stops at the back has the long ones, and may have what is worn or leave it out.
 */
export interface SkinMesh {
	geometry: THREE.BufferGeometry;
	/** How many numbers of the list are what is worn, and how many are long triangles. */
	worn: number;
	wide: number;
	/** The long ones and the rest in order: all of it but what is worn. */
	body: number;
	/** For each step: how much of the rest comes before it. */
	upto: Int32Array;
	/** The nearest to the nose that anything from this step on reaches, and the nearest to the tail that anything up to it does. */
	from: Float32Array;
	to: Float32Array;
}

/** `lists` are drawn whatever is worn. `start` and `end` are where the body begins and ends along x. */
export function orderAlong(
	points: THREE.BufferGeometry,
	lists: ArrayLike<number>[],
	worn: ArrayLike<number>,
	start: number,
	end: number,
): SkinMesh {
	const position = points.attributes.position.array;
	const span = end - start;
	const perUnit = STEPS / (3 * span);
	const stepOf = (a: number, b: number, c: number) =>
		Math.max(
			0,
			Math.min(STEPS - 1, Math.floor((a + b + c - 3 * start) * perUnit)),
		);

	const upto = new Int32Array(STEPS + 1);
	let wide = 0;
	for (const list of lists) {
		for (let i = 0; i < list.length; i += 3) {
			const a = position[list[i] * 3];
			const b = position[list[i + 1] * 3];
			const c = position[list[i + 2] * 3];
			if (Math.max(a, b, c) - Math.min(a, b, c) > span * LONG) {
				wide += 3;
			} else {
				upto[stepOf(a, b, c) + 1] += 3;
			}
		}
	}
	for (let step = 0; step < STEPS; step++) {
		upto[step + 1] += upto[step];
	}

	const inOrder = upto[STEPS];
	const order = new Uint16Array(inOrder + 2 * (worn.length + wide));
	order.set(worn, 0);
	order.set(worn, worn.length + wide + inOrder + wide);
	const from = new Float32Array(STEPS + 1).fill(1e9);
	const to = new Float32Array(STEPS + 1).fill(-1e9);
	const next = upto.slice();
	let nextWide = worn.length;
	for (const list of lists) {
		for (let i = 0; i < list.length; i += 3) {
			const a = position[list[i] * 3];
			const b = position[list[i + 1] * 3];
			const c = position[list[i + 2] * 3];
			const low = Math.min(a, b, c);
			const high = Math.max(a, b, c);
			if (high - low > span * LONG) {
				for (let corner = 0; corner < 3; corner++) {
					order[nextWide] = list[i + corner];
					order[nextWide + wide + inOrder] = list[i + corner];
					nextWide++;
				}
				continue;
			}
			const step = stepOf(a, b, c);
			const place = worn.length + wide + next[step];
			next[step] += 3;
			order[place] = list[i];
			order[place + 1] = list[i + 1];
			order[place + 2] = list[i + 2];
			from[step] = Math.min(from[step], low);
			to[step] = Math.max(to[step], high);
		}
	}
	for (let step = STEPS - 1; step >= 0; step--) {
		from[step] = Math.min(from[step], from[step + 1]);
	}
	for (let step = 1; step <= STEPS; step++) {
		to[step] = Math.max(to[step], to[step - 1]);
	}

	const geometry = new THREE.BufferGeometry();
	for (const [name, attribute] of Object.entries(points.attributes)) {
		geometry.setAttribute(name, attribute);
	}
	geometry.setIndex(new THREE.BufferAttribute(order, 1));
	return {
		geometry,
		worn: worn.length,
		wide,
		body: wide + inOrder,
		upto,
		from,
		to,
	};
}

/** Draw all of it. */
export function drawWhole(skin: SkinMesh, isDressed: boolean) {
	const worn = isDressed ? skin.worn : 0;
	skin.geometry.setDrawRange(skin.worn - worn, worn + skin.body);
}

/** Draw from the nose to `line`, which is as far as the new skin has got. */
export function drawBefore(skin: SkinMesh, line: number, isDressed: boolean) {
	const worn = isDressed ? skin.worn : 0;
	let step = skin.from.length - 2;
	while (step > 0 && skin.from[step] > line + RAGGED) {
		step--;
	}
	skin.geometry.setDrawRange(
		skin.worn - worn,
		worn + skin.wide + skin.upto[step + 1],
	);
}

/** Draw from `line` to the tail, which is what is left of the old skin. */
export function drawAfter(skin: SkinMesh, line: number, isDressed: boolean) {
	const worn = isDressed ? skin.worn : 0;
	const last = skin.from.length - 1;
	let step = 0;
	while (step < last - 1 && skin.to[step] < line - RAGGED) {
		step++;
	}
	skin.geometry.setDrawRange(
		skin.worn + skin.wide + skin.upto[step],
		skin.body - skin.upto[step] + worn,
	);
}
