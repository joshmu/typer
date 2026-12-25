"""The balloon: nearly all forehead, and pleased with everything. Tied down, because otherwise it goes.
Rebuild: scripts/game/models/build.sh balloon"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_c import *
fresh(); random.seed(17)
CREAM, ROSE, SAGE, MUSTARD, ROPE, WICKER, WOOD, SAND, INK, BRASS, GUM, FIRE = lin(0xeedfbd), lin(0xb86f62), lin(0x7f9478), lin(0xc9963f), lin(0xb79a6c), lin(0xa1713f), lin(0x6d4a30), lin(0xc4ab7c), lin(0x1d1714), lin(0xd29a42), lin(0x8a3f3c), lin(0xffb043)
E = Eyes({s: V((-.76, .285 * s, 1.60)) for s in S}, {s: V((-.93, .37 * s, -.02)).normalized() for s in S}, .195, white=0xf8f0d8, iris=0xb8752a, lid=ROSE, under=ROSE.lerp(CREAM, .3), upper=-24, lower=52, pupil=.43, slit=1.12, roll=-10)
NECK = V((0, 0, .98)); MOUTH = V((-.56, 0, 1.24)); PEG = V((.62, -.74, .0)); TIE = V((.17, -.17, .40)); TOPZ = 2.86
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .02), None), float=('body', (0, 0, .30), None), head=('float', NECK, None), crown=('head', (0, 0, 1.95), None), lip=('head', MOUTH, None), basket=('float', (0, 0, 1.02), None), glow=('basket', (0, 0, .86), None), band=('head', (0, 0, 2.02), None), cap=('crown', (-.02, -.10, TOPZ - .06), None), bow=('float', (-.24, -.12, .98), None))
for s, n in zip(S, 'RL'): bones[f'puff{n}'] = ('head', (-.50, .36 * s, 1.30), None)
rig = Rig(bones | E.bones('head'))
def dome(p): k = step(1.55, 2.45, p.z); return dict(head=1 - k, crown=k)
B = Bench(rig, dome); flesh, face, paper, iron = [], [], [], []

# ---- the bag: ten gores, each its own strip of cloth, blown out between the seams
PROFILE = [(.93, .235), (1.02, .30), (1.18, .47), (1.38, .69), (1.62, .89), (1.88, 1.02), (2.14, 1.055), (2.38, .985), (2.58, .82), (2.73, .59), (2.82, .33), (TOPZ, .10)]; GORES = 10
def radius(z): return next((mix(a[1], b[1], (z - a[0]) / (b[0] - a[0])) for a, b in zip(PROFILE, PROFILE[1:]) if a[0] <= z <= b[0]), PROFILE[0][1] if z < 1 else .05)
def surf(a, z, off=0.):
	"""A point on the bag. Lopsided, as if the wind had been at it for years."""
	u = (a / math.tau * GORES) % 1; r = radius(z) * (1 + .055 * math.sin(u * math.pi) - .02) + off; lean = .07 * math.sin((z - .9) * 1.1); return V((r * math.cos(a) + lean, r * math.sin(a) * 1.0 + .03 * math.sin(z * 2), z + .02 * math.sin(a * 2) * step(1.2, 2., z)))
def gore(i, cols=4, zs=None):
	zs = zs or [p[0] for p in PROFILE]; a0, a1 = math.tau * i / GORES, math.tau * (i + 1) / GORES
	def make(bm):
		L = [[bm.verts.new(surf(mix(a0, a1, j / cols), z, -.035 if j in (0, cols) else 0)) for j in range(cols + 1)] for z in zs]
		for a, b in zip(L, L[1:]): [bm.faces.new((a[j], a[j + 1], b[j + 1], b[j])) for j in range(cols)]
	return solid(make)
def outward(o):
	"""An open strip has no inside, so its faces must be told which way is out."""
	bm = bmesh.new(); bm.from_mesh(o.data)
	for f in bm.faces:
		c = f.calc_center_median()
		if f.normal.dot(V((c.x, c.y, c.z - 1.9))) < 0: f.normal_flip()
	bm.to_mesh(o.data); bm.free(); return o
for i in range(GORES):
	c = ROSE if i % 2 else CREAM; c = MUSTARD.lerp(CREAM, .15) if i == 8 else c
	B.add(outward(gore(i)), lambda p, n, c=c: c.lerp(INK, .10 + .16 * clamp(noise.noise(p * 2.4) + .3)).lerp(WOOD, .30 * step(1.5, .95, p.z)), None, flesh)
def patch(a, z, da, dz, colour, turn=.12):
	def make(bm):
		G_ = [[bm.verts.new(surf(a + (x + y * turn) * da, z + (y - x * turn) * dz, .016)) for x in (-1, -.33, .33, 1)] for y in (-1, 0, 1)]; R_ = [[bm.verts.new(surf(a + (x + y * turn) * da * 1.02, z + (y - x * turn) * dz * 1.02, -.03)) for x in (-1, -.33, .33, 1)] for y in (-1, 0, 1)]
		for r0, r1 in zip(G_, G_[1:]): [bm.faces.new((r0[j], r0[j + 1], r1[j + 1], r1[j])) for j in range(3)]
		rim = lambda G: [*G[0], G[1][3], *G[2][::-1], G[1][0]]; q, w = rim(G_), rim(R_); [bm.faces.new((q[j], w[j], w[(j + 1) % len(q)], q[(j + 1) % len(q)])) for j in range(len(q))]
	B.add(outward(solid(make)), colour, None, flesh)
	for k in range(4):
		for y, ax in ((-1, 0), (1, 0), (-1, 1), (1, 1)):
			if ax and k > 1: continue
			t = -.72 + k * .48 if not ax else -.4 + k * .8; f = (lambda e: surf(a + (t + y * e * turn) * da, z + (y * e - t * turn) * dz, .022)) if not ax else (lambda e: surf(a + (y * e + t * turn) * da, z + (t - y * e * turn) * dz, .022)); B.add(bar(f(.72), f(1.28), .010, None, 3, open_=True), INK.lerp(WOOD, .4), None, flesh)
patch(-1.18, 2.22, .165, .17, SAGE); patch(-1.95, 1.42, .16, .10, MUSTARD, -.2); patch(1.4, 2.0, .15, .16, SAGE)
B.add(turned([(-.05, .13), (.0, .16), (.05, .11), (.10, .05), (.15, .075), (.18, .02)], 9, surf(0, TOPZ) - V((.10, 0, .02)), (0, 0, 1)), WOOD, 'crown', flesh)
# a belt with pennants, a size too large
ring = lambda z, off, k=20: [(*surf(math.tau * j / k, z + .035 * math.sin(j * 1.9), off), .030) for j in range(k + 1)]
B.add(tube(ring(2.06, .035), seg=5, n=1, side=(0, 0, 1), tip=False), ROPE, 'band', flesh)
for i in range(14):
	a = math.tau * (i + .5) / 14; w = .15; z = 2.05; q = [surf(a - w, z, .045), surf(a + w, z, .045), surf(a, z - .24, .075)]; inn = [p - V((math.cos(a), math.sin(a), 0)) * .018 for p in q]
	def make(bm): F = [bm.verts.new(p) for p in q]; K = [bm.verts.new(p) for p in inn]; bm.faces.new(F); bm.faces.new(K[::-1]); [bm.faces.new((F[j], K[j], K[(j + 1) % 3], F[(j + 1) % 3])) for j in range(3)]
	B.add(solid(make), (MUSTARD, CREAM, SAGE)[i % 3], 'band', flesh, 'cloth', hard=True)

# ---- the face: small, low down, and most of it a mouth to blow with
for s, n in zip(S, 'RL'):
	B.add(ball((-.50, .375 * s, 1.315), (.24, .22, .20), seg=12, rings=8), lambda p, m: ROSE.lerp(CREAM, .25 + .3 * step(.2, .9, m.z)), f'puff{n}', flesh)
	e = E.look[s].to_track_quat('X', 'Z').to_matrix(); B.add(tube([(*(E.at[s] - E.look[s] * .035 + e @ V((0, math.cos(t) * .235, math.sin(t) * .235))), .040) for t in (math.tau * k / 14 for k in range(15))], seg=5, n=1, side=E.look[s], tip=False), CREAM.lerp(ROPE, .5), 'head', flesh)
SPOUT = [(-.10, .22), (.06, .175), (.22, .130), (.36, .120), (.45, .155), (.51, .225), (.545, .235), (.55, .205), (.50, .14), (.40, .095)]
def spout(k=16, prof=SPOUT, g=0.): o = turned([(p, r + g) for p, r in prof], k, MOUTH, (-1, 0, .10)); return o
B.add(spout(), lambda p, n: GUM.lerp(INK, .4) if (p - MOUTH).length > .40 and n.x > -.15 and V((0, p.y, p.z - MOUTH.z - .05)).dot(n) < 0 or (p.x < -.90 and math.hypot(p.y, p.z - 1.24 - .1 * (-.56 - p.x)) < .15) else ROSE.lerp(lin(0x9a4a44), step(-.85, -1.05, p.x) * .8).lerp(CREAM, .12), 'lip', flesh)

# ---- the basket, what hangs off it, and the small fire that keeps it all up
def crate(g=0.): return box(-.25 - g, .25 + g, -.25 - g, .25 + g, .30 - g, .62 + g, n=(1, 1, 3), top=(1.14, 1.14))
weave = crate(); B.add(weave, lambda p, n: WICKER.lerp(WOOD, .5 * ((round((p.z - .3) * 9.4)) % 2)), 'basket', flesh, bevel=.02)
for z, r in ((.40, .285), (.51, .30)):
	for s in S: B.add(box(-r, r, *sorted((s * r, s * (r - .03))), z - .022, z + .022), WICKER.lerp(CREAM, .25), 'basket', flesh); B.add(box(*sorted((s * r, s * (r - .03))), -r, r, z - .022, z + .022), WICKER.lerp(CREAM, .25), 'basket', flesh)
B.add(tube([(*p, .038) for p in ((-.30, -.30, .63), (.30, -.30, .63), (.30, .30, .63), (-.30, .30, .63), (-.30, -.30, .63))], seg=6, n=1, side=(0, 0, 1), tip=False), WOOD, 'basket', flesh)
for x in S:
	for y in S: B.add(bar((.27 * x, .27 * y, .63), (.17 * x, .17 * y, 1.02), .015, None, 4, open_=True), ROPE.lerp(WOOD, .4), 'basket', flesh)
for i, (x, y, h) in enumerate(((-.33, -.12, .40), (-.12, -.35, .34), (.35, .1, .37), (.02, .36, .36))): B.add(tube([(x, y, h + .14, .025), (x, y, h + .07, .065), (x, y, h - .02, .085), (x, y, h - .07, .055)], seg=7, n=1, side=(1, 0, 0)), SAND.lerp(WOOD, .25 * (i % 2)), 'basket', flesh); B.add(bar((x * .9, y * .9, .63), (x, y, h + .15), .012, None, 3, open_=True), ROPE, 'basket', flesh)
B.add(turned([(0, .09), (.10, .09), (.13, .05)], 8, (0, 0, .70), (0, 0, 1)), BRASS, 'basket', flesh); B.add(ball((0, 0, .91), (.055, .055, .11), seg=7, rings=5), FIRE, 'glow', face, 'lamp')
# ---- the rope, which has a hold of both ends
rope = [(*((PEG + V((0, 0, .17))).lerp(TIE, t) - V((0, 0, .07 * math.sin(t * math.pi)))), .018) for t in (0, .2, .4, .6, .8, 1)]
span = lambda p: (lambda k: dict(root=1 - k, basket=k))(clamp((V((p.x, p.y, 0)) - V((PEG.x, PEG.y, 0))).length / (V((TIE.x, TIE.y, 0)) - V((PEG.x, PEG.y, 0))).length)); B.add(tube(rope, seg=5, n=1, side=(0, 0, 1)), ROPE, span, face, 'cloth')
B.add(turned([(-.02, .05), (.16, .048), (.26, .06), (.28, .045)], 7, PEG, (.16, -.10, 1)), WOOD, 'root', face, 'horn'); B.add(tube([(*(PEG + V((.02 + math.cos(t) * .06, -.015 + math.sin(t) * .06, .155 + .012 * k))), .022) for k, t in enumerate(math.tau * j / 6 for j in range(8))], seg=4, n=1, side=(0, 0, 1), tip=False), ROPE, 'root', face, 'cloth')

cap = nightcap((.02, -.16, TOPZ - .09), .40, (10, 4, 0), (1.35, -.9, -.25)); ties = bow((-.27, -.17, .99), .42, (-.85, -.6, .1))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
E.build(rig); face += E.parts; soft = [*E.parts, *cap, *ties]
shade([o for o in [*flesh, *face] if o not in soft], hide=[*cap, *ties, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))], distance=.7); shade(soft, strength=.35, ground=False)

# ---- paper: a lantern
def lantern(k, zs, g=0., pinch=0.):
	def make(bm):
		L = [[bm.verts.new((math.cos(t) * (radius(z) + g - (pinch if i % 2 else 0)) + .07 * math.sin((z - .9) * 1.1), math.sin(t) * (radius(z) + g - (pinch if i % 2 else 0)), z)) for t in (math.tau * (j + .5) / k for j in range(k))] for i, z in enumerate(zs)]
		for a, b in zip(L, L[1:]): [bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j])) for j in range(k)]
		bm.faces.new(L[0][::-1]); bm.faces.new(L[-1])
	return solid(make)
skin = flesh[0]; CARD, TINT = lin(0xf2ead8), lin(0xb0a99a)
def card(o, c, bone): return B.add(o, c, bone, paper, hard=True)
card(lantern(9, [.93, 1.16, 1.40, 1.64, 1.90, 2.14, 2.38, 2.60, 2.84], .03, .07), CARD, None); card(spout(6, [(-.1, .24), (.36, .12), (.55, .26)]), TINT, 'lip'); card(crate(.02), TINT, 'basket')
for x in S:
	for y in S: card(bar((.27 * x, .27 * y, .60), (.17 * x, .17 * y, 1.02), .03, None, 3), CARD, 'basket')
for i in range(8): a = math.tau * (i + .5) / 8; q = [surf(a - .20, 2.08, .02), surf(a + .20, 2.08, .02), surf(a, 1.80, .09)]; card(solid(lambda bm: (bm.faces.new([bm.verts.new(p) for p in q]), bm.faces.new([bm.verts.new(p - V((math.cos(a), math.sin(a), 0)) * .02) for p in q][::-1]))), TINT, 'band')
shade(paper, hide=[*flesh, *face], strength=.9, distance=.7)

# ---- iron: a diving bell, or a mine. It does not float
merid = [(V((0, 0, 0)), V((math.sin(a), math.cos(a), 0)), ANY) for a in (.35, .35 + math.pi / 3, .35 + math.pi * 2 / 3)]
B.plated(lantern(14, [.93, 1.10, 1.38, 1.64, 1.90, 2.14, 2.38, 2.60, 2.76, 2.86], .02), [*seams(zs=(1.40, 2.10, 2.64)), *merid], ROSE.lerp(CREAM, .4), None, iron, gap=.24, stud=.046, thick=.026)
for s, n in zip(S, 'RL'): B.plated(turned([(-.10, .28), (.02, .27), (.05, .22)], 12, E.at[s], E.look[s]), [], CREAM, 'head', iron, low=9); B.add(ball((-.50, .375 * s, 1.315), (.24, .22, .20), seg=8, rings=6), ROSE, f'puff{n}', iron)
B.plated(spout(9, [(-.1, .25), (.30, .15), (.42, .17), (.55, .27), (.58, .25), (.50, .13)]), seams(xs=(-.88,)), ROSE, 'lip', iron, gap=.12, stud=.030)
B.plated(crate(.03), seams(xs=(0,), zs=(.46,)), WOOD, 'basket', iron, gap=.15, stud=.034, low=.2)
for x in S:
	for y in S: B.add(bar((.27 * x, .27 * y, .60), (.17 * x, .17 * y, 1.02), .035, None, 5), WOOD, 'basket', iron)
for i in range(7): a = math.tau * (i + .5) / 7; d = V((math.cos(a), math.sin(a), .25)).normalized(); p = surf(a, 2.24, -.02); B.add(turned([(0, .10), (.05, .10), (.07, .055), (.17, .05), (.19, .03)], 6, p, d), CREAM, None, iron)
shade(iron, hide=[*flesh, *face, *paper], distance=.7)
globe = lantern(12, [.93, 1.4, 1.9, 2.4, 2.84]); tubby = box(-.32, .32, -.32, .32, .28, .66); lump = freeze('ice', [globe, tubby, *[o for o in flesh if max(o.dimensions) > .3 and o.vertex_groups[0].name[:3] in ('puf', 'lip', 'hea')]], tris=230, pad=.085, close=.06, voxel=.06, icicles=((-.95, 0, .5), (-.60, -.30, .3), (-.1, -.62, .5), (.3, -.60, .42), (.62, -.2, .5), (.1, .6, .4), (-.22, -.22, .26), (.24, -.24, .24), (.7, .35, .4), (-.3, -.5, .35)))
for o in (globe, tubby): bpy.data.objects.remove(o)
paint(lump, lin(0x9fd4e6)); rig.weigh(lump, lambda p: dict(basket=1.) if p.z < .84 else dict(lip=1.) if p.x < -.78 and p.z < 1.44 else dome(p))
count(flesh=flesh, face=face, paper=paper, iron=iron, eyes=E.parts, worn=[*cap, *ties])
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'balloon_acts.py')).read())
export('balloon')
