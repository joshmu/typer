// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Wheat that gives way. The land round the rider is a net of springs: each cell
 * is how far the stalks there lean, how fast they are leaning, and how much has
 * been trodden flat. A blow, a falling slab or a foot pushes them; they swing
 * back past upright, twice or so, and come to rest. What was flattened gets up
 * slowly, and never quite. The graphics card reads the net as a picture, so a
 * thousand stalks cost nothing here. The net is a ring: as the rider goes on,
 * cells behind him are used again in front.
 */
import * as THREE from "three";
import { Air } from "./air";
export const NX = 128,
	NZ = 44,
	DX = 0.8,
	DZ = 0.95;
const K = 62;
/** 1.25 swings a second. */
const DAMP = 2.3;
const REST = 0.0025;
export class Field {
	readonly texture: THREE.DataTexture;
	readonly uniforms: { uField: { value: THREE.DataTexture } };
	private d: Float32Array;
	private vx: Float32Array;
	private vz: Float32Array;
	private cx: Int32Array;
	private cz: Int32Array;
	private hot: Uint8Array;
	/** Cells still moving. */
	awake = 0;
	private changed = true;
	private any = false;
	constructor() {
		const n = NX * NZ;
		this.d = new Float32Array(n * 4);
		this.vx = new Float32Array(n);
		this.vz = new Float32Array(n);
		this.cx = new Int32Array(NX).fill(1 << 30);
		this.cz = new Int32Array(NZ).fill(1 << 30);
		this.hot = new Uint8Array(n);
		const t = new THREE.DataTexture(
			this.d,
			NX,
			NZ,
			THREE.RGBAFormat,
			THREE.FloatType,
		);
		t.magFilter = t.minFilter = THREE.LinearFilter;
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.needsUpdate = true;
		this.texture = t;
		this.uniforms = { uField: { value: t } };
	}
	clear() {
		this.d.fill(0);
		this.vx.fill(0);
		this.vz.fill(0);
		this.hot.fill(0);
		this.odd = this.half = 0;
		this.cx.fill(1 << 30);
		this.cz.fill(1 << 30);
		this.changed = true;
	}
	/** Cells that have come round to a new place forget the old one. */
	centre(x: number, z: number) {
		const a = Math.floor(x / DX) - 44;
		const b = Math.floor(z / DZ) - 28;
		for (let i = a; i < a + NX; i++) {
			const k = ((i % NX) + NX) % NX;
			if (this.cx[k] !== i) {
				this.cx[k] = i;
				for (let r = 0; r < NZ; r++) {
					this.wipe(r * NX + k);
				}
			}
		}
		for (let i = b; i < b + NZ; i++) {
			const k = ((i % NZ) + NZ) % NZ;
			if (this.cz[k] !== i) {
				this.cz[k] = i;
				for (let c = 0; c < NX; c++) {
					this.wipe(k * NX + c);
				}
			}
		}
	}
	private wipe(i: number) {
		const d = this.d;
		if (d[i * 4] || d[i * 4 + 1] || d[i * 4 + 2]) {
			this.changed = true;
		}
		d[i * 4] =
			d[i * 4 + 1] =
			d[i * 4 + 2] =
			d[i * 4 + 3] =
			this.vx[i] =
			this.vz[i] =
			this.hot[i] =
				0;
	}
	/**
	 * Something solid is here, this wide, moving this fast: stalks are pushed out
	 * from under it and flattened by `flat` (0 to 1).
	 */
	press(x: number, z: number, r: number, vx: number, vz: number, flat: number) {
		const a = Math.floor((x - r) / DX);
		const b = Math.ceil((x + r) / DX);
		const c = Math.floor((z - r) / DZ);
		const e = Math.ceil((z + r) / DZ);
		const d = this.d;
		for (let j = c; j <= e; j++) {
			for (let i = a; i <= b; i++) {
				const kx = ((i % NX) + NX) % NX;
				const kz = ((j % NZ) + NZ) % NZ;
				if (this.cx[kx] !== i || this.cz[kz] !== j) {
					continue;
				}
				const px = (i + 0.5) * DX - x;
				const pz = (j + 0.5) * DZ - z;
				const l = Math.hypot(px, pz) / r;
				if (l > 1.25) {
					continue;
				}
				const q = Math.min(1, (1.25 - l) * 2.5);
				const k = kz * NX + kx;
				const s = 4.5 / (l * r + 0.4);
				this.vx[k] += (px * s * 0.35 + vx * 0.8) * q;
				this.vz[k] += (pz * s * 0.35 + vz * 0.8) * q;
				if (flat > 0) {
					const f = q * flat;
					if (f > d[k * 4 + 2]) {
						d[k * 4 + 2] += (f - d[k * 4 + 2]) * 0.5;
					}
				}
				this.hot[k] = 1;
				this.any = true;
			}
		}
	}
	private busy = 0;
	private odd = 0;
	private half = 0;
	step(dt: number, air: Air) {
		const h = dt * 2;
		const { d, vx, vz, hot } = this;
		let live = false;
		for (const b of air.blows) {
			if (b.t < 5) {
				live = true;
			}
		}
		this.busy = live ? 1.5 : Math.max(0, this.busy - dt);
		if (!live && !this.any) {
			this.awake = 0;
			return;
		}
		let up = 0;
		const keep = Math.exp(-DAMP * h);
		const mend = Math.exp(-h * 0.02);
		/* every other row each step, for twice as long: stalks are slow */
		this.odd ^= 1;
		for (let r = this.odd; r < NZ; r += 2) {
			const z = (this.cz[r] + 0.5) * DZ;
			for (let c = 0; c < NX; c++) {
				const i = r * NX + c;
				const x = (this.cx[c] + 0.5) * DX;
				let fx = 0;
				let fz = 0;
				if (live) {
					for (let q = 0; q < 4; q++) {
						const b = air.blows[q];
						if (b.t > 5) {
							continue;
						}
						const ax = x - b.x;
						const az = z - b.z;
						const far = b.t * 34 + 1;
						const past = (b.t - 0.72) / 0.0789;
						/* it has not come, or it has gone by */
						const d2 = ax * ax + az * az;
						if (d2 > far * far || (past > 0 && d2 < past * past)) {
							continue;
						}
						const l = Math.sqrt(d2) + 0.3;
						const p = Air.pulse(b, l);
						if (p) {
							const k = (p * 62) / l;
							fx += ax * k;
							fz += az * k;
							hot[i] = 1;
						}
					}
				}
				if (!hot[i]) {
					continue;
				}
				const o = i * 4;
				vx[i] = (vx[i] + (fx - K * d[o]) * h) * keep;
				vz[i] = (vz[i] + (fz - K * d[o + 1]) * h) * keep;
				let a = d[o] + vx[i] * h;
				let b = d[o + 1] + vz[i] * h;
				const l = a * a + b * b;
				if (l > 1.96) {
					/* flat on the ground: it can go no further */
					const k = 1.4 / Math.sqrt(l);
					a *= k;
					b *= k;
					vx[i] *= 0.4;
					vz[i] *= 0.4;
				}
				d[o] = a;
				d[o + 1] = b;
				d[o + 2] *= mend;
				if (l < REST * REST && vx[i] * vx[i] + vz[i] * vz[i] < 0.0004) {
					hot[i] = 0;
					d[o] = d[o + 1] = 0;
					vx[i] = vz[i] = 0;
				} else {
					up++;
				}
			}
		}
		this.awake = up + this.half;
		this.half = up;
		this.any = this.awake > 0;
		this.changed = true;
	}
	/** Hand it to the graphics card, if anything moved. */
	show() {
		if (this.changed) {
			this.texture.needsUpdate = true;
			this.changed = false;
		}
	}
	/** How far the stalks lean here, for measuring. */
	lean(x: number, z: number) {
		const i = Math.floor(x / DX);
		const j = Math.floor(z / DZ);
		const k = (((j % NZ) + NZ) % NZ) * NX + (((i % NX) + NX) % NX);
		return Math.hypot(this.d[k * 4], this.d[k * 4 + 1]);
	}
}
/**
 * For the vertex shader of anything that grows. xy: how far it leans in x and
 * z, radians. z: how flat it has been trodden.
 */
export const FIELD = /* glsl */ `
	uniform sampler2D uField;
	vec3 leaning( vec2 q ) {
		return texture2D( uField, q / vec2( ${(NX * DX).toFixed(3)}, ${(NZ * DZ).toFixed(3)} ) ).xyz;
	}
`;
