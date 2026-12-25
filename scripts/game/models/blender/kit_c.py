"""Joinery for things made in a workshop and not born: turned parts, boards, plates, rivets, card. Everything here only adds to kit.py."""
from kit import *

def solid(make): bm = bmesh.new(); make(bm); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); return obj('solid', bm)
def box(x0, x1, y0, y1, z0, z1, n=(1, 1, 1), top=(1, 1), turn=None):
	"""A block, cut `n` times each way so that shading and leaning have points to hold on to. `top` narrows its upper face in x and y."""
	bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); c = V(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
	for ax, k in enumerate(n):
		for i in range(1, k): d = V((0, 0, 0)); d[ax] = 1; bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=d * (i / k - .5), plane_no=d)
	for v in bm.verts: t = v.co.z + .5; q = V((v.co.x * (x1 - x0) * mix(1, top[0], t), v.co.y * (y1 - y0) * mix(1, top[1], t), v.co.z * (z1 - z0))); v.co = (turn @ q if turn else q) + c
	return obj('box', bm)
def turned(prof, k=16, at=(0, 0, 0), along=(1, 0, 0), up=None, phase=.5, squash=(1, 1), open_=False):
	"""Lathe work: (distance along the axis, radius) from one end to the other. `squash` flattens it across; `open_` leaves the ends off."""
	d = V(along).normalized(); u = V(up) if up else (V((0, 0, 1)) if abs(d.z) < .9 else V((1, 0, 0))); s = d.cross(u).normalized(); u = s.cross(d); at = V(at)
	def make(bm):
		L = [[bm.verts.new(at + d * p + s * (max(r, 1e-4) * squash[0] * math.cos(a)) + u * (max(r, 1e-4) * squash[1] * math.sin(a))) for a in (math.tau * (j + phase) / k for j in range(k))] for p, r in prof]
		for a, b in zip(L, L[1:]):
			for j in range(k): bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j]))
		if not open_: bm.faces.new(L[0][::-1]); bm.faces.new(L[-1])
	return solid(make)
def prism(pts, a, b, axis='y'):
	"""A flat outline given thickness: pts are the two other coordinates, `a` to `b` along `axis`."""
	at = {'y': lambda p, t: V((p[0], t, p[1])), 'x': lambda p, t: V((t, p[0], p[1])), 'z': lambda p, t: V((p[0], p[1], t))}[axis]
	def make(bm): F = [bm.verts.new(at(p, a)) for p in pts]; B = [bm.verts.new(at(p, b)) for p in pts]; bm.faces.new(F); bm.faces.new(B[::-1]); n = len(pts); [bm.faces.new((F[j], B[j], B[(j + 1) % n], F[(j + 1) % n])) for j in range(n)]
	return solid(make)
def bar(a, b, r, r2=None, k=4, phase=.5, open_=False):
	"""A straight strut between two points."""
	a, b = V(a), V(b); d = b - a; return turned([(0, r), (d.length, r if r2 is None else r2)], k, a, d, up=(0, 1, 0) if abs(d.normalized().y) < .8 else (1, 0, 0), phase=phase, open_=open_)
def rivet(p, n, r=.034, k=4):
	p, n = V(p), V(n).normalized(); m = n.to_track_quat('Z', 'X').to_matrix()
	def make(bm): A = [bm.verts.new(p + m @ V((r * math.cos(a), r * math.sin(a), -.008))) for a in (math.tau * i / k for i in range(k))]; B = [bm.verts.new(p + m @ V((r * .6 * math.cos(a), r * .6 * math.sin(a), r * .6))) for a in (math.tau * i / k for i in range(k))]; bm.faces.new(B); [bm.faces.new((A[i], A[(i + 1) % k], B[(i + 1) % k], B[i])) for i in range(k)]
	return solid(make)
def wheel(at, r, wide, spokes=6, k=16, rim=.17, hub=.26):
	"""A spoked wheel standing across Y: a tyre, a hub, spokes."""
	x, y, z = at; ri = r * (1 - rim); w = wide / 2; tyre = turned([(-w, ri), (-w, r), (w, r), (w, ri), (-w, ri)], k, at, (0, 1, 0), open_=True); out = [tyre, turned([(-w * 1.25, r * hub), (w * 1.25, r * hub * .8)], 7, at, (0, 1, 0))]
	for i in range(spokes): a = math.tau * (i + .5) / spokes; d = V((math.cos(a), 0, math.sin(a))); out.append(bar(V(at) + d * r * hub * .6, V(at) + d * (ri + .01), r * .10, r * .075, 4, open_=True))
	return out

class Bench:
	"""Where parts are painted, pinned to a bone and put on a pile. `sway` gives weights by position to whatever is not pinned."""
	def __init__(s, rig, sway=None): s.rig, s.sway = rig, sway
	def add(s, o, colour, bone, to, kind='skin', hard=False, bevel=0., loose=0., angle=34):
		"""`hard` keeps every face flat, `bevel` rounds the edges a little where they will be seen, otherwise it is smooth. `bone` is a name, or a function of position giving {bone: weight}, or None for `sway`."""
		if bevel:
			only(o); m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 1; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(angle); m.use_clamp_overlap = True; w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = False; w.weight = 100; apply(o)
		elif hard:
			for q in o.data.polygons: q.use_smooth = False
		paint(o, colour); mark(o, kind, loose); fn = bone or s.sway; s.rig.pin(o, bone) if isinstance(bone, str) else s.rig.weigh(o, fn); to.append(o); return o
	def many(s, objs, *a, **k): return [s.add(o, *a, **k) for o in objs]
	def plated(s, o, cuts, colour, bone, to, **k):
		"""Iron: cut along seams with rivets, see plate()."""
		bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); r = plate(o, cuts, **k); paint(r, colour); s.rig.pin(r, bone) if isinstance(bone, str) else s.rig.weigh(r, s.whole(r, bone or s.sway)); to.append(r); return r
	@staticmethod
	def whole(o, fn):
		"""Rivets and rims move in one piece, by where their middle is, or an opening mouth would draw them out like cheese."""
		bm = bmesh.new(); bm.from_mesh(o.data); at = {}
		for i in islands(bm):
			vs = {v for f in i for v in f.verts}
			if len(vs) <= 12: c = sum((v.co for v in vs), V()) / len(vs); at |= {tuple(round(x, 5) for x in v.co): c.copy() for v in vs}
		bm.free(); return lambda p: fn(at.get(tuple(round(x, 5) for x in p), p))
ANY = lambda c: True
def seams(xs=(), ys=(), zs=(), where=ANY): return [(V((x, 0, 0)), V((1, 0, 0)), where) for x in xs] + [(V((0, y, 0)), V((0, 1, 0)), where) for y in ys] + [(V((0, 0, z)), V((0, 0, 1)), where) for z in zs]
def count(**piles):
	"""How the triangles are spent, part by part, before they are joined."""
	for n, l in piles.items(): print(f'CHECK pile {n}:', sum(len(p.vertices) - 2 for o in l for p in o.data.polygons))
def finish(name, rig, acts, **skins):
	for n in ('flesh', 'face', 'paper', 'iron', 'ice'): join(n, skins[n], rig)

def rolls(axles, rod, ks, most=80):
	"""Wheels that turn as far as the thing has gone. axles: bone -> radius; rod: (bone, crank (x, z)) or None; ks: (frame, distance gone towards -X). Long turns are cut up so that they go the right way round."""
	out = {b: [] for b in axles}; r0 = min(axles.values()); fs = []
	for (f0, d0), (f1, d1) in zip(ks, ks[1:]):
		n = max(1, math.ceil(abs(math.degrees((d1 - d0) / r0)) / most)); fs += [(mix(f0, f1, i / n), mix(d0, d1, i / n)) for i in range(n)]
	fs.append(ks[-1]); big = max(axles.values())
	for f, d in fs:
		for b, r in axles.items(): out[b].append((f, D((0, -math.degrees(d / r), 0))))
	if rod:
		b, (x, z) = rod; out[b] = []
		for f, d in fs: a = -d / big; out[b].append((f, D(l=(x * math.cos(a) + z * math.sin(a) - x, 0, -x * math.sin(a) + z * math.cos(a) - z))))
	return out
def shunt(base, ks):
	"""A body that goes where its wheels say: `base` is what it does anyway."""
	return [(f, {**base, 'loc': tuple(a + b for a, b in zip(base.get('loc', (0, 0, 0)), (-d, 0, 0)))}) for f, d in ks]

def smear(tree, pts, w, thick=.03, seg=5, n=3, lift=.0):
	"""Something thick that has run down a surface: a flat tube laid on `tree` through points near it. `w`: width at each point."""
	hit = [tree.find_nearest(V(p)) for p in pts]; n0 = sum((h[1] for h in hit), V()).normalized(); run = (hit[-1][0] - hit[0][0]).normalized()
	return tube([(*(h[0] + h[1] * lift), k, thick) for h, k in zip(hit, w)], seg=seg, n=n, side=n0.cross(run))
def crag(k, rings, gully=.06, count=9, rough=.05, seed=0, close=True):
	"""A mountain: rings of (height, radius, x, y) with gullies running down it, deepest half way."""
	top = rings[-1][0]
	def make(bm):
		L = []
		for z, r, x, y in rings:
			row = []
			for j in range(k): a = math.tau * j / k; g = 1 + gully * math.sin(count * a + seed + 1.2 * math.sin(z * 2)) * math.sin(clamp(z / top) * math.pi) + rough * noise.noise(V((math.cos(a) * 1.7, math.sin(a) * 1.7, z * 1.6 + seed))); row.append(bm.verts.new((x + r * g * math.cos(a), y + r * g * math.sin(a), z)))
			L.append(row)
		for a, b in zip(L, L[1:]):
			for j in range(k): bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j]))
		bm.faces.new(L[0][::-1]); bm.faces.new(L[-1])
	return solid(make)
def treeof(o): return __import__('mathutils').bvhtree.BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices for p in o.data.polygons])
