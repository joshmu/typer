"""Household things: helpers on top of kit.py for whatever is sawn, turned, cast or baked. `from kit_b import *` brings kit.py with it."""
from kit import *
INK, GUM, BONE, PALE_LID = lin(0x1d1714), lin(0x7c3430), lin(0xf3ead6), lin(0xe6d6b8)

# ---- closed shapes
def solid(make, dist=1e-5): bm = bmesh.new(); make(bm); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist); return obj('solid', bm)
def cut(bm, ax, at):
	d = V((0, 0, 0)); d[ax] = 1; bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=d * at, plane_no=d)
def prism(poly, z0, z1, dome=0., cuts=()):
	"""A flat outline (x, y) given thickness. `dome` lifts the middle of the top. cuts: (axis, where), for points to paint and lean on."""
	bm = bmesh.new(); a = [bm.verts.new((x, y, z0)) for x, y in poly]; b = [bm.verts.new((x, y, z1)) for x, y in poly]; n = len(poly); bm.faces.new(a[::-1])
	if dome: c = bm.verts.new((sum(p[0] for p in poly) / n, sum(p[1] for p in poly) / n, z1 + dome)); [bm.faces.new((b[i], b[(i + 1) % n], c)) for i in range(n)]
	else: bm.faces.new(b)
	for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
	bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], ngon_method='EAR_CLIP')
	for ax, at in cuts: cut(bm, ax, at)
	return obj('prism', bm)
def side(poly, y0, y1, cuts=()):
	"""An outline (x, z), seen from the side, given width."""
	o = prism([(x, -z) for x, z in poly], y0, y1, cuts=()); o.data.transform(M.Rotation(math.radians(-90), 4, 'X') @ M.Scale(1, 4)); R = o
	for v in R.data.vertices: x, y, z = v.co; v.co = (x, y, z)
	bm = bmesh.new(); bm.from_mesh(o.data)
	for ax, at in cuts: cut(bm, ax, at)
	bpy.data.objects.remove(o); return obj('side', bm)
def box(x0, x1, y0, y1, z0, z1, n=(1, 1, 1)): return prism([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, cuts=[(ax, mix(a, b, i / k)) for ax, (k, a, b) in enumerate(zip(n, (x0, y0, z0), (x1, y1, z1))) for i in range(1, k)])
def stick(a, b, w, t, up=(0, 0, 1), taper=1., n=1):
	"""A squared length of wood from a to b, `w` wide and `t` thick, thinner by `taper` at the far end."""
	a, b = V(a), V(b); d = (b - a).normalized(); s = d.cross(V(up)).normalized(); u = s.cross(d)
	def make(bm):
		L = [[bm.verts.new(a.lerp(b, i / n) + s * (x * w * mix(1, taper, i / n) / 2) + u * (y * t * mix(1, taper, i / n) / 2)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for i in range(n + 1)]; bm.faces.new(L[0][::-1]); bm.faces.new(L[-1])
		for p, q in zip(L, L[1:]): [bm.faces.new((p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j])) for j in range(4)]
	return solid(make)
def lathe(prof, k=16, at=(0, 0, 0), to=None):
	"""Turned on a lathe: (radius, height) from bottom to top. `to` is where the axis ends up pointing, if not upwards; a function of height bends it."""
	at = V(at)
	def make(bm):
		L = [[bm.verts.new((r * math.cos(math.tau * j / k), r * math.sin(math.tau * j / k), z)) for j in range(k)] if r > 1e-4 else [bm.verts.new((0, 0, z))] for r, z in prof]
		for a, b in zip(L, L[1:]):
			for j in range(k):
				f = [a[j % len(a)], a[(j + 1) % len(a)], b[(j + 1) % len(b)], b[j % len(b)]]; f = [v for i, v in enumerate(f) if v not in f[:i]]
				if len(f) > 2: bm.faces.new(f)
		for l in (L[0], L[-1]):
			if len(l) > 2: bm.faces.new(l)
	o = solid(make); 
	if to is not None and not callable(to): o.data.transform(V(to).to_track_quat('Z', 'X').to_matrix().to_4x4())
	for v in o.data.vertices: v.co = v.co + at + (V(to(v.co.z)) if callable(to) else V())
	return o
def ringof(c, R, r, seg=16, k=6, axis=(0, 0, 1), arc=(0, math.tau)):
	"""A ring, or part of one."""
	q = V(axis).to_track_quat('Z', 'X').to_matrix(); full = arc[1] - arc[0] > 6.28; P = [(*(V(c) + q @ V((R * math.cos(a), R * math.sin(a), 0))), r) for a in (mix(*arc, i / seg) for i in range(seg + 1))]; return tube(P, seg=k, n=1, side=axis, tip=not full)

# ---- one thing under construction
class Making:
	"""Holds the four skins while they are built. `lean` is applied to every point once, at the end."""
	def __init__(s, rig, sway, lean=lambda p: p): s.rig, s.sway, s.lean = rig, sway, lean; s.flesh, s.face, s.paper, s.iron, s.late = [], [], [], [], []
	def add(s, o, colour, bone=None, kind='skin', to=None, bevel=0., hard=False, loose=0., angle=34):
		"""`bone` is a name, or a function of position giving weights, or nothing for the way the whole thing sways. `hard` keeps faces flat, `bevel` rounds edges."""
		if bevel:
			only(o); m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 1; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(angle); m.use_clamp_overlap = True; w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = False; w.weight = 100; apply(o)
		elif hard:
			for q in o.data.polygons: q.use_smooth = False
		paint(o, colour); mark(o, kind, loose); s.weigh(o, bone); (s.flesh if to is None else to).append(o); return o
	def weigh(s, o, bone): return s.rig.pin(o, bone) if isinstance(bone, str) else s.rig.weigh(o, bone or s.sway)
	def plates(s, o, cuts, colour, bone=None, **k):
		bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.vertex_groups.clear()
		for a in [a.name for a in o.data.color_attributes]: o.data.color_attributes.remove(o.data.color_attributes[a])
		r = plate(o, cuts, **k); paint(r, colour); s.weigh(r, bone); s.iron.append(r); return r
	def settle(s, objs, floor=None):
		for o in objs:
			for v in o.data.vertices:
				v.co = s.lean(v.co)
				if floor is not None: v.co.z = max(v.co.z, floor)
	def wear(s, cap, ties):
		for b, l in (('cap', cap), ('bow', ties)):
			for o in l: s.rig.pin(o, b); s.face.append(o)
		return [*cap, *ties]
	def bake(s, soft, apart=(), distance=.7, soft_strength=.35, apart_strength=.6):
		"""Shade the flesh and the face together, then `apart` (what covers something up when it is shut: a lid) and `soft` (eyes, cloth) each on their own."""
		off = [*soft, *apart]; shade([o for o in [*s.flesh, *s.face] if o not in off], hide=off, distance=distance)
		if apart: shade(apart, strength=apart_strength, ground=False, hide=[o for o in [*s.flesh, *s.face] if o not in apart])
		shade(soft, strength=soft_strength, ground=False)
	def finish(s, name, ice):
		for n, o in (('flesh', s.flesh), ('face', s.face), ('paper', s.paper), ('iron', s.iron), ('ice', [ice])): join(n, o, s.rig)
seams = lambda xs=(), ys=(), zs=(), where=lambda c: True: [*((V((x, 0, 0)), V((1, 0, 0)), where) for x in xs), *((V((0, y, 0)), V((0, 1, 0)), where) for y in ys), *((V((0, 0, z)), V((0, 0, 1)), where) for z in zs)]

# ---- acting
def acts(rig, E, name, n, keys, lids=(), cheeks=(), gaze=(), **more):
	"""One clip. keys: bone -> a change to hold, or [(share of the clip, change)]. Moods close on themselves; acts are written from {} to {}. lids, cheeks, gaze: the same, with shares."""
	out = {}
	for k, v in {**keys, **more}.items():
		v = v if isinstance(v, list) else [(0, v), (1, v)]; v = v if v[-1][0] >= 1 else [*v, (1, v[0][1])]; out[k] = [(round(f * n), c) for f, c in v]
	close = lambda l: [(round(q[0] * n), *q[1:]) for q in (l if l[-1][0] >= 1 else [*l, (1, *l[0][1:])])]
	if lids: out |= E.lids(close(lids))
	if cheeks: out |= E.lids(close(cheeks), 'cheek')
	if gaze: out |= E.gaze(close(gaze))
	rig.clip(name, out)
def wave(n, f, start=0.):
	"""n beats over a clip: f(i) gives the change at each half beat."""
	return [(i / (2 * n), f(i)) for i in range(2 * n)]
def shiver(a, b, k, f):
	"""k quick changes between shares a and b, resting outside them."""
	return [(0, {}), *((mix(a, b, i / (k - 1)), f(i)) for i in range(k)), (1, {})]
def two(k, v):
	"""A left and a right bone from one set of keys, mirrored. v: a change, or [(share, change)]."""
	turn = lambda d, s: {a: ((b[0] * s, b[1], b[2] * s) if a == 'rot' else (b[0], b[1] * s, b[2]) if a == 'loc' else b) for a, b in d.items()}
	return {f'{k}{n}': [(f, turn(d, s)) for f, d in v] if isinstance(v, list) else turn(v, s) for s, n in zip(S, 'RL')}
