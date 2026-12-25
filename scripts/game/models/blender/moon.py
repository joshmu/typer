"""The moon: come down to see what the noise was. Vain about its profile.
Rebuild: scripts/game/models/build.sh moon"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_c import *
fresh(); random.seed(21)
PALE, GREY, SHADE, FROST, GUM, INK, BRASS, TIN, CREAM, RED, ICE = lin(0xe6dcc0), lin(0xa9a598), lin(0x7d7a7c), lin(0xf2f5f2), lin(0x8a4a48), lin(0x1d1714), lin(0xd29a42), lin(0x8d9698), lin(0xf3ecdc), lin(0xb0563c), lin(0xb9d8e0)
C = V((-.12, 0, 1.36)); R = .94                                             # it is bent round this point, and rolls about it
def arc(deg, r=R, y=0.): a = math.radians(deg); return C + V((math.cos(a) * r, y, math.sin(a) * r))
E = Eyes({s: V((.06, .285 * s, 1.70)) for s in S}, {s: V((-.88, .46 * s, .02)).normalized() for s in S}, .185, white=0xf8f0d8, iris=0xb8862f, lid=PALE.lerp(GREY, .55), under=PALE.lerp(GREY, .4), upper=-20, lower=50, pupil=.42, slit=1.15, roll=-12)
HORN, CHIN = arc(100, R + .02), arc(-98, R + .02)
bones = dict(root=(None, (0, 0, 0), None), body=('root', C, None), head=('body', (.62, 0, 1.46), None), jaw=('body', (.52, 0, 1.12), None), horn=('head', HORN, None), chin=('jaw', CHIN, None), nose=('head', (.22, 0, 1.56), None), frost=('nose', (-.52, 0, 1.24), None), flag=('head', arc(48, R + .30), None), rocket=('body', arc(-6, R - .02, -.46), None), cap=('horn', arc(118, R + .02), None), bow=('horn', arc(94, R - .06, -.34), None))
LOW = V((0, 0, -.115))  # everything is drawn a little high, then set down
bones['drift'] = ('root', (.02, 0, .115), None); rig = Rig({k: (p, V(h) + (LOW if k != 'root' else V()), t) for k, (p, h, t) in (bones | E.bones('head')).items()})
def down(objs):
	for o in objs: o.data.transform(M.Translation(LOW))
def deg(p): return math.degrees(math.atan2(p.z - C.z, p.x - C.x))
def curl(p):
	"""In front of the hinge, everything above the mouth is head and everything below is jaw; behind it the two melt together along the curve."""
	a = deg(p); a = a if a > -170 else a + 360; back = step(.52, .78, p.x); h, j = mix(1. if p.z > 1.056 else 0., step(-2, 26, a), back), mix(0. if p.z > 1.056 else 1., step(-8, -30, a), back)
	t, c = step(74, 116, a), step(-72, -114, a); return dict(body=max(0, 1 - h - j), head=h * (1 - t), horn=h * t, jaw=j * (1 - c), chin=j * c)
B = Bench(rig, curl); flesh, face, paper, iron = [], [], [], []

ARC = [(148, 1.04, .035, .03), (134, 1.00, .13, .10), (112, .97, .25, .21), (82, .95, .37, .315), (48, .94, .46, .385), (15, .94, .50, .41), (-15, .94, .50, .41), (-48, .94, .46, .385), (-82, .95, .37, .315), (-112, .98, .25, .21), (-134, 1.02, .13, .10), (-149, 1.10, .035, .03)]  # angle, distance out, half its thickness to the reader, half its depth
def crescent(seg=20, n=4, g=0., power=.9, arc_=ARC): return tube([(*arc(a, r), w + g, h + g) for a, r, w, h in arc_], seg=seg, n=n, side=(0, 1, 0), power=power)
def profile(g=0.):
	"""Brow, cheeks, lips and a chin, on the inner side of the curve."""
	return [tube([(.30, .42, 1.78, .09 + g, .09 + g), (.06, .30, 1.935, .13 + g, .11 + g), (.02, 0, 1.92, .13 + g, .11 + g), (.06, -.30, 1.935, .13 + g, .11 + g), (.30, -.42, 1.78, .09 + g, .09 + g)], seg=10, n=3, side=(1, 0, 0)), *(ball(E.at[s] + V((.13, -.01 * s, 0)), (.24 + g, .24 + g, .25 + g)) for s in S), *(ball((.28, .30 * s, 1.36), (.24 + g, .22 + g, .20 + g)) for s in S),
		tube([(.30, .26, 1.14, .08 + g, .08 + g), (.12, .16, 1.13, .105 + g, .085 + g), (.07, 0, 1.15, .115 + g, .09 + g), (.12, -.16, 1.13, .105 + g, .085 + g), (.30, -.26, 1.14, .08 + g, .08 + g)], seg=10, n=2, side=(1, 0, 0)), tube([(.30, .26, .97, .08 + g, .08 + g), (.10, .17, .96, .125 + g, .095 + g), (.03, 0, .955, .14 + g, .105 + g), (.10, -.17, .96, .125 + g, .095 + g), (.30, -.26, .97, .08 + g, .08 + g)], seg=10, n=2, side=(1, 0, 0)), ball((.02, 0, .74), (.22 + g, .24 + g, .16 + g))]
def slot(t=.042): return tube([(-.30, 0, 1.055, .60, t), (.20, 0, 1.055, .50, t), (.52, 0, 1.06, .42, t * .8), (.66, 0, 1.06, .34, t * .5)], seg=16, n=2, tip=False, power=.5)
PITS = [(34, .98, .215, .17), (6, 1.10, .13, .11), (-36, .97, .25, .19), (-68, 1.0, .15, .12), (66, 1.02, .16, .11), (-94, .94, .11, .09), (92, .97, .12, .10), (-12, .88, .10, .1)]
def side_of(a, r, s, tree): h = tree.ray_cast(arc(a, r) + V((0, s * 2, 0)), V((0, -s, 0))); return h[0], h[1]
raw = crescent(); rt = treeof(raw); pits, rims = [], []
for i, (a, r, q, _) in enumerate(PITS):
	for s in S:
		p, n = side_of(a + (0 if s < 0 else 14), r, s, rt); pits.append(ball(p + n * q * .40, q * .92, seg=16, rings=10)); f = n.to_track_quat('Z', 'X').to_matrix(); rims.append(tube([(*(p + f @ V((math.cos(t) * q * .92, math.sin(t) * q * .92, .0))), .048) for t in (math.tau * k / 12 for k in range(13))], seg=6, n=1, side=n, tip=False))
def lunar(p, n):
	w = noise.noise(p * 2.2) * .6 + noise.noise(p * 6) * .25; c = PALE.lerp(GREY, clamp(.18 + w * 1.25)); a = deg(p); inside = (V((p.x, 0, p.z)) - C).length
	for (d, r, q, _) in PITS:
		for s in S:
			m = arc(d + (0 if s < 0 else 14), r); k = (V((p.x, 0, p.z)) - V((m.x, 0, m.z))).length
			if p.y * s > .04 and k < q * .85: c = c.lerp(SHADE, .8 * step(q * .95, q * .6, k))
	c = c.lerp(FROST, step(.35, .8, n.z + w * .3) * step(1.2, 1.9, p.z) * .95); c = c.lerp(SHADE, .35 * step(.5, .1, p.z))
	if .5 > p.x > -.12 and .92 < p.z < 1.19 and p.x < .3 and abs(p.y) < .30: c = c.lerp(lin(0xb98577), .8)
	if abs(p.z - 1.056) < .056 and p.x < .74 and (abs(n.z) > .3 or p.x > .35) and abs(p.y) < .52: c = GUM.lerp(INK, .35)
	return c
skin = B.add(clay('skin', [raw, *rims, *profile()], voxel=.030, fillet=6, tris=3300, soft=1, carve=[*pits, slot()], keep=lambda p: step(.75, .3, p.x) * step(.75, .9, p.z) * step(2.05, 1.9, p.z) * .55), lunar, None, flesh)
def beak(g=0.): return [tube([(.30, 0, 1.66, .12 + g, .11 + g), (.02, 0, 1.60, .14 + g, .14 + g), (-.28, 0, 1.50, .15 + g, .15 + g), (-.50, 0, 1.36, .15 + g, .14 + g), (-.56, 0, 1.25, .09 + g, .08 + g)], seg=14, n=3, side=(0, 1, 0)), *(ball((-.24, .12 * s, 1.37), (.13 + g, .085 + g, .08 + g)) for s in S)]
B.add(clay('nose', beak(), .026, 4, 420, soft=1), lambda p, n: PALE.lerp(GREY, clamp(.2 + noise.noise(p * 4))).lerp(lin(0xc08a80), .75 * step(-.25, -.52, p.x)).lerp(FROST, step(.6, .9, n.z) * .5), 'nose', flesh)
for i, (y, h) in enumerate(((-.17, .10), (-.05, .075), (.10, .11))): B.add(turned([(0, .052), (h, .040), (h + .012, .02)], 6, (.07 + abs(y) * .3, y, 1.0), (0, .06 * (-1) ** i, 1)), CREAM.lerp(BRASS, .12), 'jaw', face, 'horn', hard=True)
for i, (y, h) in enumerate(((-.10, .085), (.03, .06))): B.add(turned([(0, .05), (h, .036)], 6, (.10, y, 1.10), (0, 0, -1)), CREAM.lerp(BRASS, .12), 'head', face, 'horn', hard=True)
# ---- it is cold up there, and it has brought some with it
for i, (x, y, z, h, r) in enumerate(((-.54, .0, 1.20, .30, .045), (-.42, -.05, 1.25, .17, .034), (-.34, .10, 1.30, .14, .03))): B.add(turned([(0, r), (h * .4, r * .7), (h, .003)], 5, (x, y, z), (0, 0, -1)), ICE, 'frost', face, 'horn', hard=True)
# ---- visitors: a flag from some years ago, and a tin rocket that did not stop in time
f0 = arc(48, R + .34); B.add(bar(f0, f0 + V((.13, 0, .52)), .016, None, 5), TIN, 'flag', face, 'horn'); q0 = f0 + V((.13, 0, .52))
for i in range(4):
	wave = lambda k: .05 * math.sin(k * 1.6) * k / 4; a, b = i, i + 1; P = lambda k, z: q0 + V((.02 + .10 * k, wave(k), z - .015 * k))
	def make(bm): F = [bm.verts.new(P(k, z)) for k, z in ((a, -.02), (b, -.02), (b, -.27), (a, -.27))]; G_ = [bm.verts.new(v.co + V((0, .014, 0))) for v in F]; bm.faces.new(F); bm.faces.new(G_[::-1]); [bm.faces.new((F[j], G_[j], G_[(j + 1) % 4], F[(j + 1) % 4])) for j in range(4)]
	B.add(solid(make), CREAM if i % 2 else RED, 'flag', face, 'cloth')
r0, rn = (arc(-10, R + .10, -.40), V((.42, -.86, .30)).normalized())
B.add(turned([(-.12, .11), (.0, .13), (.18, .14), (.34, .115), (.40, .06)], 8, r0, rn), TIN, 'rocket', face, 'horn'); B.add(turned([(.09, .148), (.15, .148)], 8, r0, rn), RED, 'rocket', face, 'horn')
s_ = rn.cross(V((0, 0, 1))).normalized(); u_ = s_.cross(rn)
for k in range(3): a = math.tau * k / 3 + .5; d = s_ * math.cos(a) + u_ * math.sin(a); B.add(lock(r0 + rn * .22 + d * .09, r0 + rn * .50 + d * .29, .085, .25, d.cross(rn), 0, 4, 2), RED, 'rocket', face, 'horn')

B.add(clay('drift', [ball((.02, 0, .10), (.92, .70, .17), seg=20, rings=8), ball((.62, -.30, .10), (.46, .38, .20), seg=14, rings=6), ball((-.5, .22, .10), (.42, .36, .12), seg=14, rings=6), box(-1.4, 1.4, -1.2, 1.2, -.2, .117)][:3], .04, 4, 190), lambda p, n: FROST, 'drift', face, 'cloth')

cap = nightcap(arc(121, R + .01), .285, (0, -58, 0), (1.5, -.7, -.35)); ties = bow(arc(94, R - .06, -.36), .42, (-.45, -1, -.1))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
E.build(rig); face += E.parts; down([*flesh, *face]); drift = [o for o in face if o.vertex_groups[0].name == 'drift']; soft = [*E.parts, *cap, *ties, *drift]
shade([o for o in [*flesh, *face] if o not in soft], hide=[*drift, *cap, *ties, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))], distance=.7); shade(soft, strength=.35, ground=False)

# ---- paper: one long strip, creased down the middle and bent into a C
ends_ = [(148, 1.04, .03, .03), (112, .97, .27, .23), (74, .95, .42, .35), (36, .94, .52, .42), (0, .94, .54, .43), (-36, .94, .52, .42), (-74, .95, .42, .35), (-112, .98, .27, .23), (-149, 1.10, .03, .03)]
paper = [clay('fold', [crescent(6, 2, .0, 1., ends_), ball((.28, 0, 1.70), (.32, .46, .34), seg=8, rings=5), ball((.22, 0, .92), (.26, .34, .20), seg=8, rings=5), ball((.24, 0, 1.22), (.26, .34, .20), seg=8, rings=5)], .03, 0, 350, even=True, relax=0, carve=[slot(.042)]), turned([(0, .20), (.45, .19), (.92, .07)], 4, (.28, 0, 1.68), V((-.82, 0, -.40)))]
borrow(paper[0], skin); mark(paper[0]); rig.weigh(paper[0], curl); borrow(paper[1], skin); mark(paper[1]); rig.pin(paper[1], 'nose'); down(paper); shade(paper, hide=[*flesh, *face], strength=.9)

# ---- iron: a boiler hoop, or an anchor nobody finished
cuts = [(C, V((math.sin(a), 0, -math.cos(a))), (lambda a: lambda q: (V((q.x, 0, q.z)) - V((C.x, 0, C.z))).dot(V((math.cos(a), 0, math.sin(a)))) > 0)(a)) for a in (math.radians(d) for d in (104, 66, 32, 0, -34, -68, -104))]
body = clay('iron', [crescent(14, 2, .015), *profile(.015)], .028, 2, 700, relax=0, carve=[slot(.05)], keep=lambda p: step(.85, .7, p.x) * step(.90, .97, p.z) * step(1.24, 1.15, p.z) * .85)
B.plated(body, cuts, lunar, None, iron, gap=.20, stud=.040, thick=.024); B.plated(clay('inose', beak(.015), .03, 0, 150, relax=0), [(V((-.18, 0, 1.5)), V((1, 0, .4)), ANY)], lunar, 'nose', iron, gap=.13, stud=.03)
down(iron); shade(iron, hide=[*flesh, *face, *paper])
lump = freeze('ice', flesh, tris=280, pad=.10, close=.10, voxel=.06, icicles=((-.55, .0, .45), (-.35, -.1, .3), (-.80, .0, .4), (-.6, -.12, .5), (.75, -.35, .3), (.95, -.2, .4), (.05, -.2, .3), (.85, .3, .35)))
paint(lump, lin(0x9fd4e6)); down([]); rig.weigh(lump, lambda p: (lambda p: dict(nose=1.) if p.x < .12 and 1.12 < p.z < 1.72 and p.x > -.75 else curl(p))(p - LOW))
count(flesh=flesh, face=face, paper=paper, iron=iron, eyes=E.parts, worn=[*cap, *ties])
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'moon_acts.py')).read())
export('moon')
