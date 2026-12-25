"""The end: a full stop that has got up, and wants the rest of the sentence. All appetite and hands.
Rebuild: scripts/game/models/build.sh end"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_d import *
fresh(); random.seed(5)
INK, SHEEN, DUST, GUM, GUMD, TONGUE, BONE, BONED, NIB, NIBD, PAGE, RED = (lin(h) for h in (0x171a25, 0x59657f, 0x9a9ca4, 0xa23a44, 0x4a121c, 0xd0626a, 0xfbf0d4, 0xdcc79c, 0xd9ac4e, 0x8a6426, 0xf3e6c6, 0xb3202a))
C = V((0, 0, .98)); R0 = V((1.0, 1.03, .97)); HINGE = V((.42, 0, .84))
LIP = lambda y, x=0.: .70 + .17 * clamp(abs(y) / .8) ** 2 + .03 * math.sin(y * 5 + .6)  # it smiles, whatever it is thinking
E = Eyes({1: V((-.785, .345, 1.385)), -1: V((-.80, -.325, 1.36))}, {s: V((-.93, .30 * s, .10)).normalized() for s in S}, .235, white=0xf8ecca, iris=RED, lid=SHEEN.lerp(INK, .35), under=SHEEN.lerp(INK, .55), upper=-40, lower=44, pupil=.33, slit=1.15, roll=10)
ARM = {s: [V(p) for p in ((.14, .90 * s, 1.22), (-.02, 1.34 * s, 1.58), (-.36, 1.62 * s, 1.60), (-.92, 1.52 * s, 1.02), (-1.32, 1.14 * s, .25))] for s in S}
FING = [(-.27, -15), (.0, 0), (.27, 15)]  # across the palm, and how far each splays
def digit(s, i, w): y, a = FING[i]; W = w; L = (.38, .44, .38)[i]; d = V((-math.cos(math.radians(a)), math.sin(math.radians(a)) * 1, 0)); p = W + V((-.26, y * .92, -.02)); return p, p + d * L, p + d * (L * 1.78) + V((0, 0, -.10))
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .55), None), ball=('body', (0, 0, .06), None), belly=('ball', (.10, 0, .60), None), crown=('ball', HINGE, None), jaw=('ball', HINGE - V((0, 0, .06)), None), fangs=('crown', (-.66, 0, .86), None), lowfangs=('jaw', (-.60, 0, .64), None), tongue=('jaw', (-.05, 0, .52), None), tongue2=('tongue', (-.42, 0, .56), None), lick=('crown', (.06, 0, 1.90), None), lick2=('lick', (.12, .02, 2.16), None), cap=('crown', (.05, 0, 1.86), None), bow=('crown', (-.42, .42, 1.80), None))
for s, n in zip(S, 'RL'):
	a = ARM[s]; W = a[4]; bones |= {f'arm{n}': ('body', a[0], None), f'arn{n}': (f'arm{n}', a[1], None), f'fore{n}': (f'arn{n}', a[2], None), f'form{n}': (f'fore{n}', a[3], None), f'hand{n}': (f'form{n}', W, None), f'fing{n}': (f'hand{n}', W + V((-.28, 0, -.03)), None), f'tip{n}': (f'fing{n}', W + V((-.68, 0, -.05)), None), f'thumb{n}': (f'hand{n}', W + V((-.02, -.24 * s, -.06)), None)}
rig = Rig(bones | E.bones('crown'))

# ---- the shapes
def blob(f=0., seg=40): return [lathe([(0, .012), (.42 + f, .015), (.70 + f, .09), (.90 + f, .30), (.995 + f, .62), (1.02 + f, .95), (.985 + f, 1.27), (.87 + f, 1.55), (.66 + f, 1.77), (.36 + f, 1.905 + f), (0, 1.95 + f)], seg, warp=lambda v: v + v.normalized() * .02 * noise.noise(v * 1.6) + V((-.05 * step(.3, 1.2, v.z) * step(.2, -.6, v.x), 0, 0))), ball((-.44, 0, 1.40), (.50 + f, .74 + f, .40 + f))]
def mouth(gap=.030, wide=1.):
	"""The cut between the lips, right round to the corners, and the hole behind it."""
	def bend_(v): k = LIP(v.y); return V((v.x, v.y, k + v.z))
	cut = slab((0, 0, 0), (1, 1, 1), cuts=9); [setattr(v, 'co', bend_(V((-.68 + v.co.x * 1.30 * wide, v.co.y * 2.6, v.co.z * gap * 2)))) for v in cut.data.vertices]; return [cut, ball((-.30, 0, .84), (.60, .74, .36)), ball((-.04, 0, .72), (.46, .56, .36))]
def reach(s, f=0., seg=12, n=3): a = ARM[s]; return [tube([(*(a[0] + V((.10, -.16 * s, -.06))), .20 + f, .20 + f), (*a[0], .165 + f, .165 + f), (*a[1], .128 + f, .128 + f), (*a[2], .125 + f, .125 + f), (*a[3], .112 + f, .112 + f), (*a[4].lerp(a[3], .10), .128 + f, .128 + f)], seg=seg, n=n, side=(1, 0, 0))]
def palm(s, f=0.): W = ARM[s][4]; return [ball(W + V((-.10, 0, -.03)), (.30 + f, .36 + f, .155 + f)), ball(W + V((.02, 0, .03)), (.20 + f, .24 + f, .16 + f)), ball(W + V((-.02, -.27 * s, -.07)), (.19 + f, .15 + f, .12 + f))]
def finger(s, i, f=0., seg=9, n=3): a, b, c = digit(s, i, ARM[s][4]); return tube([(*a.lerp(b, -.2), .108 + f, .10 + f), (*a.lerp(b, .55), .096 + f, .094 + f), (*b, .114 + f, .112 + f), (*b.lerp(c, .6), .100 + f, .092 + f), (*c, .092 + f, .074 + f)], seg=seg, n=n)
def thumb(s, f=0., seg=9, n=3): W = ARM[s][4]; return tube([(*(W + V((-.02, -.25 * s, -.06))), .10 + f, .10 + f), (*(W + V((-.20, -.42 * s, -.06))), .088 + f, .088 + f), (*(W + V((-.40, -.50 * s, -.12))), .088 + f, .070 + f)], seg=seg, n=n)
def lash(f=0., seg=8, n=3): return [tube([(.02, 0, 1.84, .16 + f, .16 + f), (.09, .01, 2.04, .085 + f, .085 + f), (.16, .03, 2.20, .055 + f, .055 + f), (.30, .05, 2.28, .038 + f, .038 + f), (.38, .05, 2.22, .02 + f, .02 + f)], seg=seg, n=n)]

# ---- how it moves: the top of the ball tips back from a hinge behind the ears it hasn't got
def maw(p):
	up = p.z > LIP(p.y); k = step(.42, -.02, p.x); low = step(.75, .25, p.z) * step(-.55, .10, p.x)
	if up: return {'crown': k * (1 - 0), 'ball': 1 - k}
	j = k * step(.0, .12, p.z); return {'jaw': j, 'belly': (1 - j) * low, 'ball': (1 - j) * (1 - low)}
def limb(s):
	n = 'R' if s > 0 else 'L'; J = ARM[s]; names = [f'arm{n}', f'arn{n}', f'fore{n}', f'form{n}', f'hand{n}']
	def f(p):
		best = min(range(4), key=lambda i: (p - J[i].lerp(J[i + 1], clamp((p - J[i]).dot(J[i + 1] - J[i]) / (J[i + 1] - J[i]).length_squared))).length); a, b = J[best], J[best + 1]; t = clamp((p - a).dot(b - a) / (b - a).length_squared); w = {}
		if t > .6: k = step(.6, 1.4, t); w = {names[best]: 1 - k, names[best + 1]: k}
		elif t < .4 and best: k = step(.4, -.4, t); w = {names[best]: 1 - k, names[best - 1]: k}
		else: w = {names[best]: 1}
		return w
	return f
def paw(s, i=None):
	"""Palm, then two joints in every finger."""
	n = 'R' if s > 0 else 'L'
	if i is None: return lambda p: {f'hand{n}': 1}
	a, b, c = digit(s, i, ARM[s][4]); d = (b - a).normalized()
	def f(p): t = (p - a).dot(d) / (b - a).length; k = step(-.10, .20, t); j = step(.85, 1.12, t); return {f'hand{n}': 1 - k, f'fing{n}': k * (1 - j), f'tip{n}': k * j}
	return f

def nib(c, d, k=1.):
	"""It writes with these. Or crosses out."""
	d = V(d); d.z = min(d.z, -.02); d.normalize(); return lock(c - d * .03 * k + V((0, 0, .035)), c + d * .27 * k + V((0, 0, -.045)), .105 * k, .36, (0, 0, 1), .10, 5, 3)
nibbed = lambda c: lambda p, n: NIB.lerp(NIBD, step(.012, .004, abs((p - c).y)) * .0 + step(.0, -.6, n.z) * .7).lerp(INK, step(.17, .24, (p - c).length) * .8)
flesh = []; face = []
def add(o, colour, how, kind='skin', to=flesh, loose=0.): paint(o, colour); mark(o, kind, loose); rig.weigh(o, how) if callable(how) else rig.pin(o, how); to.append(o); return o
def inside(p): q = V(((p.x + .24) / .72, p.y / .80, (p.z - .80) / .44)); return q.length < 1.02 and p.x > -.93
def ink(p, n):
	if inside(p) and ((p - C).x * n.x + p.y * n.y + (p.z - .8) * n.z) < 0: return GUM.lerp(GUMD, step(-.55, .10, p.x)).lerp(INK, step(.0, .35, p.x) * .8)
	w = noise.noise(p * 4); c = INK.lerp(SHEEN, step(.0, 1., n.z + w * .5) * .85 + .10 * w); return c.lerp(DUST, step(.34, .06, p.z + w * .12) * .55)  # and pale round the bottom, from being dragged over all those letters
add(clay('skin', blob(), .024, 0, 2150, 1, carve=mouth(), keep=lambda p: step(-.35, -.75, p.x) * step(.42, .20, abs(p.z - LIP(p.y))) * .8), ink, maw)
hide = lambda p, n: INK.lerp(SHEEN, step(-.1, .9, n.z) * .75 + .12 * noise.noise(p * 5))
for s, n in zip(S, 'RL'):
	add(clay('arm', reach(s), .022, 0, 330, 1), lambda p, q: hide(p, q).lerp(DUST, step(.46, .24, p.z) * .35), limb(s)); add(clay('palm', palm(s), .018, 10, 260, 1), lambda p, q: hide(p, q).lerp(DUST, step(.0, -.7, q.z) * .5 + .15), paw(s))
	for i in range(3): a, b, c = digit(s, i, ARM[s][4]); add(finger(s, i, seg=7, n=2), lambda p, q, b=b, c=c: hide(p, q).lerp(DUST, step(.16, .05, (p - b - V((0, 0, .07))).length) * .75 + step(.22, .02, (p - c).length) * .35), paw(s, i))
	add(thumb(s, seg=7, n=2), lambda p, q: hide(p, q).lerp(DUST, .2), f'thumb{n}')
	for i in range(3): a, b, c = digit(s, i, ARM[s][4]); add(nib(c, c - b), nibbed(c), f'tip{n}', 'horn', face)
	W = ARM[s][4] + V((-.40, -.50 * s, -.12)); add(nib(W, V((-.20, -.10 * s, -.05)), .85), nibbed(W), f'thumb{n}', 'horn', face)
add(clay('lick', lash(), .016, 0, 200), hide, lambda p: (lambda k, j: {'crown': 1 - k, 'lick': k * (1 - j), 'lick2': j})(step(1.86, 1.96, p.z), step(2.10, 2.24, p.z)))
# letters it has not finished with
def glyph(ch, size, thick, at, rot):
	c = bpy.data.curves.new('g', 'FONT'); c.body = ch; c.size = size; c.extrude = thick; c.resolution_u = 2; c.align_x = 'CENTER'; c.align_y = 'CENTER'; o = bpy.data.objects.new('g', c); bpy.context.collection.objects.link(o); o.matrix_world = M.LocRotScale(V(at), Euler([math.radians(a) for a in rot]), None); bpy.context.view_layer.update(); apply(o); o.data.transform(o.matrix_world); o.matrix_world = M(); bpy.ops.object.transform_apply; return o
STUCK = [('e', .50, (.52, .62, 1.56), (-38, 30, 190), 'ball'), ('v', .46, (.80, .56, 1.06), (-72, 20, 215), 'ball'), ('t', .44, (.26, -.80, 1.52), (50, 10, -10), 'ball')]
for ch, z, at, rot, bone in STUCK: add(glyph(ch, z, .035, at, rot), PAGE, bone, 'horn', face)

# ---- face
def put(o, colour, bone, kind='horn'): return add(o, colour, bone, kind, face)
rim = lambda a, r: V((-math.cos(a) * r * 1.0 - .02, math.sin(a) * r, 0))
random.seed(9)
for i in range(9):  # blunt ones it shows to everybody, one of them missing and one of them somebody's
	a = (i / 8 - .5) * 1.86 + .03; p = rim(a, .875); w = (.078, .070, .092, .088, .100, .082, .094, .072, .070)[i]; h = (.11, .13, .17, .20, .23, .10, .20, .15, .11)[i]
	if i == 5: continue
	o = slab((0, 0, 0), (.075, w * 2, h), (0, 0, 0), .022); o.data.transform(M.Translation(V((p.x, p.y, LIP(p.y) + .035 - h * .22))) @ Euler((math.radians(random.uniform(-7, 7)), 0, -a)).to_matrix().to_4x4()); put(o, BONE.lerp(BONED, random.random() * .7), 'crown')
for y, w, h, t in ((-.40, .075, .17, 5), (-.10, .10, .25, -4), (.13, .095, .21, 3), (.46, .07, .15, -6)): x = -1.02 * math.sqrt(1 - (y / 1.05) ** 2); o = slab((0, 0, 0), (.075, w * 2, h), (0, 0, 0), .024); o.data.transform(M.Translation(V((x + .015, y, LIP(y) + .06 - h * .5))) @ Euler((math.radians(t), math.radians(6), -math.asin(y / 1.02))).to_matrix().to_4x4()); put(o, BONE, 'crown')
for i in range(8): a = (i / 7 - .5) * 1.70 - .04; p = rim(a, .80); h = (.10, .12, .15, .11, .16, .13, .12, .09)[i]; o = slab((0, 0, 0), (.070, .14, h)); o.data.transform(M.Translation(V((p.x, p.y, LIP(p.y) - .045 + h * .12))) @ Euler((math.radians(random.uniform(-9, 9)), 0, -a)).to_matrix().to_4x4()); put(o, BONE.lerp(BONED, .2 + random.random() * .6), 'jaw')
for ring, (n, r, h, w) in enumerate(((11, .70, .30, .050), (9, .52, .25, .046), (6, .34, .20, .042))):  # and behind them, the ones it keeps for later
	for i in range(n): a = (i / (n - 1) - .5) * 2.0; p = rim(a, r); k = 1 + .25 * math.sin(i * 2.3 + ring); z = LIP(p.y) + .16 + .045 * ring; put(lock((p.x, p.y, z), (p.x + .07, p.y * .97, z - h * k), w, .9, (1, 0, 0), .10, 4, 2), BONE, 'fangs')
for ring, (n, r, h, w) in enumerate(((10, .66, .22, .044), (8, .50, .18, .040))):
	for i in range(n): a = (i / (n - 1) - .5) * 1.9; p = rim(a, r); k = 1 + .25 * math.sin(i * 1.9 + ring); z = LIP(p.y) - .17 - .05 * ring; put(lock((p.x, p.y, z), (p.x + .06, p.y * .97, z + h * k), w, .9, (1, 0, 0), .10, 4, 2), BONE.lerp(BONED, .3), 'lowfangs')
add(tube([(.16, 0, .50, .20, .09), (-.12, 0, .52, .25, .10), (-.38, 0, .56, .24, .085), (-.60, 0, .60, .19, .06)], seg=8, n=2), lambda p, n: TONGUE.lerp(GUM, step(.05, .0, abs(p.y)) * .6 + step(-.2, .2, p.x) * .5), lambda p: (lambda k: {'tongue': 1 - k, 'tongue2': k})(step(-.28, -.50, p.x)), 'mouth', face)
put(glyph('b', .26, .035, (-.30, .08, .67), (8, 10, 60)), PAGE, 'tongue')
E.build(rig); face += E.parts
for i, k in enumerate((1, -1)):  # a thin red ring round a great deal of nothing, laid on the ball so that its edge is clean
	c = E.at[k]; d = E.look[k]; w = lambda t: c + d * (t - c).dot(d) + ((t - c) - d * (t - c).dot(d)) * .80
	for v in E.parts[i * 6 + 1].data.vertices: q = w(v.co) - c; v.co = c + q.normalized() * (E.r * (1.04 if q.dot(d) > .69 * E.r else .9))
	for v in E.parts[i * 6 + 2].data.vertices: v.co = v.co + d * E.r * .040
cap = nightcap((.04, 0, 1.80), .46, (0, 6, 0), (1.35, .9, -.15)); ties = bow((-.46, .44, 1.80), .62, (-.7, .5, .55))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
name = lambda o: o.vertex_groups[0].name; free = [o for o in face if name(o).startswith(('lid', 'cheek', 'eye', 'pupil', 'cap', 'bow'))]; count(flesh, 'flesh'); count(face, 'face')
shade(flesh, .85, hide=face); shade([o for o in face if o not in free], .35, hide=free, ground=False); shade(free, strength=.25, ground=False)

# ---- paper: a paper lantern, pleated from pole to pole, with cut-out hands
WHITE = lin(0xf6f1e4); paper = []
def leaf(o, how, colour=WHITE, kind='skin'): paint(o, colour); mark(o, kind); rig.weigh(o, how) if callable(how) else rig.pin(o, how); paper.append(o); return o
leaf(clay('fold', blob(.0, 14), .03, 0, 330, 0, carve=mouth(.034), relax=0, even=True, keep=lambda p: step(-.5, -.8, p.x) * step(.4, .2, abs(p.z - LIP(p.y))) * .5), maw); borrowed = lambda p, n: lin(0xd99a90) if inside(p) else WHITE
paint_ = paper[0].data.color_attributes['Col'].data
for v in paper[0].data.vertices: paint_[v.index].color = (*(borrowed(v.co, v.normal)), 1)
for s, n in zip(S, 'RL'):
	leaf(tube([(*p, w, w) for p, w in zip(ARM[s], (.17, .13, .13, .12, .13))], seg=4, n=1, side=(1, 0, 0), tip=True), limb(s)); W = ARM[s][4]; leaf(fold('mitt', palm(s), 40, .03, 0, even=False), paw(s))
	for i in range(3): leaf(finger(s, i, .012, 4, 1), paw(s, i))
	leaf(thumb(s, .012, 4, 1), f'thumb{n}')
leaf(lash(.02, 4, 1)[0], lambda p: (lambda k, j: {'crown': 1 - k, 'lick': k * (1 - j), 'lick2': j})(step(1.86, 1.96, p.z), step(2.10, 2.24, p.z)))
shade(paper, hide=[*flesh, *face], strength=.9)

# ---- iron: a cannon ball with a seam round its middle, hoops, and arms made of pipe
iron = []; X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)); all_ = lambda c: True
def forge(o, cuts, how, stud=.04, gap=.24, low=.08, thick=.02, colour=lin(0x4c4f55)): r = plate(o, cuts, thick=thick, stud=stud, gap=gap, low=low); paint(r, (lambda p, n: lin(0x7a3a34) if inside(p) else colour)); rig.weigh(r, how) if callable(how) else rig.pin(r, how); iron.append(r)
forge(clay('hull', blob(.02), .034, 0, 600, 0, carve=mouth(.034), relax=1, keep=lambda p: step(-.4, -.8, p.x) * step(.4, .2, abs(p.z - LIP(p.y))) * .6), [(V((.38, 0, 0)), X, all_), (V((0, 0, 1.52)), Z, all_), (V((0, 0, .36)), Z, all_), (V((0, 0, 0)), Y, lambda c: c.z > 1.52 or c.x > .38)], maw, .045, .28)
for s, n in zip(S, 'RL'):
	J = ARM[s]; forge(clay('pipe', reach(s, .015, 10, 2), .03, 0, 190), [(J[i], (J[i + 1] - J[i - 1]).normalized(), all_) for i in (1, 2, 3)], limb(s), .026, .15); forge(clay('gaunt', palm(s, .01), .024, 4, 130), [], paw(s), .03, .16)
	for i in range(3): o = finger(s, i, .012, 6, 1); a, b, c = digit(s, i, J[4]); forge(o, [(a.lerp(b, .92), (b - a).normalized(), all_)], paw(s, i), .02, .3)
	forge(thumb(s, .012, 6, 1), [], f'thumb{n}', .02, .3)
forge(lash(.012, 6, 2)[0], [(V((0, 0, 2.02)), Z, all_)], lambda p: (lambda k, j: {'crown': 1 - k, 'lick': k * (1 - j), 'lick2': j})(step(1.86, 1.96, p.z), step(2.10, 2.24, p.z)), .02, .2)
count(iron, 'iron'); shade(iron, hide=[*flesh, *face, *paper])

# ---- ice: the ball in one block, and each arm in its own
lump = freeze('ice', blob(.0, 24), tris=150, pad=.11, close=.1, voxel=.07, icicles=((-.98, .1, .34), (-.86, -.42, .28), (-.8, .5, .3), (.2, 1.0, .4), (.1, -1.0, .36), (.9, .2, .34), (.7, -.6, .3))); ices = [lump]; rig.weigh(lump, maw)
for s in S: o = freeze('icearm', [*reach(s, .0, 8, 2), *palm(s), *(finger(s, i, .0, 6, 1) for i in range(3))], tris=130, pad=.075, close=.05, voxel=.055, icicles=((-.60, 1.60 * s, .42), (-.30, 1.56 * s, .34), (-.95, 1.48 * s, .26))); rig.weigh(o, limb(s)); ices.append(o)
for o in ices: paint(o, lin(0x9fd4e6))
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', ices)): join(n, o, rig)
exec(open(os.path.join(HERE, 'end_acts.py')).read())
export('end')
