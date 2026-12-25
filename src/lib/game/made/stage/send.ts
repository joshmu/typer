// Written by scripts/game/port. The next run writes over any change made here.
/**
 * Gets things ready to be drawn while somebody is riding. Every shape goes to
 * the card in a frame of its own; every shader is linked beside the page, those
 * of the shadows too, which three.js forgets; and then the card finishes each
 * new shader the first time it is drawn, so each is drawn once, alone, in a
 * frame of its own. Nothing of it is seen.
 */
import * as THREE from "three";

const tiny = new THREE.WebGLRenderTarget(1, 1);
const van = new THREE.Scene();
const nothing = new THREE.BufferGeometry();
const courier = new THREE.Mesh(
	nothing,
	new THREE.RawShaderMaterial({
		glslVersion: THREE.GLSL3,
		vertexShader:
			"in vec3 position; void main() { gl_Position = vec4( position, 1.0 ); }",
		fragmentShader:
			"precision lowp float; out vec4 c; void main() { c = vec4( 0.0 ); }",
	}),
);
courier.frustumCulled = false;
van.add(courier);
const nowhere = new THREE.Camera();
/** A layer for one thing at a time. */
const ALONE = 30;
const eye = new THREE.PerspectiveCamera(37, 1.6, 0.3, 260);
eye.layers.set(ALONE);
/** One shape to the card, and nothing drawn that anybody sees. */
export function carry(r: THREE.WebGLRenderer, g: THREE.BufferGeometry) {
	courier.geometry = g;
	const to = r.getRenderTarget();
	const auto = r.shadowMap.autoUpdate;
	const { start, count } = g.drawRange;
	r.shadowMap.autoUpdate = false;
	g.setDrawRange(0, 3);
	r.setRenderTarget(tiny);
	r.render(van, nowhere);
	r.setRenderTarget(to);
	r.shadowMap.autoUpdate = auto;
	g.setDrawRange(start, count);
	courier.geometry = nothing;
}
/** What three.js draws the shadow of anything with, unless told otherwise. */
const PLAIN = new THREE.MeshDepthMaterial();
let frame = () => new Promise<void>((f) => setTimeout(f, 12));
export const paceBy = (next: () => Promise<void>) => {
	frame = next;
};
/** Draw it all, one point wide. */
export function dot(r: THREE.WebGLRenderer, draw: () => void) {
	const size = new THREE.Vector4();
	r.getScissor(size);
	const was = r.getScissorTest();
	r.setScissorTest(true);
	r.setScissor(0, 0, 1, 1);
	draw();
	r.setScissor(size);
	r.setScissorTest(was);
}
/**
 * Link the shaders of `what`, as this scene lights it, without holding up the
 * page. It must not stand in the scene yet: whatever is drawn before it is
 * linked holds up the picture until it is.
 */
export async function link(
	r: THREE.WebGLRenderer,
	scene: THREE.Scene,
	camera: THREE.Camera,
	what: THREE.Object3D = scene,
	/** Left out while the card is busy: the answer would have to wait for it. */ ask = true,
) {
	/*
	 * the short ones first: they are linked in a moment, and the card can draw
	 * them for the first time while the long ones still are
	 */
	const waits: Promise<unknown>[] = [];
	what.traverse((o) => {
		const m = o as THREE.Mesh;
		if (!m.isMesh || !(m.material as THREE.ShaderMaterial).isShaderMaterial) {
			return;
		}
		const kids = m.children;
		m.children = [];
		waits.push(r.compileAsync(m, camera, scene));
		m.children = kids;
	});
	const asked = new Set<THREE.Material>([]);
	const seen = new Set<string>();
	const cast: [THREE.Mesh, THREE.Material][] = [];
	what.traverse((o) => {
		const m = o as THREE.Mesh;
		if (!m.isMesh || !(m.castShadow || m.customDepthMaterial)) {
			return;
		}
		const own = m.material as THREE.Material;
		const d = (m.customDepthMaterial ?? PLAIN) as THREE.Material;
		const kind = `${m.customDepthMaterial ? d.customProgramCacheKey() : "plain"} ${m.type} ${(m as THREE.InstancedMesh).isInstancedMesh} ${own.side} ${own.shadowSide}`;
		if (seen.has(kind)) {
			return;
		}
		seen.add(kind);
		cast.push([m, d]);
	});
	// a shadow is drawn into a texture and in no fog, and either would make
	// another shader of it
	const to = r.getRenderTarget();
	const { fog } = scene;
	r.setRenderTarget(tiny);
	scene.fog = null;
	for (const [m, d] of cast) {
		const own = m.material as THREE.Material;
		const side =
			own.shadowSide ??
			(own.side === THREE.FrontSide
				? THREE.BackSide
				: own.side === THREE.BackSide
					? THREE.FrontSide
					: THREE.DoubleSide);
		if (d === PLAIN && d.side !== side) {
			d.needsUpdate = true;
		}
		d.side = side;
		m.material = d;
		const kids = m.children;
		m.children = [];
		waits.push(r.compileAsync(m, camera, scene));
		m.children = kids;
		m.material = own;
		asked.add(d);
	}
	scene.fog = fog;
	r.setRenderTarget(to);
	waits.push(r.compileAsync(what, camera, scene));
	await Promise.all(waits);
	if (!ask) {
		return;
	}
	/*
	 * and ask what is in them now, of these only: any other may not be there yet
	 */
	what.traverse((x) => {
		const m = (x as THREE.Mesh).material as THREE.Material | undefined;
		if (m) {
			asked.add(m);
		}
	});
	const isSlow = !r.extensions.has("KHR_parallel_shader_compile");
	for (const m of asked) {
		if (isSlow) {
			await frame();
		}
		const p = programOf(r, m) as
			| { getUniforms(): void; getAttributes(): void }
			| undefined;
		if (p) {
			p.getUniforms();
			p.getAttributes();
		}
	}
}
const finished = new WeakSet<object>();
export const drawnYet = (p: object) => finished.has(p);
export const programOf = (r: THREE.WebGLRenderer, m: THREE.Material) =>
	(r.properties.get(m) as { currentProgram?: object }).currentProgram;
/** These have been drawn. */
export function drawn(r: THREE.WebGLRenderer, scene: THREE.Object3D) {
	scene.traverseVisible((o) => {
		const p =
			(o as THREE.Mesh).material &&
			programOf(r, (o as THREE.Mesh).material as THREE.Material);
		if (p) {
			finished.add(p);
		}
	});
}
/**
 * Until the card has done all it was given, in milliseconds. The page goes on
 * meanwhile.
 */
export async function done(r: THREE.WebGLRenderer) {
	const gl = r.getContext() as WebGL2RenderingContext;
	const from = performance.now();
	const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
	gl.flush();
	if (f) {
		while (
			gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED &&
			performance.now() - from < 5000
		) {
			await new Promise((n) => setTimeout(n, 4));
		}
		gl.deleteSync(f);
	}
	return performance.now() - from;
}
/**
 * One thing of each shader that has not been drawn yet, in a frame of its own.
 * `quick`: at once, one behind the other.
 */
export async function finish(
	r: THREE.WebGLRenderer,
	scene: THREE.Scene,
	what: THREE.Object3D[],
	quick = false,
	/** Also what has been drawn: it is drawn in another way now. */ again = false,
) {
	const one: THREE.Mesh[] = [];
	for (const o of what) {
		o.traverse((x) => {
			const m = x as THREE.Mesh;
			if (!m.isMesh) {
				return;
			}
			const p = programOf(r, m.material as THREE.Material);
			if (
				p &&
				(again || !finished.has(p)) &&
				!one.some((q) => programOf(r, q.material as THREE.Material) === p)
			) {
				one.push(m);
			}
		});
	}
	if (!one.length) {
		return;
	}
	const lights: THREE.Object3D[] = [];
	scene.traverse((o) => {
		if ((o as THREE.Light).isLight) {
			lights.push(o);
		}
	});
	for (const m of one) {
		if (!quick) {
			await frame();
			/* and the card has caught up: two in one frame would be one long one */
			await done(r);
		}
		const program = programOf(r, m.material as THREE.Material);
		/* the picture has been taken away meanwhile, and its shaders with it */
		if (!program) {
			continue;
		}
		finished.add(program);
		const up: [THREE.Object3D, boolean][] = [];
		let top: THREE.Object3D = m;
		for (let o: THREE.Object3D | null = m; o; o = o.parent) {
			up.push([o, o.visible]);
			o.visible = true;
			top = o;
		}
		const loose = top !== scene;
		if (loose) {
			scene.add(top);
		}
		const { mask } = m.layers;
		const i = m as THREE.InstancedMesh;
		const n = i.count;
		if (i.isInstancedMesh && !n) {
			i.count = 1;
		}
		const { start, count } = m.geometry.drawRange;
		m.geometry.setDrawRange(start, 3);
		for (const l of lights) {
			l.layers.enable(ALONE);
		}
		m.layers.enable(ALONE);
		const auto = r.shadowMap.autoUpdate;
		r.shadowMap.autoUpdate = false;
		dot(r, () => r.render(scene, eye));
		/* now, and not when the page has finished whatever it does next */
		r.getContext().flush();
		r.shadowMap.autoUpdate = auto;
		m.layers.mask = mask;
		for (const l of lights) {
			l.layers.disable(ALONE);
		}
		m.geometry.setDrawRange(start, count);
		if (i.isInstancedMesh) {
			i.count = n;
		}
		for (const [o, v] of up) {
			o.visible = v;
		}
		if (loose) {
			scene.remove(top);
		}
	}
}
/** `quick` is for before play, when there is nothing to disturb. */
export async function send(
	r: THREE.WebGLRenderer,
	scene: THREE.Scene,
	camera: THREE.Camera,
	what: THREE.Object3D[],
	quick = false,
) {
	if (!what.length) {
		return;
	}
	const shapes = new Set<THREE.BufferGeometry>();
	for (const o of what) {
		o.traverse((x) => {
			const g = (x as THREE.Mesh).geometry;
			if (g) {
				shapes.add(g);
			}
		});
	}
	if (!quick) {
		for (const g of shapes) {
			carry(r, g);
			await frame();
		}
	}
	const loose = what.filter((o) => !o.parent);
	const box = new THREE.Group();
	box.position.y = -500;
	for (const o of loose) {
		box.add(o);
	}
	await Promise.all(
		[box, ...what.filter((o) => o.parent !== box)].map((o) =>
			link(r, scene, camera, o),
		),
	);
	if (!quick) {
		await finish(r, scene, what);
	}
	const hid: THREE.Object3D[] = [];
	const few: [THREE.InstancedMesh, number][] = [];
	for (const o of what) {
		o.traverse((x) => {
			if (!x.visible) {
				hid.push(x);
				x.visible = true;
			}
			const m = x as THREE.InstancedMesh;
			if (m.isInstancedMesh && !m.count) {
				few.push([m, m.count]);
				m.count = 1;
			}
		});
	}
	scene.add(box);
	dot(r, () => r.render(scene, camera));
	scene.remove(box);
	for (const o of loose) {
		box.remove(o);
	}
	for (const o of hid) {
		o.visible = false;
	}
	for (const [m, n] of few) {
		m.count = n;
	}
}
