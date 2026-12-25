"""The whale: has lain here so long that it has been taken for a hill, and does not mind.
Rebuild: scripts/game/models/build.sh whale"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils.bvhtree import BVHTree
fresh(); random.seed(3)
SEA, DEEP, BELLY, MOSS, LEAF, GUM, INK, SHELL, SPRAY = lin(0x587c8b), lin(0x2b4653), lin(0xefe2c8), lin(0x7d8a3e), lin(0x8fa03c), lin(0x9a4a48), lin(0x1d1714), lin(0xdccbab), lin(0xd3e6e6)
E = Eyes({s: V((-1.02, .795 * s, .985)) for s in S}, {s: V((-.60, .80 * s, .04)).normalized() for s in S}, .155, white=0xf5ecd4, iris=0x7a5226, lid=SEA.lerp(DEEP, .35), under=SEA, upper=-22, lower=52, pupil=.44, slit=1.15, roll=-10)
# the tail goes away from the reader as it rises, so that the road can come down off the back without meeting it
SPINE = [V(p) for p in ((1.0, .04, .62), (1.46, .20, .50), (1.86, .50, .66), (2.04, .76, 1.22))]; BLOW = V((-.62, -.10, 1.62)); TREE = V((-.16, .52, 0))
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.1, 0, .02), None), chest=('body', (.35, 0, .72), (-.35, 0, .78)), head=('chest', (-.35, 0, .78), (-1.55, 0, .80)), belly=('body', (.35, 0, .72), (1.0, .04, .62)), jaw=('head', (-.10, 0, .52), (-1.5, 0, .40)), spout=('head', BLOW, None), drops=('head', BLOW, None), cap=('head', (-1.22, -.26, 1.50), None), bow=('head', (-1.0, -.60, 1.36), None))
for i in range(3): bones[f'tail{i}'] = (f'tail{i - 1}' if i else 'belly', SPINE[i], SPINE[i + 1])
FL = {-1: V((-.74, -.10, .26)), 1: V((.74, .16, .26))}  # which way each fluke points from the end of the tail
for s, n in zip(S, 'RL'): bones |= {f'fin{n}': ('chest', (-.30, .70 * s, .42), (-.30, 1.26 * s, .12)), f'fluke{n}': ('tail2', SPINE[3], SPINE[3] + FL[s])}
rig = Rig(bones | E.bones('head'))

# ---- a loaf with a brow: high square forehead, long back like a hill road
def hull(f=0.): return [tube([(-1.66, 0, 1.04, .46 + f, .36 + f), (-1.38, 0, .99, .74 + f, .60 + f), (-.8, 0, .93, .86 + f, .71 + f), (-.1, 0, .86, .87 + f, .73 + f), (.55, 0, .74, .69 + f, .62 + f), (1.05, .05, .60, .42 + f, .43 + f), (1.46, .20, .50, .245 + f, .27 + f), (1.86, .50, .66, .175 + f, .19 + f), (2.04, .74, 1.10, .15 + f, .13 + f)], seg=28, n=6, power=.82), ball((-1.25, 0, 1.40), (.45, .52, .2))]
def flukes(f=0.):
	"""Spread flat to the reader, like a hand held up: that is the shape everyone knows."""
	c = SPINE[3]; out = []
	for s in S: d = FL[s]; out.append(tube([(*(c - d * .10 - V((0, 0, .02))), .17, .10 + f), (*(c + d * .42 + V((0, 0, .02))), .27, .08 + f), (*(c + d * .95 + V((0, 0, .02))), .20, .06 + f), (*(c + d * 1.45 + V((0, 0, -.14))), .05, .03 + f)], side=(-.1 * s, .35, 1), seg=14))
	return out
def flipper(s, f=0., seg=16, n=5): return tube([(-.26, .62 * s, .46, .20, .11 + f), (-.30, .96 * s, .28, .235, .09 + f), (-.42, 1.32 * s, .10 + f, .235, .07 + f), (-.66, 1.62 * s, .06 + f, .10, .045 + f)], side=(1, 0, 0), seg=seg, n=n)
LIPS = [(-1.74, .66), (-1.40, .64), (-1.05, .69), (-.72, .83), (-.45, .70), (-.05, .42), (.35, .22)]  # the mouth is a long sad smile
mouth = tube([(x, 0, z - .60, 1.5, .60) for x, z in [(-2.4, .66), *LIPS]], power=.35, tip=False, seg=20)
sockets = [ball(E.at[s] + V((.05, -.09 * s, .02)), (.26, .19, .22)) for s in S]
skin = clay('skin', [*hull(), *flukes(), *sockets, ball(BLOW + V((0, 0, -.05)), (.26, .22, .11))], voxel=.034, fillet=10, tris=2900, soft=3, carve=[mouth, ball(BLOW + V((0, 0, .06)), (.085, .06, .10))], keep=lambda p: step(-.4, -.9, p.x) * .5 + step(1.7, 2.0, p.x) * .35)
def hide(p, n):
	w = noise.noise(p * 3.2) * .10; c = SEA.lerp(DEEP, step(.2, 1.0, n.z) * .30 + step(1.1, 2.0, p.x) * .45)
	c = c.lerp(BELLY, step(.40, .30, p.z + w * .5 + step(.2, 1.4, p.x) * .10) * step(1.7, 1.3, p.x) * step(.25, -.05, n.z))
	if n.z < -.55 and p.x < -.45 and abs(p.y) < .70 and p.z < .9: c = GUM
	return c.lerp(MOSS, step(.80, .88, n.z + w) * step(.9, 1.1, p.z) * step(-1.2, -.95, p.x + w * 2) * step(1.25, 1.0, p.x))
paint(skin, hide); rig.melt(skin, ['chest', 'head', 'belly', 'tail0', 'tail1', 'tail2', 'flukeR', 'flukeL']); flesh = [skin]; face = []
def add(o, colour, bone, kind='skin', to=flesh, loose=0.): paint(o, colour); mark(o, kind, loose); rig.pin(o, bone); to.append(o); return o

# ---- the throat: a pleated boat that carries the whole lower face
def pleated(folds=11, deep=.085, grow=0., rows_n=2):
	bm = bmesh.new(); m = folds * 2; loops = []; st = [(-1.80, .10, .10), (-1.77, .46, .36), (-1.52, .79, .52), (-1.10, .965, .62), (-.70, .975, .74), (-.40, .94, .64), (-.02, .82, .40), (.34, .58, .18)]; rows = spline(st, rows_n); at = lambda x: next((mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])) for a, b in zip(LIPS, LIPS[1:]) if a[0] <= x <= b[0]), LIPS[0][1] if x < LIPS[0][0] else LIPS[-1][1])
	for x, w, h in rows:
		lip = at(x); ring = []; w += grow
		for i in range(m + 1): a = math.pi * i / m; k = 1 - (deep * min(1, w / .5) / max(w, .1) if i % 2 else 0); ring.append(bm.verts.new((x, w * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)) * k, max(.012, lip - h * math.sin(a) ** .75 * k))))
		for y, z in ((-.90, .03), (-.45, -.03), (.45, -.03), (.90, .03)): ring.append(bm.verts.new((x, y * w, lip + z)))
		loops.append(ring)
	for a, b in zip(loops, loops[1:]):
		for i in range(len(a)): j = (i + 1) % len(a); bm.faces.new((a[i], a[j], b[j], b[i]))
	for e in (loops[0], loops[-1]): c = bm.verts.new(sum((v.co for v in e), V()) / len(e)); [bm.faces.new((e[i], e[(i + 1) % len(e)], c)) for i in range(len(e))]
	bmesh.ops.triangulate(bm, faces=bm.faces); return obj('jaw', bm)
creamy = lambda p, n: GUM if n.z > .7 and abs(p.y) < .80 and p.z > .5 else BELLY
jaw = add(pleated(), creamy, 'jaw'); ring_n = 2 * 11 + 1 + 4
for d, v in zip(jaw.data.color_attributes['Col'].data, jaw.data.vertices):  # ink in the pleats, so that they still show from far off
	i = v.index % ring_n
	if v.index < ring_n * 15 and i < 23 and i % 2: d.color = (*BELLY.lerp(lin(0x8d6a52), .8), 1)
for s, n in zip(S, 'RL'): add(clay(f'fin{n}', [flipper(s)], .03, 0, 240), lambda p, q: SEA.lerp(DEEP, step(.7, 1.4, abs(p.y))).lerp(BELLY, step(-.2, -.7, q.z)), f'fin{n}')
E.build(rig); face += E.parts

# ---- barnacles, freckles, and the hill that has grown on it. The middle of the back is kept clear for the road
tree = BVHTree.FromPolygons([v.co for v in skin.data.vertices], [p.vertices for p in skin.data.polygons]); kd = kdtree.KDTree(len(skin.data.vertices)); [kd.insert(v.co, v.index) for v in skin.data.vertices]; kd.balance(); body = dict(o=skin, kd=kd)
def sit(o, at, n): o.data.transform(M.Translation(at) @ n.to_track_quat('Z', 'X').to_matrix().to_4x4()); return o
def barnacle(p, r):
	at, n, *_ = tree.find_nearest(V(p)); o = sit(tube([(0, 0, -r * .5, r * 1.15), (0, 0, r * .4, r * .85), (0, 0, r * .95, r * .55)], seg=7, n=1, side=(1, 0, 0), tip=False), at, n); paint(o, lambda q, m: INK.lerp(SHELL, .3) if (q - at).dot(n) > r * .9 and m.dot(n) > .6 else SHELL); mark(o); rig.ride(o, body, at); flesh.append(o)
for s in S:
	for i in range(5): a = i * 2.4 + s; barnacle((-1.50 + math.cos(a) * .12 * math.sqrt(i), (.40 + math.sin(a) * .12 * math.sqrt(i)) * s, 1.12 + math.sin(a * 1.3) * .10 * math.sqrt(i)), .078 - i * .007)
def spot(p, r): at, n, *_ = tree.find_nearest(p); o = sit(ball((0, 0, 0), (r, r * .85, .016), seg=7, rings=3), at + n * .002, n); paint(o, BELLY.lerp(SEA, .15)); mark(o); rig.ride(o, body, at); flesh.append(o)
for j, (z, x0, x1, k) in enumerate(((1.18, -.72, 1.20, 7), (.90, -.44, 1.40, 6))):
	for i in range(k): t = i / (k - 1); spot(V((mix(x0, x1, t), -1.2, z - t * t * .42 + .035 * math.sin(i * 2.1))), (.046 + .034 * abs(math.sin(i * 1.7 + j))) * (1 - .35 * t))
green = []
def plant(o, colour, at, loose=0.): paint(o, colour); mark(o, 'cloth', loose); rig.ride(o, body, at); face.append(o); green.append(o)
def grass(x, y, h):
	at, n, *_ = tree.find_nearest(V((x, y, 2)))
	for k in (-1, 0, 1): plant(lock(at - V((0, 0, .02)), at + V((.07 + .03 * k, k * .09, h * (1 - .22 * abs(k)))), .055, .5, (0, 1, 0), .1 * k, 4, 2), lambda p, q: MOSS.lerp(LEAF, clamp((p.z - at.z) / h)), at)
for x, y, h in ((-.50, -.52, .30), (.18, -.50, .26), (-.62, .56, .24), (.62, -.40, .30), (.95, -.26, .20), (.55, .50, .26)): grass(x, y, h)
def grow(x, y, h, lean, r):
	at, n, *_ = tree.find_nearest(V((x, y, 2))); top = at + V((lean * .5, 0, h)); crown = clay('crown', [ball(top + V((lean * .5, 0, r * .55)), (r * .95, r * .85, r * .85)), ball(top + V((lean * .9 + r * .6, -.02, r * .1)), r * .66), ball(top + V((-r * .62, .02, r * .12)), r * .62), ball(top + V((0, -r * .5, 0)), r * .5)], .03, 3, 170)
	plant(tube([(*(at - V((0, 0, .06))), .062), (*(at + V((-.03, 0, h * .5))), .042), (*top, .036)], seg=6, n=1, side=(1, 0, 0)), INK.lerp(MOSS, .35), at); plant(crown, lambda p, q: MOSS.lerp(DEEP, .45).lerp(LEAF, step(-.2, .7, q.z)), at)
grow(TREE.x, TREE.y, .46, .12, .30); grow(.34, .50, .24, .06, .15)
bloom, n, *_ = tree.find_nearest(V((.40, -.52, 2)))
for k in range(5): a = math.tau * k / 5; plant(ball(bloom + V((.02 + math.cos(a) * .06, math.sin(a) * .06, .24)), (.042, .042, .022), seg=6, rings=4), lin(0xf2e3c0), bloom)
plant(ball(bloom + V((.02, 0, .255)), .03, seg=6, rings=4), lin(0xe39a35), bloom); plant(tube([(*bloom, .014), (*(bloom + V((.02, 0, .24))), .012)], seg=4, n=1, side=(1, 0, 0)), MOSS, bloom)

# ---- the spout: a palm tree of water that is not there until it blows
spray = []
for i in range(7):
	a = math.tau * i / 7 + .3; c, d = math.cos(a), math.sin(a); h = 1 + .12 * (-1) ** i
	spray.append(add(tube([(BLOW.x + c * .03, BLOW.y + d * .03, BLOW.z + .30, .04), (BLOW.x + c * .12, BLOW.y + d * .12, BLOW.z + .72 * h, .055), (BLOW.x + c * .32, BLOW.y + d * .32, BLOW.z + .92 * h, .062), (BLOW.x + c * .55, BLOW.y + d * .55, BLOW.z + .76 * h, .055), (BLOW.x + c * .66, BLOW.y + d * .66, BLOW.z + .50 * h, .02)], seg=5, n=2, tip=False, side=(-d, c, 0)), SPRAY, 'spout', 'water', face))
spray.append(add(tube([(BLOW.x, BLOW.y, BLOW.z - .05, .08), (BLOW.x, BLOW.y, BLOW.z + .6, .085), (BLOW.x, BLOW.y, BLOW.z + 1.02, .03)], seg=7, n=2, tip=False, side=(1, 0, 0)), SPRAY, 'spout', 'water', face))
for i in range(7): a = i * 2.4; spray.append(add(ball((BLOW.x + math.cos(a) * (.16 + .05 * i), BLOW.y + math.sin(a) * (.16 + .05 * i), BLOW.z + 1.02 + .12 * (i * 3 % 4)), .04 + .012 * (i % 3), seg=6, rings=4), SPRAY, 'drops', 'water', face))
c0, cn, *_ = tree.find_nearest(V((-1.16, -.22, 1.9))); b0, bn, *_ = tree.find_nearest(V((-1.12, -.62, 1.95))); cap = nightcap(c0 + cn * .03, .33, (12, -10, 0), (1.35, -.9, .35)); ties = bow(b0 + bn * .07, .50, bn, (0, 0, 1))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
soft = [*E.parts, *cap, *ties, *spray]
shade([*flesh, *(o for o in face if o not in soft and o not in green)], hide=[*spray, *cap, *ties, *green, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))]); shade(green, strength=.5, ground=False, hide=spray); shade(soft, strength=.35, ground=False)

# ---- paper: a whale folded from one sheet, its throat a fan
paper = [fold('fold', [*hull(), *flukes(.02)], 380, .04, 2, carve=[tube([(x, 0, z - .60, 1.5, .60) for x, z in [(-2.4, .66), *LIPS]], power=.35, tip=False, seg=20)], keep=lambda p: step(1.6, 2.0, p.x) * .5 + step(-.6, -1.0, p.x) * .15), pleated(6, .10, .0, 1)]
fins = [flipper(s, 0, 4, 1) for s in S]
for o in (*paper, *fins): borrow(o, skin); mark(o)
paint(paper[1], creamy); rig.follow(paper[0], skin, 1); rig.pin(paper[1], 'jaw'); [rig.pin(o, f'fin{n}') for o, n in zip(fins, 'RL')]; paper += fins; shade(paper, hide=[*flesh, *face], strength=.9)

# ---- iron: a submarine. Hoops round the hull, one long seam a side, and a keel
body_i = clay('iron', [*hull(.02), *flukes(.03), *(ball(E.at[s] + V((.05, -.09 * s, .02)), (.27, .19, .23)) for s in S), tube([(-.62, 0, 1.52, .16, .10), (-.62, 0, 1.70, .15, .09)], side=(0, 1, 0), tip=False)], voxel=.036, fillet=4, tris=580, relax=1, carve=[tube([(x, 0, z - .60, 1.5, .60) for x, z in [(-2.4, .66), *LIPS]], power=.35, tip=False, seg=20)])
all_ = lambda c: True; front = lambda c: c.x < 1.5
cuts = [(V((x, 0, 0)), V((1, 0, 0)), front) for x in (-1.28, -.62, -.02, .52, 1.02)] + [(V((1.55, .26, .5)), V((1, .7, .3)), lambda c: c.x > 1.1), (V((1.95, .66, .8)), V((.5, .7, .9)), lambda c: c.x > 1.3), (V((0, 0, 1.22)), V((.22, 0, 1)), lambda c: c.x < 1.25), (V((0, 0, .70)), V((.0, 0, 1)), lambda c: -.62 < c.x < 1.3)]
jaw_i = pleated(5, .0, .02, 1); fins_i = [clay(f'ifin{n}', [flipper(s, .015)], .03, 0, 110, relax=0) for s, n in zip(S, 'RL')]
iron = [plate(body_i, cuts, stud=.044, gap=.27, thick=.026), plate(jaw_i, [(V((x, 0, 0)), V((1, 0, 0)), all_) for x in (-1.30, -.72, -.15)], stud=.038, gap=.26, low=.12), *(plate(o, [(V((0, .98 * s, 0)), V((0, 1, 0)), all_)], stud=.034, gap=.15, low=.08) for o, s in zip(fins_i, S))]
for o in iron: borrow(o, skin)
paint(iron[1], creamy); rig.follow(iron[0], skin, 1); rig.pin(iron[1], 'jaw'); [rig.pin(o, f'fin{n}') for o, n in zip(iron[2:], 'RL')]; shade(iron, hide=[*flesh, *face, *paper])

lump = freeze('ice', flesh, tris=240, pad=.15, close=.24, voxel=.075, icicles=((-1.5, -.45, .30), (-.95, -.90, .26), (.3, -.60, .30), (.75, -.40, .34), (1.35, .0, .36), (1.62, .25, .44), (1.75, .1, .5), (2.1, .6, .4)))
paint(lump, lin(0x9fd4e6)); rig.follow(lump, skin, 2)
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'whale_acts.py')).read())
export('whale')
