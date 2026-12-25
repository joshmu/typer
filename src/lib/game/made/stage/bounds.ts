// Written by scripts/game/port. The next run writes over any change made here.
/**
 * What each of them really takes up as he is drawn now, standing as he is by
 * nature: front and back along the road, lowest and highest, across it; and how
 * large his file says he is then. Read off the bodies with `boxes_tmp.mjs`;
 * `feet.ts` still says what the old cast took up, and the road is laid by that.
 */
export const REAL: Record<
	string,
	readonly [
		x0: number,
		x1: number,
		y0: number,
		y1: number,
		z0: number,
		z1: number,
		drawn: number,
	]
> = {
	wolf: [-3.05, 3.53, 0.01, 3.02, -0.91, 0.69, 1.28],
	whale: [-4.79, 5.33, 0, 6.09, -2.67, 2.56, 0.95],
	shrine: [-2.06, 2.19, 0, 5.07, -2.07, 2.19, 0.78],
	harpy: [-1.84, 2.33, 0.55, 5.34, -5.52, 4.84, 1.45],
	demon: [-2.32, 0.97, 0, 4.59, -1.34, 2.17, 0.86],
	boar: [-4, 2.45, 0, 3.63, -1.65, 2.96, 1.05],
	slime: [-2.89, 2.56, 0, 2.68, -0.92, 1.09, 1.15],
	hornet: [-3.31, 1.32, 0.17, 5.54, -1.02, 1.42, 1.45],
	shark: [-3.2, 4.52, 0, 3.58, -2.39, 2.46, 1.35],
	mech: [-1.46, 1.02, 0, 3.94, -1.33, 1.91, 0.82],
	lantern: [-1.12, 1.22, 0, 4.24, -1.06, 1.1, 1.42],
	scarecrow: [-1.39, 1.4, 0, 3.75, -1.44, 1.98, 1.16],
	firefly: [-1.29, 1.26, 0.34, 3.49, -1.41, 0.77, 1.2],
	wisp: [-1.07, 1.29, 1.07, 3.61, -2.71, 1.42, 1.25],
	train: [-3.37, 4.91, 0, 3.31, -5.04, 2.31, 0.88],
	dragon: [-5.12, 3.67, 0, 4.6, -3.86, 2.56, 0.95],
	samurai: [-1.24, 1, 0, 4.43, -1.2, 1.27, 0.8],
	moon: [-2.28, 2.41, 0, 4.15, -1.61, 1.53, 0.76],
	kite: [-2.27, 3.61, 0.78, 5.74, -1.78, 1.29, 0.95],
	ghost: [-2.7, 1.45, 0.28, 5.13, -1.7, 1.69, 1.12],
	yeti: [-3.56, 2.06, 0, 4.4, -2.14, 3.74, 1.22],
	river: [-5.08, 5.52, 0, 5.62, -2.14, 1.84, 0.88],
	tree: [-2.6, 2.22, 0, 4.81, -2.66, 3.16, 0.82],
	spider: [-3.35, 3.39, 0, 4.52, -2.52, 2.49, 1.45],
	editor: [-2.83, 1.72, 0, 4.05, -2.21, 2.64, 1],
};
