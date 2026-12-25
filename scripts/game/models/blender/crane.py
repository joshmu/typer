"""The crane: harbour machinery, asleep on its feet with its nose on the quay. The gull is not part of the machine.
Rebuild: scripts/game/models/build.sh crane"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_c import *
fresh(); random.seed(12)
PAINT, DEEP, SOOT, CREAM, RUST, BRASS, GUM, INK, WHITE, GREY, WOOD, ROPE = lin(0xc18a3c), lin(0x7a4a2a), lin(0x625a5e), lin(0xeadcba), lin(0x8f5a3a), lin(0xd29a42), lin(0x7c3330), lin(0x1d1714), lin(0xf3ecdc), lin(0x9aa0a0), lin(0x84603f), lin(0x3a3231)
DECK = 1.18; E = Eyes({s: V((-.60, .30 * s, 1.80)) for s in S}, {s: V((-.92, .38 * s, .0)).normalized() for s in S}, .185, white=0xf7e8bc, iris=0xb8752a, lid=PAINT, under=PAINT.lerp(DEEP, .4), upper=-28, lower=50, pupil=.42, slit=1.1, roll=-10)
J = [V((-.50, 0, 1.70)), V((-1.14, 0, 2.01)), V((-1.78, 0, 2.33)), V((-2.42, 0, 2.65))]; TIP = J[3] + V((-.02, 0, -.06)); HOOK = TIP + V((0, 0, -.62))
FEET = {'A': (-1, -1), 'B': (-1, 1), 'C': (1, -1), 'D': (1, 1)}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .02), None), mast=('body', (0, 0, DECK), None), head=('mast', (.05, 0, DECK + .16), None), jaw=('head', (-.30, 0, 1.46), None), jib0=('head', J[0], None), jib1=('jib0', J[1], None), jib2=('jib1', J[2], None), level=('jib2', TIP, None), swing=('level', TIP, None), line=('swing', TIP, None), hook=('swing', HOOK, None), tail=('head', (.70, 0, 1.55), None), gull=('tail', (.96, .06, 1.87), None), cap=('head', (-.12, -.16, 2.16), None), bow=('jib0', J[0] + V((-.20, -.10, .24)), None))
for n, (x, y) in FEET.items(): bones[f'leg{n}'] = ('body', (.40 * x, .40 * y, DECK - .06), None)
LIFT = V((0, 0, .13))  # everything is drawn with the ground at -LIFT, then raised, so that there is head room between the legs
rig = Rig({k: (p, V(h) + (LIFT if k != 'root' else V()), t) for k, (p, h, t) in (bones | E.bones('head')).items()})
def raised(objs):
	for o in objs: o.data.transform(M.Translation(LIFT))
axis = (J[3] - J[0]).normalized(); LONG = (J[3] - J[0]).length
def bend(p): t = (p - J[0]).dot(axis) / LONG; a, b = step(.22, .44, t), step(.55, .78, t); return dict(jib0=1 - a, jib1=a * (1 - b), jib2=b)
B = Bench(rig); flesh, face, paper, iron = [], [], [], []
def worn(c, d=None, amount=.5, low=.0): d = d or c.lerp(INK, .5); return lambda p, n: c.lerp(d, clamp((noise.noise(p * 3.4) * .6 + .10) * amount * 1.6)).lerp(RUST.lerp(INK, .3), .65 * step(.30, .62, noise.noise(p * 4.3 + V((3, 1, 7))) + .30 * step(.6, .1, p.z)))

# ---- legs: it stands like a heron that has been told to wait
def leg(n, fat=0.):
	x, y = FEET[n]; top = V((.40 * x, .40 * y, DECK - .02)); foot = V((.72 * x, .68 * y, .13)); return top, foot
def beam(a, b, w0, w1, k=4): return bar(a, b, w0, w1, k)
for n, (x, y) in FEET.items():
	a, b = leg(n); m = a.lerp(b, .5); B.add(beam(a, b, .105, .125), worn(SOOT), f'leg{n}', flesh, bevel=.016); B.add(box(b.x - .16, b.x + .16, b.y - .085, b.y + .085, .04, .20, top=(.75, .9)), worn(PAINT), f'leg{n}', flesh, bevel=.018)
	for d in (-.105, .105): B.add(turned([(-.05, .085), (-.04, .10), (.04, .10), (.05, .085)], 9, (b.x + d, b.y, -.03), (0, 1, 0)), INK.lerp(CREAM, .14), f'leg{n}', flesh)
	for i, t in enumerate((.30, .72)): p = a.lerp(b, t); w = mix(.105, .125, t) * .74; B.add(rivet((p.x, p.y + w * y, p.z), (0, y, .1), .034), SOOT.lerp(CREAM, .4), f'leg{n}', flesh)
for y in S:  # a brace along each side; the front and back stay open, because the road goes through
	n0, n1 = ('A', 'C') if y < 0 else ('B', 'D'); q0, q1 = leg(n0), leg(n1); at = lambda q, t: q[0].lerp(q[1], t)
	for p, r in ((at(q0, .12), at(q1, .62)), (at(q1, .12), at(q0, .62)), (at(q0, .66), at(q1, .66))): B.add(bar(p, r, .042), worn(SOOT, None, .3), 'body', flesh)
a, b = leg('C'); up_ = lambda k, w: a.lerp(b, k) + V((.10 + w, -.10, 0))
for w in (-.075, .075): B.add(bar(up_(.0, w), up_(1.05, w), .014, None, 4, open_=True), CREAM, 'legC', flesh)
for i in range(6): B.add(bar(up_(.08 + i * .17, -.075), up_(.08 + i * .17, .075), .013, None, 4, open_=True), CREAM, 'legC', flesh)
B.add(box(-.56, .56, -.54, .54, DECK - .10, DECK + .02, n=(2, 2, 1)), worn(SOOT), 'body', flesh, bevel=.022)
for s in S:  # warning stripes on the edge of the deck
	for i in range(7): x = -.54 + i * .162; B.add(prism([(x, DECK - .095), (x + .075, DECK - .095), (x + .115, DECK + .012), (x + .04, DECK + .012)], *sorted((s * .535, s * .552))), CREAM, 'body', flesh, hard=True)
for i in range(6): y = -.52 + i * .18; B.add(prism([(y, DECK - .095), (y + .08, DECK - .095), (y + .12, DECK + .012), (y + .04, DECK + .012)], -.575, -.555, 'x'), CREAM, 'body', flesh, hard=True)
B.add(turned([(-.10, .20), (.0, .20), (.02, .36), (.12, .36), (.14, .28), (.24, .26)], 14, (0, 0, DECK), (0, 0, 1)), worn(SOOT.lerp(CREAM, .15)), 'mast', flesh)

B.add(turned([(-.16, .16), (.24, .16)], 12, (0, 0, DECK), (0, 0, 1)), GREY.lerp(SOOT, .4), 'body', flesh)

# ---- the house on top is its head
def house(g=0.): return box(-.56 - g, .72 + g, -.43 - g, .43 + g, 1.40 - g, 2.04 + g, n=(3, 2, 2))
def shaped(o):
	"""A forehead that juts, cheeks that sag."""
	for v in o.data.vertices: t = (v.co.z - 1.4) / .64; f = step(-.1, -.56, v.co.x); v.co.x -= .10 * t * f; v.co.y *= 1 + .07 * (1 - t) - .05 * step(.2, .72, v.co.x); v.co.z += .03 * math.sin(v.co.x * 3)
	return o
maw = lambda: tube([(-1.1, 0, 1.44, .30, .10), (-.45, 0, 1.44, .30, .10), (-.30, 0, 1.44, .24, .07)], seg=14, side=(0, 1, 0), power=.6, n=2)
def housep(p, n): return GUM.lerp(INK, .35) if n.z < -.3 and p.x < -.28 and abs(p.y) < .33 and p.z < 1.62 or (p.x < -.2 and p.x > -.52 and abs(p.y) < .31 and 1.36 < p.z < 1.55 and n.x < -.4) else worn(PAINT, DEEP, .7)(p, n)
B.add(clay('house', [shaped(house()), *(turned([(-.04, .235), (0, .25), (.26, .22)], 14, E.at[s] + V((.05, 0, 0)), (1, 0, 0)) for s in S), box(-.56, -.36, -.46, .46, 1.56, 1.66)], .028, 3, 900, soft=1, carve=[maw()], keep=lambda p: step(-.35, -.55, p.x) * .5), housep, 'head', flesh)
B.add(box(-.64, .80, -.50, .50, 2.03, 2.10, n=(2, 1, 1)), worn(DEEP.lerp(PAINT, .3)), 'head', flesh, bevel=.02); B.add(box(-.10, .58, -.36, .36, 2.10, 2.17), worn(DEEP), 'head', flesh, bevel=.02)
for s in S:
	B.add(turned([(-.05, .198), (-.06, .24), (.03, .252), (.045, .23)], 14, E.at[s] + V((.03, 0, 0)), (1, 0, 0)), BRASS, 'head', face, 'horn')
	y0, y1 = sorted((s * .43, s * .465)); B.add(box(-.02, .30, y0, y1, 1.60, 1.90), CREAM, 'head', flesh, bevel=.012); y0, y1 = sorted((s * .45, s * .475)); B.add(box(.01, .27, y0, y1, 1.63, 1.87), lin(0xf3c667), 'head', face, 'lamp')
	for i in range(4): B.add(rivet((.40 + .08 * i, s * .425, 1.52), (0, s, 0), .028), PAINT.lerp(CREAM, .4), 'head', flesh)
	for i in range(3): y0, y1 = sorted((s * .42, s * .435)); B.add(box(.42, .64, y0, y1, 1.68 + i * .08, 1.71 + i * .08), INK.lerp(PAINT, .3), 'head', flesh)
def bucket(g=0.): return [tube([(-.30, 0, 1.38, .33 + g, .10 + g), (-.60, 0, 1.37, .37 + g, .11 + g), (-.86, 0, 1.40, .30 + g, .09 + g)], seg=14, n=2, side=(0, 1, 0), power=.6)]
B.add(clay('jaw', bucket(), .028, 0, 300, soft=1, carve=[ball((-.58, 0, 1.50), (.26, .27, .10))]), lambda p, n: GUM if n.z > .4 and p.x > -.82 and abs(p.y) < .28 and p.z < 1.475 else worn(SOOT, INK, .4)(p, n), 'jaw', flesh)
for i in range(5): y = -.25 + i * .125; B.add(turned([(0, .05), (.09 + .02 * (i % 2), .022)], 4, (-.80 + .28 * y * y * 4, y, 1.43), (.12, 0, 1)), CREAM, 'jaw', face, 'horn', hard=True)
for i in range(4): y = -.19 + i * .127; B.add(turned([(0, .045), (.08, .02)], 4, (-.59, y, 1.545), (0, 0, -1)), CREAM, 'head', face, 'horn', hard=True)

# ---- the nose: a lattice jib, striped so that nobody walks into it
ends = lambda t: mix(.215, .085, t)
def chords(t): p = J[0] + axis * (LONG * t); u = V((0, 1, 0)).cross(axis).normalized(); u = u if u.z > 0 else -u; w = ends(t); return [p + V((0, w, 0)) - u * w * .7, p - V((0, w, 0)) - u * w * .7, p + u * w * 1.1]
BAYS = 7
for i in range(BAYS):
	t0, t1 = i / BAYS, (i + 1) / BAYS; a, b = chords(t0), chords(t1); c = CREAM if i % 2 else SOOT.lerp(INK, .2); r = mix(.040, .028, t0)
	for j in range(3): B.add(bar(a[j], b[j], r, r * .92, 4), c, bend, flesh)
	for j in range(3): k = (j + 1) % 3; p, q = (a[j], b[k]) if i % 2 else (a[k], b[j]); B.add(bar(p, q, r * .62, None, 4, open_=True), c, bend, flesh); B.add(bar(b[j], b[k], r * .62, None, 4, open_=True), c, bend, flesh)
B.add(turned([(-.13, .12), (.13, .12)], 10, J[0] + V((-.03, 0, 0)), (0, 1, 0)), SOOT, 'jib0', flesh); B.add(turned([(-.05, .10), (-.035, .115), (.0, .095), (.035, .115), (.05, .10)], 12, J[3] + V((-.02, 0, .0)), (0, 1, 0)), BRASS, 'jib2', flesh)
back = V((.40, 0, 2.42)); B.add(bar((.62, 0, 2.08), back, .05, .035), worn(SOOT), 'head', flesh); B.add(bar((.16, 0, 2.14), back, .04, .03), worn(SOOT), 'head', flesh)
# ---- rope, block and hook
B.add(bar(TIP, HOOK + V((0, 0, .02)), .017, None, 4), ROPE, 'line', face, 'horn')
B.add(clay('block', [ball(HOOK + V((0, 0, -.06)), (.085, .115, .12), seg=12, rings=8), turned([(-.075, .10), (.075, .10)], 12, HOOK + V((0, 0, -.06)), (0, 1, 0))], .02, 2, 130), lambda p, n: CREAM if abs(p.z - HOOK.z + .06) < .035 else PAINT, 'hook', face, 'horn')
hk = [(0, -.15), (0, -.24), (-.09, -.33), (-.10, -.45), (0, -.53), (.11, -.48), (.135, -.38)]; B.add(tube([(HOOK.x + x, 0, HOOK.z + z, r) for (x, z), r in zip(hk, (.035, .04, .05, .056, .054, .044, .014))], seg=6, n=1, side=(0, 1, 0)), SOOT.lerp(CREAM, .25), 'hook', face, 'horn')
# ---- what keeps it from falling on its face
B.add(box(.72, 1.16, -.36, .36, 1.36, 1.86, n=(1, 1, 1), top=(1.0, .92)), worn(SOOT), 'tail', flesh, bevel=.035)
for i in range(4): y = -.33 + i * .18; B.add(prism([(y, 1.40), (y + .085, 1.40), (y + .17, 1.80), (y + .085, 1.80)], 1.158, 1.172, 'x'), CREAM, 'tail', flesh, hard=True)
for s in S:
	for i in range(3): x = .76 + i * .13; B.add(prism([(x, 1.40), (x + .06, 1.40), (x + .11, 1.80), (x + .05, 1.80)], *sorted((s * .352, s * .372))), CREAM, 'tail', flesh, hard=True)
# ---- the gull
G = V((.96, .06, 1.88)); gull = []
gull.append(B.add(clay('gull', [ball(G + V((0, 0, .13)), (.17, .105, .10), (0, -10, 0), 12, 8), ball(G + V((-.13, 0, .25)), (.075, .07, .07), seg=10, rings=7), lock(G + V((.08, 0, .13)), G + V((.31, 0, .13)), .07, .4)], .018, 4, 190), lambda p, n: WHITE.lerp(GREY, step(.12, .17, p.z - G.z) * step(-.06, .0, p.x - G.x)), 'gull', face, 'cloth'))
for s in S: gull.append(B.add(lock(G + V((-.07, .08 * s, .16)), G + V((.27, .05 * s, .15)), .085, .25, (0, s, 0), .06, 5, 3), GREY, 'gull', face, 'cloth')); gull.append(B.add(ball(G + V((-.17, .055 * s, .275)), .015, seg=4, rings=3), INK, 'gull', face, 'pupil')); gull.append(B.add(bar(G + V((0, .04 * s, -.01)), G + V((0, .04 * s, .06)), .010, None, 3), BRASS, 'gull', face, 'horn'))
gull.append(B.add(lock(G + V((-.18, 0, .25)), G + V((-.29, 0, .225)), .03, .8, seg=4, rows=2), BRASS, 'gull', face, 'horn'))

cap = nightcap((-.12, -.20, 2.12), .31, (16, -6, 0), (1.35, -.9, -.2)); ties = bow(J[0] + V((-.22, -.13, .22)), .40, (-.75, -.55, .3))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
E.build(rig); face += E.parts; raised([*flesh, *face]); dangle = [o for o in face if o.vertex_groups[0].name in ('line', 'hook')]; soft = [*E.parts, *cap, *ties, *dangle, *gull]
shade([o for o in [*flesh, *face] if o not in soft], hide=[*cap, *ties, *dangle, *gull, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))], distance=.7); shade(soft, strength=.35, ground=False)

# ---- paper
CARD, TINT = lin(0xf2ead8), lin(0xb0a99a)
def card(o, bone, c=CARD): return B.add(o, c, bone, paper, hard=True)
for n in FEET: a, b = leg(n); card(bar(a, b + V((0, 0, -.24)), .13, .15), f'leg{n}'); card(box(b.x - .16, b.x + .16, b.y - .08, b.y + .08, -.13, .11, top=(.7, .7)), f'leg{n}', TINT)
for y in S: q0, q1 = (leg('A'), leg('C')) if y < 0 else (leg('B'), leg('D')); card(prism([(q0[0].lerp(q0[1], .66).x, .47), (q1[0].lerp(q1[1], .66).x, .47), (q1[0].lerp(q1[1], .54).x, .59), (q0[0].lerp(q0[1], .54).x, .59)], *sorted((y * .55, y * .58))), 'body')
card(box(-.56, .56, -.54, .54, DECK - .12, DECK + .03), 'body', TINT); card(turned([(-.1, .24), (.24, .26)], 6, (0, 0, DECK), (0, 0, 1)), 'mast')
card(clay('phouse', [shaped(house())], .04, 0, 90, carve=[maw()], relax=0, even=True), 'head'); card(box(-.66, .80, -.50, .50, 2.03, 2.12), 'head', TINT)
for s in S: card(turned([(-.03, .25), (.26, .20)], 6, E.at[s] + V((.04, 0, 0)), (1, 0, 0)), 'head')
card(prism([(-.30, 1.30), (-.80, 1.32), (-.92, 1.45), (-.30, 1.42)], -.34, .34), 'jaw', TINT)
def nose(k, g=0.):
	def make(bm):
		L = [[bm.verts.new(q + (q - (J[0] + axis * LONG * t)).normalized() * g) for q in chords(t)] for t in (i / k for i in range(k + 1))]
		for a, b in zip(L, L[1:]): [bm.faces.new((a[j], a[(j + 1) % 3], b[(j + 1) % 3], b[j])) for j in range(3)]
		bm.faces.new(L[0]); bm.faces.new(L[-1][::-1])
	return solid(make)
card(nose(5, .02), bend); card(box(.72, 1.18, -.36, .36, 1.36, 1.88), 'tail', TINT); raised(paper); shade(paper, hide=[*flesh, *face], strength=.9, distance=.7)

# ---- iron: girders become boxes, the lattice becomes a gun
for n in FEET: a, b = leg(n); B.plated(bar(a, b + V((0, 0, -.20)), .17, .22), seams(zs=(.55,)), SOOT, f'leg{n}', iron, gap=.17, stud=.036, low=.1); B.plated(box(b.x - .20, b.x + .20, b.y - .15, b.y + .15, -.13, .07, top=(.8, .8)), [], SOOT, f'leg{n}', iron, low=9)
B.plated(box(-.60, .60, -.58, .58, DECK - .15, DECK + .04), seams(xs=(0,), ys=(0,)), SOOT, 'body', iron, gap=.2, stud=.036); B.add(turned([(-.12, .24), (.0, .24), (.02, .38), (.24, .34)], 12, (0, 0, DECK), (0, 0, 1)), SOOT, 'mast', iron)
B.plated(clay('ihouse', [shaped(house(.02)), *(turned([(-.04, .25), (0, .265), (.30, .24)], 14, E.at[s] + V((.05, 0, 0)), (1, 0, 0)) for s in S)], .034, 1, 420, carve=[maw()], relax=0), seams(xs=(-.18, .26), zs=(1.76,)), PAINT, 'head', iron, gap=.17, stud=.036)
B.plated(box(-.66, .82, -.52, .52, 2.03, 2.14), seams(xs=(.08,)), PAINT, 'head', iron, gap=.24, stud=.036); B.plated(clay('ijaw', bucket(.02), .034, 0, 110, relax=0), seams(ys=(0,)), SOOT, 'jaw', iron, gap=.15, stud=.03)
jc = [(J[0] + axis * LONG * t, axis, ANY) for t in (.26, .52, .78)]; B.plated(turned([(0, .22), (LONG * .26, .19), (LONG * .52, .16), (LONG * .78, .13), (LONG, .11)], 7, J[0], axis), jc, PAINT, bend, iron, gap=.16, stud=.034, low=1)
B.plated(box(.72, 1.24, -.40, .40, 1.30, 1.90, top=(1, .94)), seams(ys=(0,)), SOOT, 'tail', iron, gap=.2, stud=.036); raised(iron); shade(iron, hide=[*flesh, *face, *paper], distance=.7)

blocks = [nose(5, .03), box(-.58, .58, -.52, .52, .95, 1.28), box(-.62, .76, -.48, .48, 1.36, 2.12)]; raised(blocks); lump = freeze('ice', [o for o in flesh if max(o.dimensions) > .32 and o.vertex_groups[0].name[:3] != 'jib'] + blocks, tris=290, pad=.09, close=.08, voxel=.06, icicles=((-1.0, .0, .34), (-1.4, .0, .4), (-1.75, 0, .5), (-.5, -.50, .3), (-.2, -.52, .4), (.15, -.52, .32), (.45, -.5, .28), (-.1, .0, .3), (.9, -.3, .5), (1.05, .1, .4)))
for o in blocks: bpy.data.objects.remove(o)
def frozen(p):
	p = p - LIFT
	t = (p - J[0]).dot(axis) / LONG
	if p.x < -.68 and p.z > 1.6 or p.x < -1.0 and p.z > 1.0: return bend(p)
	if p.z > 1.32: return dict(head=1.)
	if p.z > .9 and abs(p.x) < .7: return dict(body=1.)
	return {f'leg{next(n for n, (x, y) in FEET.items() if x * p.x >= 0 and y * p.y >= 0)}': 1.}
paint(lump, lin(0x9fd4e6)); rig.weigh(lump, frozen)
count(flesh=flesh, face=face, paper=paper, iron=iron, eyes=E.parts, gull=gull, worn=[*cap, *ties])
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'crane_acts.py')).read())
export('crane')
