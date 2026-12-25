"""People. What they need that beasts don't: turned shapes, straight-legged walking worked out by hand, and cloth that legs can push."""
from kit import *

def lathe(prof, seg=20, at=(0, 0, 0), warp=None, squash=1.):
	"""A turned shape from (radius, height) points, first and last on the axis. Closed, so it can go into `clay`."""
	bm = bmesh.new(); at = V(at); loops = []
	for r, z in prof:
		if r < 1e-6: loops.append([bm.verts.new(at + V((0, 0, z)))]); continue
		loops.append([bm.verts.new(at + V((r * math.cos(a), r * math.sin(a) * squash, z))) for a in (math.tau * i / seg for i in range(seg))])
	for a, b in zip(loops, loops[1:]):
		for i in range(seg):
			j = (i + 1) % seg
			if len(a) == 1: bm.faces.new((a[0], b[i], b[j]))
			elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
			else: bm.faces.new((a[i], a[j], b[j], b[i]))
	if warp:
		for v in bm.verts: v.co = warp(v.co)
	return obj('lathe', bm)
def slab(c, size, rot=(0, 0, 0), bevel=0., cuts=0):
	"""A block, its edges rounded a little."""
	bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
	if cuts: bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=cuts, use_grid_fill=True)
	bmesh.ops.transform(bm, matrix=M.LocRotScale(V(c), Euler([math.radians(a) for a in rot]), V(size)), verts=bm.verts)
	if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .5], offset=bevel, segments=1, affect='EDGES', profile=.6)
	return obj('slab', bm)
def strip(pts, w, t, side=(0, 1, 0)):
	"""A ribbon through points: `w` half width (a number, or one for each point), `t` half thickness."""
	ws = w if isinstance(w, (list, tuple)) else [w] * len(pts); return tube([(*p, a, t) for p, a in zip(pts, ws)], seg=6, n=1, side=side, power=.6)

# ---- walking, worked out: two straight bones from hip to ankle, in the plane the body moves in
ANG = lambda v: math.atan2(v[0], v[2])  # turning by +a about y adds a to this
class Leg:
	def __init__(s, hip, knee, ankle, heel=.07, ball=.17):
		"""heel, ball: how far behind and ahead of the ankle the foot can pivot."""
		s.h, s.k, s.a = V(hip), V(knee), V(ankle); s.l1 = V((s.k.x - s.h.x, 0, s.k.z - s.h.z)).length; s.l2 = V((s.a.x - s.k.x, 0, s.a.z - s.k.z)).length; s.r1, s.r2 = ANG(s.k - s.h), ANG(s.a - s.k); s.heel, s.ball = heel, ball
	def solve(s, dx, dz, pitch, body=(0, 0, 0), tilt=0.):
		"""Foot moved by dx (+ is behind) and dz, pitched by `pitch` degrees (+ is toes up) about whichever end is down; body moved by `body` and tilted about its own joint. Gives thigh, shin, foot turns in degrees."""
		p = math.radians(pitch); up = s.a.z
		piv = V((-s.ball if pitch < 0 else s.heel, 0, -up)); r = V((piv.x * math.cos(p) + piv.z * math.sin(p), 0, -piv.x * math.sin(p) + piv.z * math.cos(p))); A = V((s.a.x + dx + piv.x - r.x, 0, s.a.z + dz + piv.z - r.z))
		H = V((s.h.x + body[0], 0, s.h.z + body[2])); d = A - H; D = min(d.length, (s.l1 + s.l2) * .999); D = max(D, abs(s.l1 - s.l2) + .02); c = clamp((s.l1 ** 2 + D * D - s.l2 ** 2) / (2 * s.l1 * D), -1, 1); a1 = ANG(d) + math.acos(c)  # knee ahead: towards -x, which for a hanging bone is +a
		k = H + V((math.sin(a1), 0, math.cos(a1))) * s.l1; e = H + d.normalized() * D; a2 = ANG(e - k); t = math.radians(tilt); w = lambda x: (x + math.pi) % math.tau - math.pi
		return tuple(math.degrees(w(x)) for x in (a1 - s.r1 - t, a2 - s.r2 - a1 + s.r1, p - (a2 - s.r2)))
def knit(at, ts, seg=8, power=.75, side=(0, 0, 1), tip=False):
	"""A tube through at(t) -> (x, y, z, half width, half thickness), with a double ring wherever a stripe begins or ends, so that stripes stay crisp on few points."""
	out = []
	for t, twice in ts: out += [t - .004, t + .004] if twice else [t]
	return tube([at(t) for t in out], seg=seg, n=1, side=side, power=power, tip=tip)
def count(objs, name):
	print(f'PLATES {name}:', ', '.join(f'{o.name} {sum(len(p.vertices) - 2 for p in o.data.polygons)}' for o in objs))

# ---- acting on two legs
def arm(fwd=0, out=0, turn=0, **k): return dict(rot=(out, fwd, turn), **k)  # + swings forward, + lifts away from the side
class Film:
	"""Keys for a whole person at once: where the body is, where each foot is, and what else turns. Legs and skirts follow by themselves."""
	def __init__(s, legs, rest=None): s.legs, s.rest, s.keys = legs, rest or {}, {}
	def put(s, f, bone, d): s.keys.setdefault(bone, []).append((f, d))
	def at(s, f, body=(0, 0, 0), lean=0, roll=0, yaw=0, R=(0, 0, 0), L=(0, 0, 0), fling=0, hem=1., size=None, **more):
		"""body: shift of the hips. lean: + is backwards. R, L: foot shift (+x behind, z up) and pitch (+ is toes up)."""
		s.put(f, 'body', dict(loc=body, rot=(roll, lean, yaw), **({'scale': size} if size else {}))); th = {}
		for i, (n, q) in enumerate((('R', R), ('L', L))):
			a, b, c = s.legs[S[i]].solve(q[0], q[1], q[2], body, lean); th[n] = a; out = q[3] if len(q) > 3 else 0; s.put(f, f'thigh{n}', D((out * S[i], a, 0))); s.put(f, f'shin{n}', D((0, b, 0))); s.put(f, f'foot{n}', D((-out * S[i], c, 0)))
		hi, lo = max(th.values()), min(th.values()); s.put(f, 'hemF', D((0, max(0, hi) * .82 * hem + fling, 0))); s.put(f, 'hemB', D((0, min(0, lo) * .55 * hem - fling, 0))); s.put(f, 'hemR', D((fling + max(0, hi) * .10, th['R'] * .30 * hem, 0))); s.put(f, 'hemL', D((-fling - max(0, hi) * .10, th['L'] * .30 * hem, 0)))
		for k, v in {**{k: v for k, v in s.rest.items() if k not in more}, **more}.items():
			for n in ('RL' if k in ('arm', 'fore', 'hand') else ['']):
				d = v if isinstance(v, dict) else D(v)
				if n and 'rot' in d: q = 1 if n == 'R' else -1; d = {**d, 'rot': (d['rot'][0] * q, d['rot'][1], d['rot'][2] * q)}
				s.put(f, k + n, d)
		return s
	def done(s, *more):
		for m in more:
			for k, v in m.items(): s.keys[k] = v
		return s.keys
def gait(legs, n, stance, duty, lift=.1, pitch=(12, -38), kick=-30, bounce=.03, low=.03, lean=-6, sway=0., twist=8, swing=30, elbow=20, pump=0., out=6, fwd=0, head=None, fling=3, lid=(8, 6), rest=None, foot=None, more=None, late=0., rise=1.):
	"""One step of each foot in `n` frames. The planted foot goes back at an even pace, so that feet grip a road going by at stance / duty lengths a step."""
	F = Film(legs, rest)
	def step_(p):
		p %= 1
		if p < duty: u = p / duty; return (-stance / 2 + stance * u, 0, pitch[0] * max(0, 1 - u * 4) + pitch[1] * step(.62, 1, u) * u)
		u = (p - duty) / (1 - duty); e = u * u * (3 - 2 * u); return (stance / 2 - stance * e, lift * math.sin(math.pi * u ** (.75 if late <= 0 else 1 + late)), mix(pitch[1], pitch[0], step(.3, 1, u)) + kick * math.sin(math.pi * min(1, u * 1.35)))
	for f in range(0, n + 1, 2):
		ph = f / n; w = math.tau * ph; b = -math.cos(2 * w - math.pi * 2 * duty) * bounce; c = math.cos(w); g = foot or step_; v = math.sin(2 * w - math.pi * 2 * duty)
		k = dict(chest=(0, lean * .35, -twist * c), hips=(0, 0, twist * .6 * c), neck=(0, -lean * .45, twist * .4 * c), head=head(ph) if callable(head) else head or (0, -lean * .55 + 2 * v, 0), armR=arm(fwd - swing * c, out), armL=arm(fwd + swing * c, -out), foreR=arm(elbow - pump * c), foreL=arm(elbow + pump * c), hat=D((0, 2.5 * v, 0), (0, 0, .012 * max(0, -v) * rise)), lid=D((0, lid[0] + lid[1] * math.sin(2 * w - 1.2), 0)), bag=D((6 * c, 8 * v, 0))) | (more(ph) if more else {})
		F.at(f, **(dict(body=(0, sway * math.sin(w), -low + b), lean=lean * .45, roll=-sway * 60 * math.sin(w), R=g(ph), L=g(ph + .5), fling=fling * (1 + .8 * v)) | k))
	return F

# ---- arms with no bones in them: four pieces along a bend, so they can be long, and stretch
def swing(a, b): return V(a).normalized().rotation_difference(V(b).normalized()).to_matrix()
class Hose:
	"""shoulder, two points before the elbow... `joints` are where the five joints rest: shoulder, half way, elbow, half way, wrist. `up`: where the elbow wants to be."""
	def __init__(s, joints, up): s.j = [V(p) for p in joints]; s.up = V(up).normalized(); s.d = [b - a for a, b in zip(s.j, s.j[1:])]; s.a, s.b = (s.j[2] - s.j[0]).length, (s.j[4] - s.j[2]).length
	def bend(s, S0, T, up=None, sag=.16, slack=1.):
		"""Where the five joints go to get from S0 to T: an elbow, rounded off. Longer than itself if it must."""
		d = T - S0; D = d.length; k = max(slack, D / ((s.a + s.b) * .985)); a, b = s.a * k, s.b * k; D = max(D, abs(a - b) + .03); n = d.normalized(); u = V(up or s.up); u = (u - n * u.dot(n)).normalized(); x = (a * a + D * D - b * b) / (2 * D); h = math.sqrt(max(0, a * a - x * x)); E = S0 + n * x + u * h; o = u * sag * h; return [S0, S0.lerp(E, .5) + o, E, E.lerp(T, .5) + o, V(T)]
	def solve(s, T, body=None, at=(0, 0, 0), pivot=(0, 0, 0), up=None, hand=(0, 0, 0), sag=.16):
		"""Turns and stretches for the four pieces and the hand, in degrees. `body`: how the thing the arm hangs on is turned (degrees), `at`: shifted, `pivot`: about where. `hand`: which way it faces, whatever the arm does."""
		B = Euler([math.radians(q) for q in (body or (0, 0, 0))]).to_matrix(); pv = V(pivot); S0 = B @ (s.j[0] - pv) + pv + V(at); P = s.bend(S0, V(T), up, sag); R = B; out = []; loc = V(); H = Euler([math.radians(q) for q in hand]).to_matrix()
		for i in range(4):
			v = P[i + 1] - P[i]; W = swing(s.d[i], v); out.append(dict(rot=[math.degrees(q) for q in (R.transposed() @ W).to_euler()], loc=tuple(loc))); R = W; loc = W.transposed() @ v - s.d[i]
		out.append(dict(rot=[math.degrees(q) for q in (R.transposed() @ H).to_euler()], loc=tuple(loc))); return out
