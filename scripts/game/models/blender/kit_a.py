"""What the animals share on top of kit.py: a body to hang things on, and a way to work on clips without modelling again.
`Beast.done` keeps the finished shapes in the temporary folder, and `again(name)`, called inside Blender, redoes only the clips on them."""
from kit import *
import json, tempfile
TMP = os.path.join(os.environ.get('TMPDIR', tempfile.gettempdir()), 'cast-a-stage')
ramp = lambda a, b, x0, x1: (lambda p, t: a.lerp(b, step(x0, x1, t)))  # colour along a lock, from root to tip

class Beast:
	"""Holds the four skins while they are made."""
	def __init__(s, name, rig, eyes): s.name, s.rig, s.E = name, rig, eyes; s.flesh, s.face, s.papers, s.irons, s.soft, s.hung = [], [], [], [], [], []
	def hide(s, o, colour, bones):
		"""The one big skin: painted, weighted by heat, and what everything else takes its weights and colours from."""
		paint(o, colour)
		for v in o.data.vertices: v.co.z = max(v.co.z, .002)
		s.rig.melt(o, bones); s.skin = o; s.flesh.insert(0, o); kd = kdtree.KDTree(len(o.data.vertices)); [kd.insert(v.co, i) for i, v in enumerate(o.data.vertices)]; kd.balance(); s.body = dict(o=o, kd=kd); s.dye = o; return o
	def also(s, *objs):
		"""Paper, iron and ice take their colours and weights from the big skin and from these as well."""
		bpy.ops.object.select_all(action='DESELECT'); new = []
		for o in (s.skin, *objs): c = o.copy(); c.data = o.data.copy(); c.modifiers.clear(); c.parent = None; bpy.context.collection.objects.link(c); c.select_set(True); new.append(c)
		bpy.context.view_layer.objects.active = new[0]; bpy.ops.object.join(); s.dye = new[0]; s.dye.name = 'dye'; s.dye.hide_render = True
	def near(s, at): return s.skin.data.vertices[s.body['kd'].find(V(at))[1]]
	def add(s, o, colour, bone, kind='skin', to=None, loose=0.):
		"""A hard part on one bone. Skin goes with the flesh, anything else with the face that all four skins wear."""
		paint(o, colour); mark(o, kind, loose); s.rig.pin(o, bone); (to if to is not None else s.flesh if kind == 'skin' else s.face).append(o); return o
	def tuft(s, at, tip, w, tone, flat=.42, bend=.14, up=(0, 0, 1), seg=6, rows=4, bone=None, loose=1.):
		"""A clump of fur or a feather. `tone`: (root, tip) or a function of (place, share of the way to the tip). It hangs on `bone`, or rides the skin under its root."""
		o = lock(at, tip, w, flat, up, bend, seg, rows); a, z = V(at), V(tip); L = (z - a).length; d = (z - a) / L; k = lambda p: clamp((p - a).dot(d) / L)
		paint(o, (lambda p, n: tone(p, k(p))) if callable(tone) else (lambda p, n: tone[0].lerp(tone[1], step(.1, .95, k(p))))); mark(o, 'skin', lambda p: k(p) * loose)
		s.rig.pin(o, bone) if bone else s.rig.ride(o, s.body, at); s.flesh.append(o); return o
	def bendy(s, o, colour, fn, kind='skin', to=None, loose=0.):
		"""A soft part of its own, like a stalk or a leaf: weights come from `fn`, a function of position."""
		paint(o, colour); mark(o, kind, loose); s.rig.weigh(o, fn); (to if to is not None else s.flesh if kind == 'skin' else s.face).append(o); return o
	def eyes(s): s.E.build(s.rig); s.face += s.E.parts
	def wear(s, cap, ties, place='cap bow'.split()):
		for o in cap: s.rig.pin(o, place[0]); s.face.append(o)
		for o in ties: s.rig.pin(o, place[1]); s.face.append(o)
		s.hung += [*cap, *ties]
	def shaded(s, apart=()):
		"""apart: things that move about over the rest, and must not leave their shadow on it."""
		for o in [*s.flesh, *s.face]:
			for v in o.data.vertices: v.co.z = max(v.co.z, .002)
		soft = [*s.E.parts, *s.hung, *s.soft, *apart]; lids = [*apart, *(o for o in s.E.parts if apart or o.vertex_groups[0].name.startswith(('lid', 'cheek')))]
		shade([o for o in [*s.flesh, *s.face] if o not in soft], hide=[*lids, *s.hung, *s.soft]); shade(soft, strength=.35, ground=False)
	def hold(s, o, b):
		"""b: a bone, a function of position, or nothing for a sheet that bends with the skin."""
		s.rig.weigh(o, b) if callable(b) else s.rig.pin(o, b) if b else s.rig.follow(o, s.dye, 1)
	def paper(s, *main, pinned=()):
		"""main: sheets that bend with the skin. pinned: (sheet, bone)."""
		for o, b in [*((o, None) for o in main), *pinned]:
			for v in o.data.vertices: v.co.z = max(v.co.z, .002)
			borrow(o, s.dye); mark(o); s.hold(o, b); s.papers.append(o)
		shade(s.papers, hide=[*s.flesh, *s.face], strength=.9)
	def iron(s, *main, pinned=()):
		for o, b in [*((o, None) for o in main), *pinned]:
			for v in o.data.vertices: v.co.z = max(v.co.z, .002)
			borrow(o, s.dye); s.hold(o, b); s.irons.append(o)
		shade(s.irons, hide=[*s.flesh, *s.face, *s.papers])
	def ice(s, smooth=2, also=(), **k):
		"""also: things that are not flesh but should be caught in it, like feet."""
		lump = freeze('ice', [*s.flesh, *also], **k); paint(lump, lin(0x9fd4e6)); s.lump = lump; s.smooth = smooth
	def done(s, iks=(), flat=()):
		"""Pour everything, keep a copy for `again`, then act and export. iks: (bone, target, chain length)."""
		s.rig.follow(s.lump, join('flesh', s.flesh, s.rig), s.smooth)  # ice takes hold of wings and ears too, not only of the big skin
		if s.dye.name == 'dye': bpy.data.objects.remove(s.dye)
		for n, o in (('face', s.face), ('paper', s.papers), ('iron', s.irons), ('ice', [s.lump])): join(n, o, s.rig)
		os.makedirs(TMP, exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=f'{TMP}/{s.name}.blend', copy=True)
		json.dump(dict(at={str(k): [*v] for k, v in s.E.at.items()}, look={str(k): [*v] for k, v in s.E.look.items()}, r=s.E.r, iks=[*iks], flat=[*flat]), open(f'{TMP}/{s.name}.json', 'w')); perform(s.name, s.rig, s.E, iks, flat)

def perform(name, rig, E, iks, flat):
	for b, g, n in iks: c = rig.arm.pose.bones[b].constraints.new('IK'); c.target = rig.arm; c.subtarget = g; c.chain_count = n
	exec(compile(open(os.path.join(HERE, f'{name}_acts.py')).read(), f'{name}_acts.py', 'exec'), {**globals(), 'rig': rig, 'E': E})
	if iks:
		chain = []
		for b, _, n in iks:
			q = rig.arm.data.bones[b]
			for _ in range(n): chain.append(q.name); q = q.parent
		rig.bake(chain, flat=[*flat])
	export(name)
def again(name):
	"""Clips only, on the shapes kept by the last full run."""
	bpy.ops.wm.open_mainfile(filepath=f'{TMP}/{name}.blend'); d = json.load(open(f'{TMP}/{name}.json')); rig = Rig.__new__(Rig); rig.arm = bpy.data.objects['rig']; rig.clips = {}
	E = Eyes({int(k): V(v) for k, v in d['at'].items()}, {int(k): V(v) for k, v in d['look'].items()}, d['r']); perform(name, rig, E, d['iks'], d['flat'])

# ---- writing clips
def add(base, k): return {**base, **k, **({'rot': tuple(x + y for x, y in zip(base.get('rot', (0, 0, 0)), k['rot']))} if 'rot' in k else {}), **({'loc': tuple(x + y for x, y in zip(base.get('loc', (0, 0, 0)), k['loc']))} if 'loc' in k else {})}
def on(base, keys): return [(f, add(base, k)) for f, k in keys]
def shake(f0, n, a, ax, end, every=2):
	"""A shiver that dies away: n swings of up to `a` degrees about axis ax, beginning at frame f0."""
	return [(0, {}), (f0, {})] + [(f0 + every + i * every, D(tuple(a * (1 - i / n) * (-1) ** i if k == ax else 0 for k in range(3)))) for i in range(n)] + [(f0 + every * (n + 1), {}), (end, {})]
def act(end, *keys):
	"""An act on one bone: starts and ends at rest."""
	return [(0, {}), *keys, (end, {})]
def swing(n, a, ax, times, base=None):
	"""A loop of n frames that swings `times` times by a degrees about axis ax, round `base`."""
	return on(base or {}, [(round(n * i / (2 * times)), D(tuple(a * (-1) ** i if k == ax else 0 for k in range(3)))) for i in range(2 * times)] + [(n, D(tuple(a if k == ax else 0 for k in range(3))))])
def hold(n, d): return [(0, d), (n, d)]
def value(keys, f):
	"""What a list of keys says at frame f, eased: (turn, shift, size)."""
	full = lambda d: (V(d.get('rot', (0, 0, 0))), V(d.get('loc', (0, 0, 0))), V(d['scale']) if not isinstance(d.get('scale', 1), (int, float)) else V((d.get('scale', 1),) * 3))
	ks = sorted(keys, key=lambda k: k[0]); a = [k for k in ks if k[0] <= f] or ks[:1]; b = [k for k in ks if k[0] >= f] or ks[-1:]; (fa, da), (fb, db) = a[-1], b[0]; t = step(fa, fb, f) if fb > fa else 0; return [mix(x, y, t) for x, y in zip(full(da), full(db))]
def steady(keys, head, *under):
	"""A head that keeps its own shape however much the parts under it stretch."""
	under = [u for u in under if any('scale' in d for _, d in keys.get(u, []))]
	if not under: return keys
	hs = keys.get(head) or [(0, {}), (max(f for u in under for f, _ in keys[u]), {})]; out = []
	for f in sorted({f for k in (hs, *(keys[u] for u in under)) for f, _ in k}):
		r, l, s = value(hs, f)
		for u in under: q = value(keys[u], f)[2]; s = V((s.x / q.x, s.y / q.y, s.z / q.z))
		out.append((f, dict(rot=tuple(r), loc=tuple(l), scale=tuple(s))))
	return {**keys, head: out}

def pose(s, bone, frame, rot=(0, 0, 0), loc=(0, 0, 0), scale=(1, 1, 1)):
	"""As in kit.py, but each key goes the short way from the one before it, so that a thing can turn right over."""
	b = s.arm.pose.bones[bone]; r = b.bone.matrix_local.to_3x3(); scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale; q = (r.inverted() @ Euler([math.radians(a) for a in rot]).to_matrix() @ r).to_quaternion(); was = s.__dict__.setdefault('was', {}); a = s.arm.animation_data.action.name
	if (a, bone) in was and was[a, bone].dot(q) < 0: q.negate()
	was[a, bone] = q.copy(); b.rotation_quaternion = q; b.location = r.inverted() @ V(loc); b.scale = [scale[max(range(3), key=lambda k: abs(r.col[i][k]))] for i in range(3)]
	for p in ('rotation_quaternion', 'location', 'scale'): b.keyframe_insert(p, frame=frame)
Rig.pose = pose
def fin(roots, tips, dip=.70, t=.022, out=(0, 1, 0)):
	"""Skin stretched between rays, hollowed at its edge, thick at the root. Closed, so that ice can be poured round it."""
	bm = bmesh.new(); n = len(roots); R = [V(p) for p in roots]; T = [V(p) for p in tips]; o = V(out).normalized(); rim = []
	for i in range(n):
		rim.append((T[i], .35, R[i]))
		if i < n - 1: a, b = R[i].lerp(R[i + 1], .5), T[i].lerp(T[i + 1], .5); rim.append((a.lerp(b, dip), .30, a))
	sides = []
	for s in (1, -1): sides.append([(bm.verts.new(r + o * t * s), bm.verts.new(p.lerp(r, .45) + o * t * s * (.9 if k > .32 else .45)), bm.verts.new(p + o * t * s * k)) for p, k, r in rim])
	for q, s in zip(sides, (1, -1)):
		for a, b in zip(q, q[1:]):
			for j in range(2): f = (a[j], b[j], b[j + 1], a[j + 1]); bm.faces.new(f if s > 0 else f[::-1])
	A, B_ = sides; m = len(rim)
	for i in range(m - 1): bm.faces.new((A[i][2], A[i + 1][2], B_[i + 1][2], B_[i][2])); bm.faces.new((A[i + 1][0], A[i][0], B_[i][0], B_[i + 1][0]))
	for i in (0, m - 1):
		for j in range(2): bm.faces.new((A[i][j], A[i][j + 1], B_[i][j + 1], B_[i][j]))
	bmesh.ops.triangulate(bm, faces=bm.faces); return obj('fin', bm)

def stripe(skin, side, path, lift=.024, across=3):
	"""A mark laid on the flank of a finished skin, sharper than paint can be. path: (x, z, half width), from one end to the other."""
	tree = __import__('mathutils').bvhtree.BVHTree.FromPolygons([v.co for v in skin.data.vertices], [p.vertices for p in skin.data.polygons]); bm = bmesh.new(); rows = []
	for x, z, w in path:
		row = []
		for j in range(across):
			at, n, *_ = tree.ray_cast(V((x + w * (2 * j / (across - 1) - 1), 3 * side, z)), V((0, -side, 0)))
			if at is None: break
			k = 1 if 0 < j < across - 1 else .62; row.append((bm.verts.new(at + n * lift * k), bm.verts.new(at - n * .03)))
		if len(row) == across: rows.append(row)
	for a, b in zip(rows, rows[1:]):
		for j in range(across - 1): bm.faces.new((a[j][0], a[j + 1][0], b[j + 1][0], b[j][0])); bm.faces.new((a[j + 1][1], a[j][1], b[j][1], b[j + 1][1]))
		for j in (0, across - 1): bm.faces.new((a[j][0], b[j][0], b[j][1], a[j][1]))
	for r in (rows[0], rows[-1]):
		for j in range(across - 1): bm.faces.new((r[j][0], r[j][1], r[j + 1][1], r[j + 1][0]))
	for v in [v for v in bm.verts if not v.link_faces]: bm.verts.remove(v)
	bmesh.ops.triangulate(bm, faces=bm.faces); return obj('stripe', bm)
