"""Extra tools for land and plants: sweeps, boards, leaves and round-the-curve weights. Used with `from kit import *; from kit_e import *`."""
from kit import *

def sweep(rows, closed=False, caps=True, flat=False):
	"""A skin through rows of points, all rows alike in number. `closed` joins the last point of a row to its first."""
	bm = bmesh.new(); L = [[bm.verts.new(p) for p in r] for r in rows]; n = len(rows[0])
	for a, b in zip(L, L[1:]):
		for i in range(n if closed else n - 1): j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
	if closed and caps:
		for e in (L[0], L[-1]): c = bm.verts.new(sum((v.co for v in e), V()) / n); [bm.faces.new((e[i], e[(i + 1) % n], c)) for i in range(n)]
	bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges); o = obj('sweep', bm)
	if not closed and sum(q.normal.z * q.area for q in o.data.polygons) < 0:  # an open sheet has no outside, so it is told: up
		o.data.flip_normals()
	if flat: hard(o)
	return o
def hard(o):
	for q in o.data.polygons: q.use_smooth = False
	return o
def block(c, size, turn=(0, 0, 0), n=(1, 1, 1), bevel=0., taper=0.):
	"""A board or a stone: middle, full sizes, turn in degrees. `taper` narrows its top."""
	bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
	for ax, k in enumerate(n):
		for i in range(1, k): d = V((0, 0, 0)); d[ax] = 1; bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=d * (i / k - .5), plane_no=d)
	R = Euler([math.radians(a) for a in turn]).to_matrix()
	for v in bm.verts: k = 1 - taper * (v.co.z + .5); v.co = V(c) + R @ V((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2]))
	o = obj('block', bm)
	if bevel:
		only(o); m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 1; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(34); m.use_clamp_overlap = True; w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = False; w.weight = 100; apply(o); return o
	return hard(o)
def leaf(base, tip, w, up=(0, 0, 1), teeth=6, bite=.35, bend=.15, fold=.25, thick=.03, wide=.35):
	"""A saw-edged leaf, folded along its rib, with a real thickness. `bite` is how deep the teeth are cut, `bend` how far it bows, `wide` where it is widest."""
	base, tip = V(base), V(tip); d = tip - base; L = d.length; d.normalize(); u = V(up); u = (u - d * u.dot(d)).normalized(); s = d.cross(u); mid, R, Lft = [], [], []
	n = teeth * 2
	for j in range(n + 1):
		t = j / n; half = w * (math.sin(min(1, t / wide) * math.pi / 2) if t < wide else math.cos((t - wide) / (1 - wide) * math.pi / 2) ** .8); half *= 1 if j % 2 else 1 - bite; adv = (.5 if j % 2 else -.15) / n * L
		c = base + d * (L * t) + u * (math.sin(t * math.pi) * bend * L); mid.append(c); e = lambda k: c + d * adv * (1 if 0 < j < n else 0) + s * (half * k) + u * (half * fold); R.append(e(1)); Lft.append(e(-1))
	bm = bmesh.new(); lay = lambda o: [[bm.verts.new(p + u * o) for p in r] for r in (Lft, mid, R)]; A = lay(thick / 2); B = lay(-thick / 2)
	for j in range(n):
		for a, b in ((0, 1), (1, 2)): bm.faces.new((A[a][j], A[b][j], A[b][j + 1], A[a][j + 1])); bm.faces.new((B[a][j], B[a][j + 1], B[b][j + 1], B[b][j]))
		for k in (0, 2): bm.faces.new((A[k][j], A[k][j + 1], B[k][j + 1], B[k][j]))
	bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.dissolve_degenerate(bm, dist=1e-4, edges=bm.edges); return obj('leaf', bm)

class Line:
	"""A curve through points, asked how far along it any place is: for weights that follow a stem, a wave or a road."""
	def __init__(s, pts, n=10):
		s.p = [V(q[:3]) for q in spline([list(q) for q in pts], n)]; s.d = [0.]
		for a, b in zip(s.p, s.p[1:]): s.d.append(s.d[-1] + (b - a).length)
		s.L = s.d[-1]
	def near(s, q):
		best = (9e9, 0.)
		for i, (a, b) in enumerate(zip(s.p, s.p[1:])): e = b - a; u = clamp((q - a).dot(e) / max(1e-9, e.length_squared)); r = (a + e * u - q).length_squared; best = min(best, (r, s.d[i] + e.length * u))
		return best[1], math.sqrt(best[0])
	def at(s, d):
		for i in range(len(s.p) - 1):
			if s.d[i + 1] >= d: return s.p[i].lerp(s.p[i + 1], (d - s.d[i]) / max(1e-9, s.d[i + 1] - s.d[i]))
		return s.p[-1].copy()
	def way(s, d): return (s.at(min(s.L, d + .02)) - s.at(max(0, d - .02))).normalized()
def along(line, joints, soft=.2):
	"""Weights down a chain. joints: [(bone, where it starts along the line)]; each hands over to the next across `soft`."""
	def fn(p):
		t = line.near(p)[0]; w = {}; left = 1.
		for i in range(len(joints) - 1, 0, -1): b, d = joints[i]; k = step(d - soft, d + soft, t); w[b] = w.get(b, 0) + left * k; left *= 1 - k
		w[joints[0][0]] = w.get(joints[0][0], 0) + left; return w
	return fn
def blend(*fns):
	"""Mix weight functions: (fn, share) pairs, where a share may be a function of position."""
	def fn(p):
		out = {}
		for f, k in fns:
			k = k(p) if callable(k) else k
			for b, w in f(p).items(): out[b] = out.get(b, 0) + w * k
		return out
	return fn
def tris(objs): return sum(len(q.vertices) - 2 for o in objs for q in o.data.polygons)
def census(**k): print('CHECK parts ' + ', '.join(f'{n} {tris(v)}' for n, v in k.items()))
def nodder(F):
	"""For things that do not face straight down -X. Returns N(lean the way it looks, lean to its left, turn about itself, shift, size) as one change for a clip."""
	def nod(a, side=0., tw=0.): return tuple(math.degrees(k) for k in (Q(V((0, 0, 1)).cross(F), math.radians(a)) @ Q(F, math.radians(side)) @ Q((0, 0, 1), math.radians(tw))).to_euler())
	return lambda a=0., side=0., tw=0., l=None, s=None: D(nod(a, side, tw), l, s)
def hold(n, **d):
	"""The same change for n frames, for any number of bones."""
	return {k: [(0, v), (n, v)] for k, v in d.items()}
def stand(o, z=-.03):
	"""Flatten whatever is under the ground, so that a body stands on a sole and not on a keel."""
	for v in o.data.vertices: v.co.z = max(v.co.z, z)
	return o
def _gaze(s, ks):
	"""As in the kit, which takes it that eyes look down -X. These look all ways, so the size leaves alone whichever axis is nearest to the look;
	and a small pupil bulges a little, or the iris lies flat in the ball and breaks up."""
	out = {}
	for i, n in ((1, 'R'), (-1, 'L')): ax = max(range(3), key=lambda a: abs(s.look[i][a])); out[f'pupil{n}'] = [(f, dict(rot=(0, up, side), scale=tuple(1 + max(0., 1 - k) * 1.6 if a == ax else k for a in range(3)))) for f, side, up, k in ks]
	return out
Eyes.gaze = _gaze
def right_of(F): return V(F).cross(V((0, 0, 1))).normalized()  # the side that is +1 in `S`: lids frown the wrong way round if the eyes are swapped
