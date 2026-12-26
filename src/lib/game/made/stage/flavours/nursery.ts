// Written by scripts/game/port. The next run writes over any change made here.
/**
 * The nursery. True dark. There is no light here but the one you type by: each
 * letter burns for a second and a half where it stands and goes out, and what
 * is near it can be seen for that long. A stitch as long as a man, a finger, a
 * fold that is breathing. A word is a flare: it goes up off the road, over the
 * bed, drifts along what is lying there, and goes out. What is lying there
 * hears you. Mistakes and speed are noise; its breath comes quicker, and if it
 * goes on, the eye opens, slowly, only as far as it needs to, and looks at the
 * light.
 */
import * as THREE from "three";
import { EYE_AT, EYE_R, MOUTH, NOSTRIL, TURN } from "../../places/sleeper";
import { AIR_DATA, AIR_GLSL, LAMPS } from "../../road/light";
import type { Stage } from "../stage";
import { clamp, ease, type Flavour, lerp, type World } from "./types";

const CANDLE = new THREE.Color(1.0, 0.56, 0.22);
const EMBER = new THREE.Color(1.0, 0.2, 0.03);
const C = new THREE.Color();
const V = new THREE.Vector3();
const W = new THREE.Vector3();
const E = new THREE.Euler();
/** Letters that are still burning. */
interface Wick {
	x: number;
	y: number;
	z: number;
	at: number;
	k: number;
	hue: THREE.Color;
}
const TAIL = 6;
const LIFE = 1.55;
let wicks: Wick[] = [];
let count = 0;
const near = new THREE.Vector3();
let started = false;
const flare = {
	from: new THREE.Vector3(),
	at: new THREE.Vector3(),
	t: 99,
	hue: new THREE.Color(),
	size: 1,
	still: false,
	sink: false,
	pulse: false,
	k: 0,
	/**
	 * How many there have been here: the first shows an eyelash, the third a
	 * face.
	 */
	n: 0,
};
const COLD = new THREE.Color(0.56, 0.64, 0.78);
const rimAt = new THREE.Vector3();
let rimK = 0;
const shade = {
	at: new THREE.Vector3(),
	to: new THREE.Vector3(),
	fov: 112,
	far: 120,
};
let open = 0;
let lids: Lid[] = [];
let breath: Breath | null = null;
let glow: number[] = [];
let stage_: Stage | null = null;

/**
 * One eye, laid over the lid: only the slit of it is drawn, and only what a
 * lamp shows of it.
 */
interface Lid {
	mesh: THREE.Mesh;
}
const eyeUniforms = {
	uOpen: { value: 0 },
	uLook: { value: new THREE.Vector2() },
	uAir: { value: AIR_DATA },
};
/* only the one on this side: the other is behind the nose */
const EYES: [number, number, number][] = [EYE_AT];
/**
 * From the sleeper's own model to where its parts are once it has been turned
 * on its side.
 */
const turned = (p: readonly number[], out: THREE.Vector3) => {
	const c = Math.cos(TURN);
	const s = Math.sin(TURN);
	return out.set(p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c);
};
const eyeMaterial = () =>
	new THREE.ShaderMaterial({
		uniforms: eyeUniforms,
		toneMapped: true,
		side: THREE.DoubleSide,
		vertexShader: `
			varying vec3 vP;
			varying vec3 vW;
			varying vec3 vN;
			void main() {
				vP = position;
				vec4 w = modelMatrix * vec4( position, 1.0 );
				vW = w.xyz;
				vN = normalize( mat3( modelMatrix ) * position );
				vec4 mv = viewMatrix * w;
				gl_Position = projectionMatrix * mv;
				/* it lies a little deep in the lid */ vec4 nearer = projectionMatrix * vec4( mv.xyz * ( 1.0 - 9.0 / max( length( mv.xyz ), 14.0 ) ), 1.0 );
				gl_Position.z = nearer.z / nearer.w * gl_Position.w;
			}
		`,
		fragmentShader: `
#include <common>
			${AIR_GLSL}
			${LAMPS}
			uniform float uOpen;
			uniform vec2 uLook;
			varying vec3 vP;
			varying vec3 vW;
			varying vec3 vN;
			void main() {
				float u = vP.z / 0.74;
				float w = pow( max( 1.0 - u * u, 0.0 ), 0.72 );
				float lo = 0.52 - 0.26 * u * u;
				float hi = lo - uOpen * 1.10 * w;
				float x = vP.x;
				/* the lashes of the upper lid go up with it */ float g = ( hi - x ) / 0.34;
				float fan = u * 9.0 + g * u * 2.6;
				float hair = step( abs( fract( fan ) - 0.5 ), 0.30 * ( 1.0 - g ) + 0.03 ) * step( 0.0, g ) * step( g, 0.55 + 0.45 * aN( vec2( floor( fan ) * 1.7, 3.0 ) ) ) * step( 0.12, uOpen ) * step( abs( u ), 0.93 );
				if ( vP.y < 0.0 || abs( u ) > 1.0 || x > lo + 0.02 || ( x < hi && hair < 0.5 ) || uOpen < 0.004 || dot( normalize( vN ), normalize( cameraPosition - vW ) ) < 0.12 ) discard;
				vec3 n = normalize( vN );
				vec3 v = normalize( cameraPosition - vW );
				vec2 q = vec2( x - 0.12 - uLook.x, vP.z - uLook.y );
				float r = length( q * vec2( 1.0, 1.25 ) );
				float a = atan( q.y, q.x );
				vec3 c = mix( vec3( 0.66, 0.66, 0.66 ), vec3( 0.40, 0.20, 0.17 ), smoothstep( 0.55, 1.0, abs( u ) ) * 0.6 );
				float fib = aN( vec2( a * 9.0, r * 5.0 ) );
				c = mix( c, mix( vec3( 0.06, 0.09, 0.13 ), vec3( 0.30, 0.42, 0.52 ), fib ), smoothstep( 0.34, 0.325, r ) );
				c = mix( c, vec3( 0.0 ), smoothstep( 0.345, 0.31, r ) * smoothstep( 0.28, 0.32, r ) * 0.7 );
				c = mix( c, vec3( 0.002 ), smoothstep( 0.17, 0.155, r ) );
				c *= 1.0 - 0.80 * smoothstep( 0.16, 0.0, x - hi );
				c *= smoothstep( 0.0, 0.035, x - hi );
				c *= 0.55 + 0.45 * smoothstep( 0.0, 0.10, lo - x );
				vec3 l = lampLight( vW, n, 1.0 );
				vec3 s = vec3( 0.0 );
				int many = int( uAir[ 32 ].x + 0.5 );
				for ( int i = 0; i < many; i++ ) {
					vec4 H = uAir[ 34 + i * 2 ];
					vec3 d = normalize( uAir[ 33 + i * 2 ].xyz - vW );
					vec3 h = normalize( d + v );
					s += H.rgb * H.w * ( pow( max( dot( n, h ), 0.0 ), 420.0 ) * 2.4 * smoothstep( 0.45, 0.30, r ) + pow( max( dot( n, h ), 0.0 ), 60.0 ) * 0.05 );
				}
				s += l * 2.6 * smoothstep( 0.060, 0.040, length( q - vec2( -0.10, 0.11 ) ) );
				s *= step( hi + 0.02, x );
				gl_FragColor = vec4( c * ( l * 1.9 + 0.006 ) + s, 1.0 );
#include <tonemapping_fragment>
#include <colorspace_fragment>
			}
		`,
	});

/** Breath in the cold: it is not seen until there is a light near it. */
class Breath {
	readonly mesh: THREE.Mesh;
	private a: THREE.InstancedBufferAttribute;
	private b: THREE.InstancedBufferAttribute;
	private i = 0;
	private u = { uTime: { value: 0 }, uAir: { value: AIR_DATA } };
	private t = 0;
	constructor(readonly max = 54) {
		const g = new THREE.InstancedBufferGeometry();
		const q = new THREE.PlaneGeometry(2, 2);
		g.index = q.index;
		g.setAttribute("position", q.getAttribute("position"));
		this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
		this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
		for (let i = 0; i < max; i++) {
			this.a.setXYZW(i, 0, -99, 0, -99);
		}
		g.setAttribute("from", this.a);
		g.setAttribute("fly", this.b);
		g.instanceCount = max;
		const m = new THREE.ShaderMaterial({
			uniforms: this.u,
			transparent: true,
			depthWrite: false,
			toneMapped: false,
			blending: THREE.CustomBlending,
			blendSrc: THREE.OneFactor,
			blendDst: THREE.OneMinusSrcAlphaFactor,
			vertexShader: `
#include <common>
				${AIR_GLSL}
				${LAMPS}
				attribute vec4 from;
				attribute vec4 fly;
				uniform float uTime;
				varying vec2 vUv;
				varying vec3 vL;
				varying float vA;
				varying float vS;
				void main() {
					float life = 2.6;
					float age = ( uTime - from.w ) / life;
					vUv = position.xy;
					vS = fract( from.w * 7.13 );
					float on = step( 0.0, age ) * step( age, 1.0 );
					vec3 p = from.xyz + fly.xyz * life * ( 1.0 - exp( - age * 2.2 ) ) * 0.5 + vec3( 0.0, age * age * fly.w * 0.35, 0.0 );
					float r = fly.w * ( 0.25 + 0.95 * sqrt( max( age, 0.0 ) ) ) * on;
					vL = vec3( 0.0 );
					int many = int( uAir[ 32 ].x + 0.5 );
					for ( int i = 0; i < many; i++ ) {
						vec4 P = uAir[ 33 + i * 2 ];
						vec4 H = uAir[ 34 + i * 2 ];
						vec3 d = P.xyz - p;
						float q = max( 0.0, 1.0 - dot( d, d ) / ( P.w * P.w ) );
						float g = length( d ) / P.w;
						vL += H.rgb * H.w * q * q / ( 0.2 + 3.0 * g * g ) * 0.34;
					}
					vA = smoothstep( 0.0, 0.12, age ) * ( 1.0 - age ) * on;
					vec4 w = viewMatrix * vec4( p, 1.0 );
					w.xy += position.xy * r;
					gl_Position = projectionMatrix * w;
				}
			`,
			fragmentShader: `
				${AIR_GLSL}
				varying vec2 vUv;
				varying vec3 vL;
				varying float vA;
				varying float vS;
				uniform float uTime;
				void main() {
					float d = length( vUv );
					if ( d > 1.0 ) discard;
					float n = aN( vUv * 2.3 + vS * 40.0 + vec2( 0.0, - uTime * 0.25 ) ) * 0.6 + aN( vUv * 5.5 + vS * 90.0 + vec2( uTime * 0.2, 0.0 ) ) * 0.4;
					float a = smoothstep( 1.0, 0.15, d + ( 0.5 - n ) * 0.9 ) * vA;
					vec3 c = 1.0 - exp( - vL / ( 1.0 + 0.8 * max( vL.r, max( vL.g, vL.b ) ) ) * 0.9 );
					gl_FragColor = vec4( pow( c, vec3( 0.55 ) ) * a * 0.42, a * 0.10 );
				}
			`,
		});
		this.mesh = new THREE.Mesh(g, m);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 6;
		this.mesh.name = "nursery: breath";
	}
	put(p: THREE.Vector3, x: number, y: number, z: number, size: number) {
		const i = this.i++ % this.max;
		this.a.setXYZW(i, p.x, p.y, p.z, this.t);
		this.b.setXYZW(i, x, y, z, size);
		this.a.needsUpdate = this.b.needsUpdate = true;
	}
	update(dt: number) {
		this.t += dt;
		this.u.uTime.value = this.t;
	}
}
interface Slots {
	place: { id: string };
	kind: { name: string; speed?: number };
	crowd: { mesh: THREE.InstancedMesh; kind: THREE.InstancedBufferAttribute };
}
/** Everybody asleep near here: where, and how far through a breath. */
const sleepers = (s: Stage) => {
	const row = (s.country as unknown as { rows: Slots[] }).rows.find(
		(r) => r.kind.name === "sleeper",
	);
	const out: { m: THREE.Matrix4; own: number; x: number }[] = [];
	if (!row) {
		return out;
	}
	const { mesh, kind } = row.crowd;
	if (!mesh.visible) {
		return out;
	}
	for (let i = 0; i < mesh.count; i++) {
		const m = new THREE.Matrix4();
		mesh.getMatrixAt(i, m);
		out.push({ m, own: kind.getX(i), x: m.elements[12] });
	}
	return out;
};
const lift = (own: number, clock: number) =>
	Math.sin(clock * 0.75 * (0.8 + own * 0.4) + own * 6);
let puff = 0;
let mine = 0;
/** The light in his hands flinches when he does. */
let hand = 1;
let awake = false;
let held = 0;
/**
 * Seconds in this place: at first the light does not get as far as what is
 * lying there.
 */
let since = 0;
const nursery: Flavour = {
	id: "nursery",
	views: ["on the pillow, looking up", "over the bed, looking down"],
	make(s) {
		stage_ = s;
		const g = new THREE.Group();
		const ball = new THREE.SphereGeometry(1, 40, 28);
		lids = EYES.flatMap(() => [0, 1]).map(() => {
			const mesh = new THREE.Mesh(ball, eyeMaterial());
			mesh.frustumCulled = false;
			mesh.matrixAutoUpdate = false;
			mesh.renderOrder = 9;
			mesh.name = "nursery: eye";
			g.add(mesh);
			return { mesh };
		});
		breath = new Breath();
		g.add(breath.mesh);
		glow = Array.from({ length: TAIL + 2 }, () => s.country.halos.take());
		return g;
	},
	reset() {
		since = 0;
		wicks = [];
		count = 0;
		started = false;
		flare.t = 99;
		flare.k = flare.n = 0;
		open = 0;
		puff = mine = held = 0;
		hand = 1;
		awake = false;
		if (stage_) {
			for (const i of glow) {
				stage_.country.halos.put(i, 0, -99, 0, 0, 0, 0);
			}
		}
	},
	key(w, good) {
		if (!good) {
			hand = Math.min(hand, 0.45);
			return;
		}
		const s = w.stage;
		const l = s.path[s.pos];
		if (!l || l.ch === " ") {
			return;
		}
		if (count++ % 2) {
			return;
		}
		const p = s.where(l, V);
		wicks.unshift({
			x: p.x + w.n.x * 0.55,
			y: p.y + 0.85,
			z: p.z + w.n.z * 0.55,
			at: w.clock,
			k: 0.85 + 0.3 * ((count * 0.37) % 1),
			hue:
				w.word.live && w.word.t < 5
					? lin(w.word.to, new THREE.Color()).lerp(CANDLE, 0.3)
					: CANDLE.clone(),
		});
		wicks.length = Math.min(wicks.length, TAIL);
	},
	said(w) {
		const { word: q } = w;
		const f = flare;
		f.n++;
		f.from.copy(w.me).addScaledVector(w.r, 2.5);
		f.from.y += 1.2;
		f.t = 0;
		lin(q.to, f.hue);
		f.size =
			q.axis === "size"
				? q.dir > 0
					? 1.35
					: 0.6
				: q.axis === "noise"
					? q.dir > 0
						? 1.2
						: 0.8
					: 1;
		f.still = q.axis === "heat" && q.dir < 0;
		f.sink = q.axis === "noise" && q.dir < 0;
		f.pulse = q.axis === "noise" && q.dir > 0;
		if (f.pulse) {
			open = Math.min(1, open + 0.1);
		}
	},
	frame(w, m, dt) {
		const { stage: s, lamps, clock: c, calm, me, n, r } = w;
		m.sun = 0;
		/*
		 * the darkest place there is, and still a place: between two words the
		 * hills of the bed and whoever is in it stand against the wall behind them
		 */
		m.fill = 0.24;
		m.mist = 0.34;
		m.sky = 0.42;
		m.low = 0.0;
		m.patch = 0.0;
		m.bank = 0;
		m.took = 0;
		m.red = 0;
		m.dark = 1;
		m.lampK = 1;
		m.body = 0.36;
		since += dt;
		if (w.woke && !awake) {
			hand = calm ? 0.6 : 0.2;
			held = 3.2;
		}
		awake = w.woke;
		held -= dt;
		hand += ((awake ? 0.72 : 1) - hand) * (1 - Math.exp(-dt * 2.2));
		// the letter you are on. It stands on your side of the road, so that you
		// are the first thing it lights and your shadow goes out over the bed
		W.copy(me).addScaledVector(n, -1.7).addScaledVector(r, 1.4);
		W.y += 0.85;
		if (!started) {
			near.copy(W);
			started = true;
		}
		near.lerp(W, 1 - Math.exp(-dt * 9));
		const gutter =
			0.84 + 0.1 * Math.sin(c * 9.3) + 0.06 * Math.sin(c * 23.1 + 2);
		const hush = flare.t < 0.26 && !calm ? 0.22 : 1;
		const typed = clamp(0.55 + 0.45 * Math.min(1, w.pace / 4));
		const live = w.word.live && w.word.t < 5;
		C.copy(CANDLE);
		if (live) {
			C.lerp(
				lin(w.word.to, new THREE.Color()),
				0.55 * (1 - ease(3.4, 5, w.word.t)),
			);
		}
		const flying = flare.t < 6.2;
		const slot = flying ? 7 : 0;
		lamps.off(flying ? 0 : 7);
		lamps.put(
			slot,
			near.x,
			near.y,
			near.z,
			w.room
				? lerp(26, 84, ease(2, 14, since))
				: lerp(34, 60, ease(3, 22, since)),
			C,
			(flying ? 1.0 : w.room ? 3.2 : 1.7) * gutter * hush * typed * hand,
		);
		// what has just been typed goes on burning behind you, and goes down to an
		// ember
		for (let i = 0; i < TAIL; i++) {
			const k = wicks[i];
			const a = k ? (c - k.at) / LIFE : 9;
			if (!k || a > 1) {
				lamps.off(i + 1);
				s.country.halos.put(glow[i], 0, -99, 0, 0, 0, 0);
				continue;
			}
			const f =
				k.k *
				(1 - a) ** 1.4 *
				(0.85 + 0.15 * Math.sin(c * 31 + k.at * 50)) *
				ease(0, 0.05, a) *
				hush;
			C.copy(k.hue).lerp(EMBER, ease(0.35, 1, a) * 0.8);
			lamps.put(i + 1, k.x, k.y, k.z, 11, C, f * 0.75);
			s.country.halos.put(
				glow[i],
				k.x,
				k.y,
				k.z,
				0.55 + 0.35 * f,
				srgb(C),
				0.55 * f,
			);
		}
		s.country.halos.put(glow[TAIL], 0, -99, 0, 0, 0, 0);
		{
			/*
			 * whoever the sentence is about has to be found before the word is said:
			 * a cold thread of light along its back, from a gap in the curtain nobody
			 * sees
			 */
			const it = stage_?.gap?.abouts.find((t) => !t.gone);
			rimK += ((it && !w.word.live ? 1 : 0) - rimK) * (1 - Math.exp(-dt * 3));
			if (it) {
				rimAt
					.set(it.x, it.y + it.h * 1.5 + 1.6, it.z)
					.addScaledVector(w.n, 1.2 + it.hw * 0.9);
			}
			if (rimK > 0.01 && !flying) {
				lamps.put(
					7,
					rimAt.x,
					rimAt.y,
					rimAt.z,
					12 + 3 * (it?.h ?? 1),
					COLD,
					4.5 * rimK,
				);
				m.body = lerp(m.body, 1.0, rimK);
			}
		}
		// the word: up, over, along, down
		const f = flare;
		f.t += dt;
		if (flying) {
			const t = f.t;
			const up = calm
				? ease(0, 2.2, t)
				: 1 - (1 - clamp((t - 0.2) / 1.15)) ** 3;
			const go = ease(0.2, 1.7, t);
			const eye = nearestEye(w);
			const along = f.still ? 0 : clamp((eye.x - f.from.x) * r.x, -26, 30);
			f.at
				.copy(f.from)
				.addScaledVector(n, (f.sink ? 15 : 27) * go)
				.addScaledVector(r, along * ease(0.4, 4.6, t));
			f.at.y +=
				(f.sink ? 3.2 : 13 * Math.min(1.3, f.size)) * up -
				(f.sink ? 0 : 3 * ease(2.6, 6.2, t)) +
				Math.sin(c * 1.3) * 0.3;
			const life =
				(calm
					? ease(0, 1.6, t)
					: t < 0.2
						? 0
						: 0.55 + 0.45 * ease(0.2, 0.5, t)) *
				(1 - ease(3.4, 6.1, t));
			const beat =
				f.pulse && !calm ? 0.78 + 0.22 * Math.cos(t * Math.PI * 2 * 1.4) : 1;
			f.k = 5.4 * f.size * life * beat * (0.93 + 0.07 * Math.sin(c * 13));
			lamps.put(
				0,
				f.at.x,
				f.at.y,
				f.at.z,
				(f.n < 2 ? 31 : f.n < 3 ? 39 : 48) * Math.sqrt(f.size),
				f.hue,
				f.k,
			);
			s.country.halos.put(
				glow[TAIL + 1],
				f.at.x,
				f.at.y,
				f.at.z,
				3.4 * f.size,
				srgb(f.hue),
				0.75 * life,
			);
			s.country.halos.put(
				glow[TAIL],
				f.at.x,
				f.at.y,
				f.at.z,
				0.9 * f.size,
				0xffffff,
				1.3 * life,
			);
			shade.at.copy(f.at);
			shade.to.copy(f.at).addScaledVector(n, 20);
			shade.to.y -= 5;
		} else {
			s.country.halos.put(glow[TAIL + 1], 0, -99, 0, 0, 0, 0);
			shade.at.copy(near);
			shade.to.copy(near).addScaledVector(n, 30).addScaledVector(r, 3);
			shade.to.y += 7;
		}
		w.shade = shade;
		w.shadeLamp = true;
		// it hears you
		/* a slit for haste; all of it, and at once, when it is awake */
		const want = awake ? 0.86 : clamp((w.noise - 0.3) / 0.7) * 0.46;
		open +=
			(want - open) *
			(1 -
				Math.exp(-dt * (awake ? (calm ? 0.8 : 5) : want > open ? 1.8 : 0.5)));
		eyeUniforms.uOpen.value = open;
		const all = sleepers(s);
		let li = 0;
		for (const z of all.slice(0, 2)) {
			for (const e of EYES) {
				const { mesh } = lids[li++];
				const b = 1 + 0.022 * lift(z.own, s.country.clockNow);
				turned(e, V);
				mesh.matrix
					.copy(z.m)
					.multiply(M.makeTranslation(V.x, V.y * b, V.z))
					.multiply(M2.makeRotationFromEuler(E.set(TURN, 0, 0)))
					.multiply(
						M3.makeScale(EYE_R[0] * 1.12, EYE_R[1] * 1.12, EYE_R[2] * 1.06),
					);
				mesh.matrixWorld.copy(mesh.matrix);
				mesh.visible = open > 0.01;
				V.copy(flying ? f.at : near)
					.applyMatrix4(M.copy(mesh.matrix).invert())
					.normalize();
				eyeUniforms.uLook.value.set(
					clamp(V.x * 0.25, -0.12, 0.14),
					clamp(V.z * 0.5, -0.32, 0.32),
				);
			}
		}
		for (; li < lids.length; li++) {
			lids[li].mesh.visible = false;
		}
		if (breath) {
			breath.update(dt);
			puff -= dt;
			mine -= dt;
			for (const z of all) {
				const v = lift(z.own, s.country.clockNow);
				/* and when it wakes it holds its breath */
				if (held > 0) {
					continue;
				}
				if (puff <= 0 && (v < 0.3 || w.noise > 0.6)) {
					puff = lerp(0.13, 0.06, w.noise);
					for (const p of [NOSTRIL, MOUTH]) {
						turned(p, V);
						V.applyMatrix4(z.m);
						breath.put(
							V,
							r.x * (1.2 + Math.random()) + n.x * -1.5,
							1.6 + Math.random() * 1.4 + w.noise * 2,
							r.z * 1.2 - n.z * 2.2,
							2.9 + Math.random() * 2.0 + w.noise,
						);
					}
				}
			}
			if (mine <= 0) {
				mine = 0.9 + Math.random() * 0.5;
				V.copy(me).addScaledVector(r, 0.35);
				V.y += 1.55;
				for (let i = 0; i < 2; i++) {
					breath.put(V, r.x * 0.7, 0.35, r.z * 0.7, 0.32);
				}
			}
		}
	},
	camera(s, w, view) {
		if (s.id === "lost" || s.id === "won") {
			return s;
		}
		const said = w.word.live && w.word.t < 5;
		const t = w.word.t;
		if (w.room) {
			/*
			 * beside the bed, as low as the pillow: whatever that is comes in from
			 * the right, and goes by
			 */
			const e = w.woke ? nearestEye(w, w.me) : null;
			/* and when it looks at you, you look at it */
			const look = e
				? clamp(((e.x - w.me.x) * w.r.x - 14) / 90, -0.42, 0.2)
				: 0;
			return {
				...s,
				yaw: s.yaw + 0.1 - look,
				elev: 0.03,
				fov: w.woke ? 38 : 44,
				lenses: [w.woke ? 38 : 44],
				low: -0.56,
				safe: [s.safe[0], s.safe[1], -0.8, 0.9],
				blend: w.woke ? 1.1 : 1.4,
			};
		}
		if (view === 1) {
			return {
				...s,
				elev: s.elev + 0.4,
				fov: Math.max(s.fov, 42),
				lenses: (s.lenses ?? [s.fov]).map((l) => Math.max(l, 42)),
				low: -0.12,
				safe: [s.safe[0], s.safe[1], -0.78, 0.86],
			};
		}
		/*
		 * a wide lens from low down: most of the picture is what you cannot see.
		 * When there is a flare to see by, it sits up in bed
		 */

		/* and it turns towards the face, if there is one to be seen */
		const e = said ? nearestEye(w) : null;
		const look = e ? clamp(((e.x - w.me.x) * w.r.x + 6) / 62, -0.5, 0.42) : 0;
		const l = said && t > 0.2 ? 54 : 46;
		return {
			...s,
			yaw: s.yaw - look,
			elev: s.elev + (said ? 0.15 : -0.04),
			fov: Math.max(s.fov, l),
			lenses: [Math.max(s.fov, l)],
			low: said ? -0.5 : -0.66,
			safe: [s.safe[0], s.safe[1], -0.88, s.safe[3]],
			blend: Math.max(s.blend, said ? 1.0 : 1.4),
		};
	},
};
const lin = (c: THREE.Color, out: THREE.Color) => {
	out.copy(c).convertSRGBToLinear();
	const top = Math.max(out.r, out.g, out.b, 0.01);
	return out.multiplyScalar(1 / top);
};
const srgb = (c: THREE.Color) =>
	T.copy(c).convertLinearToSRGB().getHex(THREE.LinearSRGBColorSpace);
const T = new THREE.Color();
const M = new THREE.Matrix4();
const M2 = new THREE.Matrix4();
const M3 = new THREE.Matrix4();
const EYE = new THREE.Vector3();
/** The eye that is nearest to where the flare went up. */
function nearestEye(w: World, me = flare.from) {
	let best = 1e9;
	EYE.copy(me).addScaledVector(w.r, 8);
	for (const z of sleepers(w.stage)) {
		turned(EYES[0], V).applyMatrix4(z.m);
		const d = Math.abs((V.x - me.x) * w.r.x - 4);
		if (d < best) {
			best = d;
			EYE.copy(V);
		}
	}
	return EYE;
}
export default nursery;
