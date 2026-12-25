"""The church: a face, a mouth with a carpet for a tongue, and a bell it cannot help ringing.
Rebuild: scripts/game/models/build.sh church"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
fresh(); random.seed(11)
CHALK, STONE, SHADOW, ROOF, ROOF2, ROOF3, WOOD, IRON, GLOW, BRASS, INK, EYEW, RUG = lin(0xeadcc0), lin(0xc7b08c), lin(0x927a5c), lin(0x57404f), lin(0x7a5566), lin(0x946675), lin(0x7c4c33), lin(0x35302e), lin(0xf3c667), lin(0xd79a3c), lin(0x1d1714), lin(0xf5ebcf), lin(0x9a4440)
FX, MX, BX = -.98, -.10, 1.20                                              # tower front, where nave meets tower, nave back
TX, TW, NW, NH, RH, TH, BH = -.54, .52, .47, .98, 1.50, 1.54, 2.40         # tower middle and half width; nave half width, eaves, ridge; top of the wall, top of the belfry
ARCH = dict(w=.30, spring=.52, top=.90)
def warp(p):
	"""Built square, then leaned on for four hundred years."""
	x, y, z = p; g = min(1, z / .5); belly = 1 + .05 * math.sin(clamp(z / 1.5) * math.pi); w = noise.noise_vector(V((x * 1.3, y * 1.3, z * 1.1)) + V((4, 7, 1))) * .055 * g
	return V((x * (1 if x > MX else belly) - .04 * z * z + w.x, y * belly + .12 * math.sin(z * 1.2) * g + w.y, z * (1 + .035 * math.sin(x * 2.2 + 1) * g) + w.z * .7))
E = Eyes({s: V((FX - .035, .235 * s, 1.235)) for s in S}, {s: V((-.93, .34 * s, .02)).normalized() for s in S}, .145, white=0xf7e3a6, iris=0xb8752a, lid=ROOF2, under=ROOF2, upper=-34, lower=54, pupil=.40)
BELL = V((TX, 0, TH + .60))
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.1, 0, .02), None), nave=('body', (.5, 0, .02), None), tower=('body', (TX, 0, .05), None), bell=('tower', BELL, None), head=('tower', (TX, 0, BH), None), hat=('head', (TX + .06, .02, BH + .42), None), tip=('hat', (-.32, .06, BH + .76), None), vane=('tip', (-.10, .11, BH + .98), None), teeth=('tower', (FX, 0, .86), None), rug=('body', (FX, 0, .02), None), cap=('tip', (-.34, .06, BH + .78), None), bow=('tower', (FX - .10, 0, 1.0), None))
for s, n in zip(S, 'RL'): bones[f'door{n}'] = ('tower', (FX - .03, (ARCH['w'] + .0) * s, .02), None)
bones |= E.bones('tower'); rig = Rig({k: (p, warp(V(h)), None) for k, (p, h, t) in bones.items()}); flesh = []; face = []; keepround = []
def sway(p):
	"""The tower bends from the ground up and the hat follows late, so that one mesh leans without tearing."""
	if p.x > MX + .12: return {'nave': 1}
	a, b, c, d = step(.25, 1.2, p.z), step(BH - .06, BH + .04, p.z), step(BH + .3, BH + .55, p.z), step(BH + .66, BH + .9, p.z); return dict(body=1 - a, tower=a * (1 - b), head=b * (1 - c), hat=c * (1 - d), tip=d)
def add(o, colour, bone=None, kind='skin', to=flesh, hard=True, bevel=0.):
	"""`hard` keeps every face flat, `bevel` rounds the edges a little where they will be seen."""
	if bevel:
		only(o); m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 1; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(34); m.use_clamp_overlap = True; w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = False; w.weight = 100; apply(o)
	elif hard:
		for q in o.data.polygons: q.use_smooth = False
	paint(o, colour); mark(o, kind); rig.weigh(o, sway) if bone is None else rig.pin(o, bone); to.append(o); return o
def solid(make): bm = bmesh.new(); make(bm); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); return obj('solid', bm)
def box(x0, x1, y0, y1, z0, z1, n=(1, 1, 1), shift=0, turn=None):
	"""A block, cut `n` times each way so that shading and leaning have points to hold on to. `shift` slopes its top."""
	bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); c = V(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
	for ax, k in enumerate(n):
		for i in range(1, k): d = V((0, 0, 0)); d[ax] = 1; bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=d * (i / k - .5), plane_no=d)
	for v in bm.verts: q = V((v.co.x * (x1 - x0), v.co.y * (y1 - y0), v.co.z * (z1 - z0) + (shift * -abs(v.co.y) if v.co.z > .49 else 0))); v.co = (turn @ q if turn else q) + c
	return obj('box', bm)

# ---- walls: an arch swept into an outline, so the way through is part of the wall and not cut from it
def arch(t, grow=0.):
	"""Point on the doorway at angle t (0 = right foot, pi = left foot), a slightly pointed arch."""
	w, sp, top = ARCH['w'] + grow, ARCH['spring'], ARCH['top'] + grow; lo, hi = 0., 3.; c, s = math.cos(t), math.sin(t)
	for _ in range(40): r = (lo + hi) / 2; y, z = abs(r * c), r * s; inside = y < w and (z < sp or ((y / w) ** 1.75 + ((z - sp) / (top - sp)) ** 1.9) < 1); lo, hi = (r, hi) if inside else (lo, r)
	return V((0, lo * c, lo * s))
def ray(poly, t):
	d = V((math.cos(t), math.sin(t))); best = None
	for (ay, az), (by, bz) in zip(poly, poly[1:]):
		e = V((by - ay, bz - az)); den = d.x * e.y - d.y * e.x
		if abs(den) < 1e-9: continue
		r = (ay * e.y - az * e.x) / den; u = (ay * d.y - az * d.x) / den
		if r > 0 and -1e-6 <= u <= 1 + 1e-6: best = r if best is None else min(best, r)
	return V((0, d.x * best, d.y * best))
def hall(poly, x0, x1, nx, rings=3, steps=12, grow=0.):
	ts = sorted({round(math.pi * i / steps, 6) for i in range(steps + 1)} | {round(math.atan2(z, y), 6) for y, z in poly}); ts = [t for i, t in enumerate(ts) if i == 0 or t - ts[i - 1] > .035 or any(abs(t - math.atan2(z, y)) < 1e-4 for y, z in poly)]; sect = [[arch(t, grow).lerp(ray(poly, t), k / rings) for k in range(rings + 1)] for t in ts]
	def make(bm):
		q = lambda a, b, c, d: bm.faces.new([bm.verts.new(p) for p in (a, b, c, d)]); X = [mix(x0, x1, i / nx) for i in range(nx + 1)]; at = lambda x, p: V((x, p.y, p.z))
		for s0, s1 in zip(sect, sect[1:]):
			for k in range(rings): q(at(x0, s0[k]), at(x0, s0[k + 1]), at(x0, s1[k + 1]), at(x0, s1[k])); q(at(x1, s0[k]), at(x1, s1[k]), at(x1, s1[k + 1]), at(x1, s0[k + 1]))
			for a, b in zip(X, X[1:]):
				for k in (0, rings): q(at(a, s0[k]), at(b, s0[k]), at(b, s1[k]), at(a, s1[k]))
		for sc in (sect[0], sect[-1]):
			for a, b in zip(X, X[1:]):
				for k in range(rings): q(at(a, sc[k]), at(b, sc[k]), at(b, sc[k + 1]), at(a, sc[k + 1]))
	return solid(make)
tower_poly = lambda g=0.: [(TW + g, 0), (TW + g, TH), (-TW - g, TH), (-TW - g, 0)]; nave_poly = lambda g=0.: [(NW + g, 0), (NW + g, NH), (0, RH + g), (-NW - g, NH), (-NW - g, 0)]
grime = lambda p, n: CHALK.lerp(STONE, clamp(.2 + noise.noise(p * 4) * .9)).lerp(SHADOW, step(.35, .0, p.z + noise.noise(p * 5) * .12) * .7).lerp(INK, .55 * step(ARCH['w'] + .06, ARCH['w'] - .02, abs(p.y)) * step(.95, .85, p.z) * step(-.9, -.6, p.x))  # and dark down its throat
add(hall(tower_poly(), FX, MX, 4), grime); add(hall(nave_poly(), MX - .05, BX, 5, 2), grime)

# ---- the open belfry: four posts, a sill, arches, and the bell where everyone can see it
def belfry(to, g=0., soft=.012, posts=True):
	out = []
	for x0 in (TX - TW + .08, TX + TW - .18):
		for s in S: y0, y1 = sorted((s * (TW - .13 - g), s * (TW - .02 + g))); out.append(box(x0 - g, x0 + .10 + g, y0, y1, TH - .01, BH + .02))
	for s in S: y0, y1 = sorted((s * (TW - .14), s * (TW - .04 + g))); out.append(box(TX - TW + .08, TX + TW - .08, y0, y1, BH - .13, BH + .01, n=(3, 1, 1)))
	for x0 in (TX - TW + .08, TX + TW - .20): out.append(box(x0 - g, x0 + .10 + g, -TW + .06, TW - .06, BH - .13, BH + .01, n=(1, 3, 1)))
	return out
add(box(TX - TW - .05, TX + TW + .05, -TW - .05, TW + .05, TH - .06, TH + .05, n=(2, 2, 1)), STONE, bevel=.016)
for o in belfry(flesh): add(o, STONE.lerp(CHALK, .4), bevel=.012)
prof = [(.0, .02), (.08, .012), (.135, -.07), (.165, -.24), (.255, -.40), (.265, -.45), (.20, -.44), (.0, -.30)]
def bell(k=11):
	def make(bm):
		L = [[bm.verts.new((BELL.x + r * math.cos(math.tau * j / k), r * math.sin(math.tau * j / k), BELL.z + z)) for j in range(k)] for r, z in prof]
		for a, b in zip(L, L[1:]):
			for j in range(k): bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j]))
	return make
bm = bmesh.new(); bell()(bm); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges); add(obj('bell', bm), BRASS, 'bell', 'lamp', face, hard=False); add(ball(BELL + V((0, 0, -.47)), .06, seg=7, rings=5), IRON, 'bell', 'horn', face, hard=False); add(box(BELL.x - .03, BELL.x + .03, -TW + .1, TW - .1, BELL.z + .0, BELL.z + .07), WOOD, 'tower')

# ---- dressed stone: corners, a ring round the door, buttresses, a few blocks that have crept out of line
def stone(x0, x1, y0, y1, z0, z1, c=None, bevel=0., **k): j = random.uniform(-.25, .25); add(box(x0, x1, y0, y1, z0, z1, **k), c or STONE.lerp(CHALK if j > 0 else SHADOW, abs(j) * 2.2), bevel=bevel)
for s in S:
	z = .02
	for i in range(6):
		h = .235 + .03 * math.sin(i * 1.9); L, B = (.21, .12) if i % 2 else (.12, .21); y0, y1 = sorted((s * (TW - L), s * (TW + .035))); stone(FX - .035, FX + B, y0, y1, z, z + h - .02, bevel=.017); z += h
	for x in (.20, .64, 1.08): y0, y1 = sorted((s * (NW - .03), s * (NW + .15))); stone(x - .07, x + .07, y0, y1, 0, .40, STONE); y0, y1 = sorted((s * (NW - .03), s * (NW + .085))); stone(x - .058, x + .058, y0, y1, .385, .76, STONE)
	for x, z, w in ((-.62, .42, .17), (-.36, .62, .13), (-.70, 1.40, .14)): y0, y1 = sorted((s * (TW - .03), s * (TW + .016))); stone(x - w / 2, x + w / 2, y0, y1, z, z + .095)
def surround(x0, x1, g0, g1, n, bevel=0.):
	out = []
	for i in range(n):
		a, b = math.pi * i / n + .02, math.pi * (i + 1) / n - .02
		def make(bm):
			P = [arch(a, g0), arch(b, g0), arch(b, g1), arch(a, g1)]; F = [bm.verts.new((x0, p.y, p.z)) for p in P]; B = [bm.verts.new((x1, p.y, p.z)) for p in P]; bm.faces.new(F); bm.faces.new(B[::-1]); [bm.faces.new((F[j], B[j], B[(j + 1) % 4], F[(j + 1) % 4])) for j in range(4)]
		out.append(solid(make))
	return out
for i, o in enumerate(surround(FX - .06, FX + .04, .005, .12, 9)): add(o, STONE.lerp(CHALK, .6 * (i % 2)) if i != 4 else CHALK, bevel=.015)
for o in surround(BX - .04, BX + .04, .005, .10, 5): add(o, STONE)
def pane(cx, cy, w, h, z, s):
	def make(bm, grow, y0, y1): o = [(-w - grow, -grow), (-w - grow, h * .55), (0, h + grow), (w + grow, h * .55), (w + grow, -grow)]; F = [bm.verts.new((cx + x, y1, z + q)) for x, q in o]; B = [bm.verts.new((cx + x, y0, z + q)) for x, q in o]; bm.faces.new(F); bm.faces.new(B[::-1]); [bm.faces.new((F[i], B[i], B[(i + 1) % 5], F[(i + 1) % 5])) for i in range(5)]
	add(solid(lambda bm: make(bm, .034, cy - .02 * s, cy + .022 * s)), SHADOW); add(solid(lambda bm: make(bm, 0, cy, cy + .036 * s)), GLOW, None, 'lamp', face)
for s in S:
	for x in (.02, .42, .86): pane(x, s * NW, .072, .36, .44, s)
	pane(-.50, s * TW, .065, .30, .80, s)

# ---- roofs, slate by slate
def slate(bl, br, tr, tl, out, thick, colour, bone=None):
	"""One slate from its four corners (bottom left round to top left), lifted at its lower edge."""
	def make(bm): F = [bm.verts.new(p + out * h) for p, h in ((bl, thick * 1.5), (br, thick * 1.5), (tr, thick * .5), (tl, thick * .5))]; B = [bm.verts.new(p - out * .01) for p in (bl, br, tr, tl)]; bm.faces.new(F); [bm.faces.new((F[j], B[j], B[(j + 1) % 4], F[(j + 1) % 4])) for j in (0, 1, 3)]
	add(solid(make), colour, bone)
tone = lambda k: (ROOF.lerp(ROOF2, random.random()) if random.random() < .8 else ROOF3).lerp(INK, .12 * k)
for s in S:
	slope = math.atan2(RH - NH, NW); L = math.hypot(RH - NH, NW) + .16; d = V((0, -s * math.cos(slope), math.sin(slope))); u = V((0, s * math.sin(slope), math.cos(slope))); eave = V((0, s * NW, NH)) - d * .14
	for r in range(4):
		x = MX + .03 - (r % 2) * .10
		while x < BX + .06: w = random.uniform(.24, .34); w = w if BX + .10 - x - w > .09 else BX + .10 - x; j = random.uniform(-.018, .018); a = eave + d * (r / 4 * L + j) + u * .012; b = eave + d * ((r + 1.28) / 4 * L) + u * .012; q = [a + V((x + .007, 0, 0)), a + V((x + w - .007, 0, 0)), b + V((x + w - .007, 0, 0)), b + V((x + .007, 0, 0))]; slate(*q, u, .034, tone(0), 'nave'); x += w
add(box(MX - .02, BX + .09, -.055, .055, RH + .03, RH + .11, n=(4, 1, 1), shift=.05), ROOF2, 'nave')
CONE = [(BH - .02, .555, TX, 0), (BH + .20, .455, TX + .01, .0), (BH + .42, .36, TX + .05, .01), (BH + .62, .26, TX + .12, .03), (BH + .79, .175, TX + .21, .055), (BH + .90, .10, TX + .32, .08), (BH + .95, .05, TX + .42, .10)]  # half width at each course, bent the way the wind has always blown
def loop_at(i, a, k=1.):
	z, w, x, y = CONE[i]; c, q = math.cos(a), math.sin(a); sq = step(BH + .75, BH, z) * .92; f = 1 / max(abs(c), abs(q)) * sq + (1 - sq) * 1.06; return V((x + c * w * f * k, y + q * w * f * k, z))
def cone(k, grow=1.):
	def make(bm):
		L = [[bm.verts.new(loop_at(i, math.tau * (j + .5) / k, grow)) for j in range(k)] for i in range(len(CONE))]; bm.faces.new(L[0][::-1]); bm.faces.new(L[-1])
		for a, b in zip(L, L[1:]): [bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j])) for j in range(k)]
	return make
add(solid(cone(8, .97)), ROOF.lerp(INK, .5))
for i, k in enumerate((16, 16, 12, 8, 6, 5)):
	for j in range(k):
		a, b = math.tau * (j + .5 * (i % 2)) / k + math.pi / k, math.tau * (j + 1 + .5 * (i % 2)) / k + math.pi / k; g = .012 / max(.1, CONE[i][1]); P = [loop_at(i, a + g, 1.03), loop_at(i, b - g, 1.03), loop_at(i + 1, b - g, 1.0), loop_at(i + 1, a + g, 1.0)]; m = math.pi * 0 + (a + b) / 2; dz = random.uniform(-.018, .012); P[0].z += dz; P[1].z += dz + random.uniform(-.012, .012); up = V((math.cos(m), math.sin(m), .8)).normalized(); P[2] += (P[2] - P[1]) * .15; P[3] += (P[3] - P[0]) * .15; slate(*P, up, .036, tone(0))
tip = V((TX + .42, .10, BH + .94)); add(tube([(*tip, .03), (*(tip + V((.03, .01, .24))), .012)], seg=5, n=1, side=(1, 0, 0), tip=False), IRON, 'tip', 'horn', face, hard=False)
fish = tip + V((.03, .01, .27)); add(ball(fish, (.15, .026, .064), seg=9, rings=5), BRASS, 'vane', 'horn', face, hard=False)
for k in S: add(lock(fish + V((.11, 0, 0)), fish + V((.25, 0, .085 * k)), .04, .5, (0, 1, 0), 0, 4, 2), BRASS, 'vane', 'horn', face, hard=False)

# ---- a mouth: two plank doors, a row of iron teeth above, a worn carpet inside
for s, n in zip(S, 'RL'):
	for i in range(3):
		a, b = i * .099 + .004, (i + 1) * .099 - .004; top = lambda y: ARCH['spring'] + (ARCH['top'] - ARCH['spring']) * max(0, 1 - (y / ARCH['w']) ** 1.75) ** (1 / 1.9) - .015; lo = .02 + .012 * (i % 2)
		def make(bm): P = [(a, lo), (b, lo), (b, top(b)), ((a + b) / 2, top((a + b) / 2)), (a, top(a))]; F = [bm.verts.new((FX - .055, s * y, z)) for y, z in P]; B = [bm.verts.new((FX - .01, s * y, z)) for y, z in P]; bm.faces.new(F); bm.faces.new(B[::-1]); [bm.faces.new((F[j], B[j], B[(j + 1) % 5], F[(j + 1) % 5])) for j in range(5)]
		add(solid(make), WOOD.lerp(INK, .14 * (i % 2) + .05), f'door{n}', 'cloth', face)
	for z in (.17, .47): y0, y1 = sorted((s * .03, s * .285)); add(box(FX - .072, FX - .05, y0, y1, z, z + .046), IRON, f'door{n}', 'horn', face)
	add(ball((FX - .082, s * .055, .33), (.022, .032, .032), seg=7, rings=5), BRASS, f'door{n}', 'horn', face, hard=False)
for i in range(6): y = -.225 + i * .09; add(lock((FX + .06, y, .97), (FX + .06, y, .97 - .16), .042, .9, (1, 0, 0), 0, 5, 2), EYEW, 'teeth', 'horn', face, hard=False)
add(box(FX - .02, MX + .1, -.17, .17, .006, .034, n=(3, 1, 1)), RUG, 'rug', 'mouth', face)
for s in S: y0, y1 = sorted((s * .125, s * .145)); add(box(FX - .021, MX + .05, y0, y1, .03, .037, n=(3, 1, 1)), GLOW, 'rug', 'cloth', face)

# ---- the same eyes as every other thing in the world, in place of a rose window
for s in S:
	for i in range(8):
		a0, a1 = math.tau * (i + .5) / 8 + .03, math.tau * (i + 1.5) / 8 - .03
		def make(bm): P = [(r * math.cos(a), r * math.sin(a)) for r, a in ((.152, a0), (.152, a1), (.232, a1), (.232, a0))]; F = [bm.verts.new((FX - .05, E.at[s].y + y, E.at[s].z + z)) for y, z in P]; B = [bm.verts.new((FX + .03, E.at[s].y + y, E.at[s].z + z)) for y, z in P]; bm.faces.new(F); bm.faces.new(B[::-1]); [bm.faces.new((F[j], B[j], B[(j + 1) % 4], F[(j + 1) % 4])) for j in range(4)]
		add(solid(make), STONE.lerp(CHALK, .7 * (i % 2)))
def lean(objs):
	for o in objs:
		for v in o.data.vertices: v.co = warp(v.co)
lean([*flesh, *face]); E.build(rig, warp); face += E.parts                  # eyes move with the wall but stay round, or the lids would not fit
cap = nightcap(warp(V((-.36, .06, BH + .74))), .20, (0, 8, 0), (1.5, -.7, -.1)); ties = bow(warp(V((FX - .11, 0, 1.01))), .34)
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
soft = [*E.parts, *cap, *ties]; doors = [o for o in face if o.vertex_groups[0].name[:4] == 'door' or o.vertex_groups[0].name == 'teeth']
shade([o for o in [*flesh, *face] if o not in soft and o not in doors], hide=[*doors, *cap, *ties, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))], distance=.7); shade([*soft, *doors], strength=.35, ground=False)

# ---- paper: cut and folded from card, with tabs
CARD = lin(0xf2ead8); PINK = lin(0xb98a92)
def card(o, c, bone=None): return add(o, c, bone, to=paper)
paper = []; card(hall(tower_poly(), FX, MX, 1, 1, 6), CARD); card(hall(nave_poly(), MX - .05, BX, 1, 1, 6), CARD)
for s in S: a = V((0, s * (NW + .11), NH - .115)); b = V((0, 0, RH + .06)); u = V((0, s * .68, .73)); slate(a + V((MX - .02, 0, 0)), a + V((BX + .10, 0, 0)), b + V((BX + .10, 0, 0)), b + V((MX - .02, 0, 0)), u, .02, PINK, 'nave'); paper.append(flesh.pop())
for o in belfry(paper): card(o, CARD)
card(solid(cone(8, 1.06)), PINK)
for i, o in enumerate(surround(FX - .05, FX + .02, .0, .12, 5)): card(o, CARD.lerp(STONE, .3))
card(box(TX - TW - .04, TX + TW + .04, -TW - .04, TW + .04, TH - .05, TH + .04), CARD)
lean(paper); shade(paper, hide=[*flesh, *face], strength=.9, distance=.7)

# ---- iron: a stove, or a safe, in the shape of a church
seams = lambda xs, zs, ys=(): [*((V((x, 0, 0)), V((1, 0, 0)), lambda c: True) for x in xs), *((V((0, 0, z)), V((0, 0, 1)), lambda c: True) for z in zs), *((V((0, y, 0)), V((0, 1, 0)), lambda c: True) for y in ys)]
def forged(o, cuts, colour, bone=None, **k): bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); r = plate(o, cuts, **k); paint(r, colour); rig.weigh(r, sway) if bone is None else rig.pin(r, bone); iron.append(r)
iron = []; forged(hall(tower_poly(.0), FX - .02, MX, 1, 1, 6), seams((-.52,), (.52, 1.02)), STONE, gap=.21, stud=.036, thick=.009); forged(hall(nave_poly(.0), MX - .05, BX, 1, 1, 6), seams((.34, .78), (.45,)), STONE, gap=.24, stud=.036, thick=.009)
for s in S: a = V((0, s * (NW + .13), NH - .13)); b = V((0, 0, RH + .07)); u = V((0, s * .68, .73)); slate(a + V((MX - .02, 0, 0)), a + V((BX + .10, 0, 0)), b + V((BX + .10, 0, 0)), b + V((MX - .02, 0, 0)), u, .03, ROOF, 'nave'); o = flesh.pop(); o.vertex_groups.clear(); forged(o, seams((.34, .78), (1.26,)), ROOF, 'nave', gap=.20, stud=.034)
for o in belfry(iron, .01): add(o, STONE, to=iron)
forged(solid(cone(8, 1.07)), seams((), (BH + .20, BH + .42, BH + .62)), ROOF, gap=.18, stud=.036, low=BH + .02); forged(box(TX - TW - .05, TX + TW + .05, -TW - .05, TW + .05, TH - .06, TH + .05), [], STONE, low=9)
for i, o in enumerate(surround(FX - .07, FX + .02, .0, .12, 7)): add(o, STONE, to=iron, bevel=.014)
for s in S: forged(ball(E.at[s] + V((.03, 0, 0)), (.10, .215, .215), seg=10, rings=5), [], ROOF, low=9)
lean(iron); shade(iron, hide=[*flesh, *face, *paper], distance=.7)

lump = freeze('ice', flesh, tris=250, pad=.10, close=.12, voxel=.065, icicles=((-1.10, -.36, .26), (-1.12, .30, .22), (-.75, -.62, .34), (-.45, -.64, .42), (-.18, -.62, .3), (.05, -.60, .30), (.32, -.60, .36), (.62, -.61, .28), (.95, -.60, .40), (1.20, -.50, .3)))
paint(lump, lin(0x9fd4e6)); rig.weigh(lump, sway)
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'church_acts.py')).read())
export('church')
