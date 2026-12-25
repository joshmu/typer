/** Where to next? Each place on offer sends its own landmark on ahead, small enough to pick up, to stand by the road past the words that name it.
 * The one that is chosen hops and the others sink; the rest of its country comes up round the bend. One draw for each that is standing. */
import * as THREE from "three";
import { Crowd, Model } from "../road/kit";
import { PLACES } from "./places";
import type { Sight } from "./scenery";

/** What stands for a place, and how high it is drawn. */
const MARK: Record<string, [kind: string, high: number]> = {
	field: ["windmill", 3.6],
	library: ["shelf", 2.7],
	harbour: ["lighthouse", 3.8],
	winter: ["snow house", 2.2],
	nursery: ["rocking horse", 2.9],
	circus: ["big top", 3.2],
	valley: ["echo bell", 2.8],
	mirror: ["great mirror", 3.2],
	last: ["inkwell", 3.2],
};
interface Door {
	crowd: Crowd;
	scale: number;
	wide: number;
}
export interface Standing {
	id: string;
	at: THREE.Vector3;
	high: number;
	wide: number;
	gone: number;
	picked: boolean;
	/** Along the road, and to the side of it. */
	u: number;
	off: number;
}
export class Doors {
	readonly root = new THREE.Group();
	private all = new Map<string, Door>();
	standing: Standing[] = [];
	private yaw = 0;
	constructor() {
		for (const [id, [name, high]] of Object.entries(MARK)) {
			const kind = PLACES[id].kinds.find((k) => k.name === name) as
				| Sight
				| undefined;
			if (!kind) {
				continue;
			}
			const m = new Model(0);
			kind.model(m);
			const g = m.build();
			g.computeBoundingBox();
			const b = g.boundingBox as THREE.Box3;
			const scale = high / (b.max.y - Math.max(0, b.min.y));
			const crowd = new Crowd(g, 1, true);
			crowd.mesh.name = `door: ${id}`;
			crowd.show(false);
			this.all.set(id, {
				crowd,
				scale,
				wide: Math.min(4.4, (b.max.x - b.min.x) * scale),
			});
			this.root.add(crowd.mesh);
		}
	}
	/** How wide it will be when it stands there. */
	wide(id: string) {
		return this.all.get(id)?.wide ?? 0;
	}
	stand(
		id: string,
		at: THREE.Vector3,
		yaw: number,
		now: number,
		u: number,
		off: number,
	) {
		const d = this.all.get(id);
		if (!d) {
			return;
		}
		this.yaw = yaw;
		this.standing.push({
			id,
			at: at.clone(),
			high: MARK[id][1],
			wide: d.wide,
			gone: 0,
			picked: false,
			u,
			off,
		});
		d.crowd.put(
			0,
			at.x,
			at.y,
			at.z,
			[d.scale, d.scale, d.scale],
			yaw + 0.25,
			0.5,
			0,
			1,
			now,
		);
	}
	/** One was said, or none if the choice was taken back. */
	pick(id: string) {
		for (const s of this.standing) {
			if (!s.gone && !s.picked) {
				if (s.id === id) {
					s.picked = true;
				}
				s.gone = 1e-3;
			}
		}
	}
	clear() {
		for (const d of this.all.values()) {
			d.crowd.hide(0);
		}
		this.standing = [];
	}
	update(
		dt: number,
		passed: (s: Standing) => boolean,
		where: (s: Standing) => void,
	) {
		for (const s of [...this.standing]) {
			if (!s.gone) {
				continue;
			}
			s.gone += dt;
			if (s.gone < 1.5) {
				where(s);
			}
			const d = this.all.get(s.id) as Door;
			const q = s.picked
				? Math.min(1, s.gone / 0.5)
				: Math.min(1, s.gone / 0.35);
			const up = s.picked ? Math.sin(Math.PI * q) * 0.9 : 0;
			const k = s.picked ? 1 + 0.12 * Math.sin(Math.PI * q) : 1 - q;
			const x = d.scale * Math.max(0.001, k);
			if (s.picked ? passed(s) : q >= 1) {
				d.crowd.hide(0);
				this.standing.splice(this.standing.indexOf(s), 1);
				continue;
			}
			if (s.gone < 1.5 || !s.picked) {
				d.crowd.put(
					0,
					s.at.x,
					s.at.y + up,
					s.at.z,
					[x, x, x],
					this.yaw + 0.25,
					0.5,
					0,
					1,
					-9,
				);
			}
		}
	}
}
