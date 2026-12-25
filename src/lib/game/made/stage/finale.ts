// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The last word of a ride that got away. The full stop has been the black sun
 * over the last page; now it is only what it is: the dot at the end of the
 * line. Every letter of the word that is typed stands in ink on the sky, as
 * high as a house, and takes its ink from the stop, which has to move over for
 * it: it rolls along the line in front of the word, smaller each time, and the
 * light it kept out comes in behind it. When the word is whole there is hardly
 * any of it left. It waits where a full stop would go. Then it rolls off the
 * edge of the page, and nothing follows. Two draws and one small picture that
 * is drawn again at each letter.
 */
import * as THREE from "three";
import type { Stage } from "./stage";

const W = 2048;
const H = 512;
const SIZE = 400;
const BASE = 352;
const FAR = 215;
export const PAPER = 0xefe6d0;
const INK = "#0b0a09";
const DIR = new THREE.Vector3();
const AT = new THREE.Vector3();
const RIGHT = new THREE.Vector3();
const UP = new THREE.Vector3();
const C = new THREE.Color();
const C2 = new THREE.Color();
const damp = (a: number, b: number, k: number, dt: number) =>
	b + (a - b) * Math.exp(-k * dt);
const ease = (a: number, b: number, x: number) => {
	const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
export class Finale {
	private cv = document.createElement("canvas");
	private g = this.cv.getContext("2d") as CanvasRenderingContext2D;
	private tex: THREE.CanvasTexture;
	private plane: THREE.Mesh;
	private dot: THREE.Mesh;
	private page: THREE.Mesh;
	private text = "";
	private n = 0;
	private xs: number[] = [];
	private t = 0;
	get age() {
		return this.t;
	}
	private last = 0;
	/** Seconds since the word was whole, or -1. */
	whole = -1;
	/** How much light there is. */
	light = 0;
	private x = 0;
	private y = 0;
	private r = 1;
	private v = 0;
	private yaw = 0;
	private pitch = 0;
	private sky: { mist: number; top: number };
	constructor(private s: Stage) {
		this.cv.width = W;
		this.cv.height = H;
		this.tex = new THREE.CanvasTexture(this.cv);
		this.tex.colorSpace = THREE.SRGBColorSpace;
		this.tex.anisotropy = 4;
		this.tex.generateMipmaps = false;
		this.tex.minFilter = THREE.LinearFilter;
		const flat = (
			g: THREE.BufferGeometry,
			o: THREE.MeshBasicMaterialParameters,
			order: number,
		) => {
			const m = new THREE.Mesh(
				g,
				new THREE.MeshBasicMaterial({
					fog: false,
					depthWrite: false,
					transparent: true,
					...o,
				}),
			);
			m.renderOrder = order;
			m.frustumCulled = false;
			s.scene.add(m);
			return m;
		};
		/*
		 * drawn before what is solid would be right; they are far, so the depth of
		 * what is nearer keeps them behind it
		 */
		this.page = flat(
			new THREE.PlaneGeometry(1, 1),
			{ color: PAPER, opacity: 0 },
			-30,
		);
		this.plane = flat(new THREE.PlaneGeometry(1, 1), { map: this.tex }, -20);
		this.dot = flat(new THREE.CircleGeometry(1, 72), { color: 0x0b0a09 }, -19);
		this.sky = { mist: s.country.skyTo.mist, top: s.country.skyTo.top };
	}
	/** So much of it has been typed. */
	said(text: string, n: number) {
		if (text !== this.text) {
			this.text = text;
			const { g } = this;
			g.font = `800 ${SIZE}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
			const wide = g.measureText(text).width;
			this.xs = Array.from(
				{ length: text.length + 1 },
				(_, i) => g.measureText(text.slice(0, i)).width - wide / 2,
			);
		}
		if (n === this.n) {
			return;
		}
		if (n > this.n) {
			this.last = this.t;
		}
		this.n = n;
		this.draw();
		if (n >= text.length && this.whole < 0) {
			this.whole = 0;
		}
	}
	private draw() {
		const { g } = this;
		g.clearRect(0, 0, W, H);
		g.font = `800 ${SIZE}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
		g.fillStyle = INK;
		g.textBaseline = "alphabetic";
		g.fillText(this.text.slice(0, this.n), W / 2 + this.xs[0], BASE);
		this.tex.needsUpdate = true;
	}
	update(dt: number, camera: THREE.PerspectiveCamera) {
		this.t += dt;
		if (this.whole >= 0) {
			this.whole += dt;
		}
		const { country } = this.s;
		const p = this.text ? this.n / this.text.length : 0;
		this.light = damp(
			this.light,
			this.whole >= 0 ? 1 : 0.12 + 0.62 * p,
			this.whole >= 0 ? 1.6 : 3,
			dt,
		);
		// it hangs over the country and not on the glass: it comes round after the
		// camera, late
		camera.getWorldDirection(DIR);
		const yaw = Math.atan2(DIR.x, DIR.z);
		const pitch = Math.asin(DIR.y);
		const first = this.t <= dt * 1.5;
		const turn = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
		const e = first ? 1 : 1 - Math.exp(-dt * 2.4);
		this.yaw += turn * e;
		this.pitch += (pitch - this.pitch) * e;
		const half = Math.tan((camera.fov * Math.PI) / 360) * FAR;
		const wide = half * camera.aspect;
		DIR.set(
			Math.sin(this.yaw) * Math.cos(this.pitch),
			Math.sin(this.pitch),
			Math.cos(this.yaw) * Math.cos(this.pitch),
		);
		RIGHT.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
		UP.crossVectors(RIGHT, DIR).normalize();
		const k = Math.min(
			(wide * 1.62) /
				Math.max(400, (this.xs[this.text.length] ?? 400) * 2 + SIZE * 0.9),
			(half * 0.95) / SIZE,
		);
		/* metres to a dot of the picture */
		const at = (m: THREE.Mesh, x: number, y: number, away: number) => {
			m.position
				.copy(camera.position)
				.addScaledVector(DIR, FAR + away)
				.addScaledVector(RIGHT, x)
				.addScaledVector(UP, y);
			m.quaternion.setFromRotationMatrix(
				M.makeBasis(RIGHT, UP, AT.copy(DIR).negate()),
			);
		};
		const up = half * 0.3;
		at(this.plane, 0, up, 0);
		this.plane.scale.set(W * k, H * k, 1);
		at(this.page, 0, 0, 24);
		this.page.scale.set(wide * 3.4, half * 3.4, 1);
		(this.page.material as THREE.MeshBasicMaterial).opacity = this.light;
		// the stop
		const small = SIZE * 0.082 * k;
		const line = up + (H / 2 - BASE) * k;
		if (first) {
			AT.copy(country.stopAt).sub(camera.position);
			const d = AT.dot(DIR);
			this.x = (AT.dot(RIGHT) / d) * FAR;
			this.y = (AT.dot(UP) / d) * FAR;
			this.r = (country.stopR / d) * FAR;
			country.stopGone = true;
			this.r0 = this.r;
		}
		const off = this.whole > 1.5;
		const left = 1 - p;
		const r = Math.max(small, this.r0 * 0.62 * left ** 0.8);
		const x = (this.xs[this.n] ?? 0) * k + SIZE * 0.05 * k + r;
		const y = line + r;
		const q = first ? 0 : 1 - Math.exp(-dt * 9);
		this.r += (r - this.r) * q;
		if (!off) {
			this.x += (x - this.x) * q;
			this.y += (y - this.y) * q;
		} else {
			this.v += dt * wide * 0.55;
			this.x += this.v * dt;
			const over = this.x - wide * 0.86;
			if (over > 0) {
				this.drop += dt * half * 3;
			}
			this.y -= this.drop * dt;
		}
		at(this.dot, this.x, this.y, -1);
		this.dot.scale.setScalar(this.r);
		this.dot.visible = this.x < wide * 1.2 && this.y > -half * 1.3;
		country.stopAt.copy(this.dot.position);
		country.stopR = this.r;
		const { mist, top } = this.sky;
		const sky = country.skyTo;
		sky.mist = C.setHex(mist).lerp(C2.setHex(PAPER), this.light).getHex();
		sky.top = C.setHex(top).lerp(C2.setHex(0xe4dcc8), this.light).getHex();
		void ease;
		void this.last;
	}
	private r0 = 1;
	private drop = 0;
	dispose() {
		for (const m of [this.page, this.plane, this.dot]) {
			m.removeFromParent();
			m.geometry.dispose();
			(m.material as THREE.Material).dispose();
		}
		this.tex.dispose();
		this.s.country.stopGone = false;
	}
}
const M = new THREE.Matrix4();
