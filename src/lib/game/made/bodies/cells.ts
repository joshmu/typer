// Written by scripts/game/port. The next run writes over any change made here.
import * as THREE from "three";

/**
 * The cells that scale, rock, forged steel and crazed lacquer are cut from,
 * looked up and not worked out: for every small box of a block of them, which
 * three points are nearest and where. The distances are then exact, so a hair
 * crack stays a hair; asking eleven neighbours at every point of the picture
 * was half of what a dragon cost.
 */
const P = 6;
const V = 8;
const N = P * V;
const K = 3;
let made: THREE.Data3DTexture | null = null;
let making: Generator<void, THREE.Data3DTexture> | null = null;
/**
 * Made in pieces of a few milliseconds while there is nothing else to do. All
 * at once, in the frame that first asks for the long shader, it held that frame
 * up by a tenth of a second.
 */
export async function cellsReady() {
	while (!made) {
		const t = performance.now();
		while (!made && performance.now() - t < 4) {
			step();
		}
		await new Promise((f) => setTimeout(f));
	}
	return made;
}
const step = () => {
	making ??= make();
	const n = making.next();
	if (n.done) {
		made = n.value;
	}
};
export const cellMap = () => {
	while (!made) {
		step();
	}
	return made;
};
function* make(): Generator<void, THREE.Data3DTexture> {
	const r = (() => {
		let a = 77;
		return () => {
			a = (a + 0x6d2b79f5) | 0;
			let t = Math.imul(a ^ (a >>> 15), 1 | a);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	})();
	/*
	 * on a grid of sixty-fourths, so that two boxes side by side agree to the
	 * last bit about where a point is
	 */
	const at = new Int16Array(P * P * P * 4);
	for (let i = 0; i < at.length; i++) {
		at[i] = Math.floor(r() * (i % 4 === 3 ? 256 : 64));
	}
	const d = new Uint8Array(N * N * N * K * 4);
	const best = new Float64Array(K);
	const who = new Int32Array(K * 4);
	for (let z = 0; z < N; z++) {
		for (let y = 0; y < N; y++) {
			if (y % 6 === 0) {
				yield;
			}
			for (let x = 0; x < N; x++) {
				best.fill(1e9);
				const cx = Math.floor(x / V);
				const cy = Math.floor(y / V);
				const cz = Math.floor(z / V);
				const px = x * 8 + 4;
				const py = y * 8 + 4;
				const pz = z * 8 + 4;
				for (let k = -1; k < 2; k++) {
					for (let j = -1; j < 2; j++) {
						for (let i = -1; i < 2; i++) {
							const o =
								(((cz + k + P) % P) * P * P +
									((cy + j + P) % P) * P +
									((cx + i + P) % P)) *
								4;
							const dx = (cx + i) * 64 + at[o] - px;
							const dy = (cy + j) * 64 + at[o + 1] - py;
							const dz = (cz + k) * 64 + at[o + 2] - pz;
							const l = dx * dx + dy * dy + dz * dz;
							let s = K;
							while (s > 0 && l < best[s - 1]) {
								s--;
							}
							if (s === K) {
								continue;
							}
							for (let t = K - 1; t > s; t--) {
								best[t] = best[t - 1];
								for (let c = 0; c < 4; c++) {
									who[t * 4 + c] = who[t * 4 - 4 + c];
								}
							}
							best[s] = l;
							who[s * 4] = dx;
							who[s * 4 + 1] = dy;
							who[s * 4 + 2] = dz;
							who[s * 4 + 3] = at[o + 3];
						}
					}
				}
				for (let s = 0; s < K; s++) {
					const o = ((s * N + z) * N * N + y * N + x) * 4;
					for (let c = 0; c < 4; c++) {
						d[o + c] =
							c === 3
								? who[s * 4 + 3]
								: Math.max(0, Math.min(255, who[s * 4 + c] + 128));
					}
				}
			}
		}
	}
	const t = new THREE.Data3DTexture(d, N, N, N * K);
	t.format = THREE.RGBAFormat;
	t.type = THREE.UnsignedByteType;
	t.minFilter = t.magFilter = THREE.NearestFilter;
	t.unpackAlignment = 4;
	t.needsUpdate = true;
	return t;
}
/** x is how near the edge between two cells, y a number for this one. */
export const CELLS = /* glsl */ `
	uniform highp sampler3D uCells;
	vec2 cells( vec3 p ) {
		vec3 v = p * ${V}.0;
		vec3 i = floor( v );
		vec3 f = ( v - i - 0.5 ) * 8.0;
		ivec3 t = ivec3( mod( i, ${N}.0 ) );
		vec4 a = texelFetch( uCells, t, 0 ) * 255.0, b = texelFetch( uCells, t + ivec3( 0, 0, ${N} ), 0 ) * 255.0, c = texelFetch( uCells, t + ivec3( 0, 0, ${2 * N} ), 0 ) * 255.0;
		f += 128.0;
		vec3 d = vec3( distance( a.xyz, f ), distance( b.xyz, f ), distance( c.xyz, f ) );
		float lo = min( d.x, min( d.y, d.z ) );
		return vec2( ( max( min( d.x, d.y ), min( max( d.x, d.y ), d.z ) ) - lo ) / 64.0, ( lo == d.x ? a.w : lo == d.y ? b.w : c.w ) / 255.0 );
	}
`;
