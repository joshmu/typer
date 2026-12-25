"""The bee: a very small engine carrying a very large behind. All the noise comes out of the front.
Rebuild: scripts/game/models/build.sh bee"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_a import *
fresh(); random.seed(29)
GOLD, HONEY, DARK, SOOT, FLUFF, CREAM, GUM, BONE, INK, WING, VEIN, POLLEN = lin(0xe2a636), lin(0xb8742a), lin(0x3d2a24), lin(0x2a1f1f), lin(0xd9b878), lin(0xf0e2bf), lin(0x7c3430), lin(0xf0e6d0), lin(0x171110), lin(0xe9e7d3), lin(0x8a7a64), lin(0xe8b84a)

E = Eyes({s: V((-.90, .265 * s, 1.56)) for s in S}, {s: V((-.84, .50 * s, .02)).normalized() for s in S}, .165, iris=0xb4682a, lid=DARK.lerp(HONEY, .35), under=DARK.lerp(HONEY, .15), upper=-34, pupil=.42, roll=12)
AB = [V((.06, 0, 1.36)), V((.70, 0, 1.16)), V((1.30, 0, .84)), V((1.66, 0, .62))]
LEG = {(s, i): [V((-.34 + .22 * i, .20 * s, 1.16)), V((-.42 + .27 * i, .40 * s, .92)), V((-.36 + .27 * i, .42 * s, .56))] for s in S for i in range(3)}
WR = {s: V((-.16, .16 * s, 1.80)) for s in S}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.1, 0, 1.30), None), chest=('body', (-.02, 0, 1.40), (-.40, 0, 1.44)), head=('chest', (-.48, 0, 1.44), (-1.0, 0, 1.40)), jaw=('head', (-.72, 0, 1.22), (-1.1, 0, 1.10)), tongue=('jaw', (-.84, 0, 1.20), None), ab0=('body', AB[0], AB[1]), ab1=('ab0', AB[1], AB[2]), sting=('ab1', AB[2], AB[3]), cap=('head', (-.68, 0, 1.84), None), bow=('chest', (-.50, -.30, 1.14), None))
for s, n in zip(S, 'RL'):
	bones |= {f'wing{n}': ('chest', WR[s], None), f'hind{n}': ('chest', WR[s] + V((.12, .02 * s, -.03)), None), f'ant0{n}': ('head', (-.86, .10 * s, 1.80), (-1.0, .16 * s, 2.08)), f'ant1{n}': (f'ant0{n}', (-1.0, .16 * s, 2.08), (-1.26, .22 * s, 2.12))}
	for i in range(3): p = LEG[s, i]; bones |= {f'leg{i}{n}': ('chest', p[0], p[1]), f'toe{i}{n}': (f'leg{i}{n}', p[1], p[2])}
rig = Rig(bones | E.bones('head')); B = Beast('bee', rig, E)

# ---- three balls on a string, the last one far too big
BANDS = 5
def rump(f=0., seg=22, n=5):
	"""Pulled in at every stripe, like a cushion tied with cord."""
	path = [(.02, 1.37, .20), (.18, 1.33, .38), (.42, 1.26, .53), (.70, 1.16, .57), (.98, 1.03, .50), (1.20, .90, .34), (1.36, .80, .16)]; p = spline([(x, 0, z, r, r) for x, z, r in path], n); m = len(p) - 1
	return tube([(*q[:3], *(max(.03, r * (1 - .050 * (1 + math.cos(i / m * BANDS * math.tau)) * .9) + f) for r in q[3:])) for i, q in enumerate([list(q) for q in p])], seg=seg, n=1)
def front(f=0.): return [ball((-.20, 0, 1.46), (.40 + f, .39 + f, .40 + f))]
def skull(): return [ball((-.72, 0, 1.50), (.33, .37, .33)), ball((-.86, 0, 1.32), (.26, .31, .17)), *(ball(E.at[s] + V((.10, -.05 * s, .0)), (.15, .13, .16)) for s in S)]
def chin(f=0.): return [tube([(-.70, 0, 1.18, .29 + f, .10 + f), (-.92, 0, 1.13, .28 + f, .095 + f), (-1.08, 0, 1.14, .21 + f, .08 + f), (-1.15, 0, 1.16, .13 + f, .055 + f)])]
skin = clay('skin', [*front(), *skull()], voxel=.020, fillet=9, tris=1500, soft=1, keep=lambda p: step(-.5, -.8, p.x) * .3)
def coat(p, n):
	w = noise.noise(p * 7) * .05
	if p.x < -.46: return DARK.lerp(HONEY, step(1.62, 1.80, p.z + w) * .35).lerp(FLUFF, step(.24, .12, math.hypot(p.y, (p.z - 1.36) * 1.1) + w) * .8)
	return HONEY.lerp(GOLD, .5)
B.hide(skin, coat, ['chest', 'head'])
SEG, RUN = 18, 5; tail = rump(seg=SEG, n=RUN); rings = RUN * 6 + 1
def bend(p): k = step(.45, .95, p.x); return {'ab0': 1 - k, 'ab1': k}
B.bendy(tail, GOLD, bend, loose=.05)
for v, k in zip(tail.data.vertices, tail.data.color_attributes['Col'].data):   # stripes follow the cords exactly
	t = clamp((v.index // SEG - 3) / (rings - 1)) * BANDS; c = SOOT if t % 1 > .52 or t > 4.6 else GOLD.lerp(HONEY, step(.4, -.7, v.normal.z) * .7); k.color = (*c, 1)
B.also(tail)

# ---- a ruff, eyebrows, and a few hairs where the stripes meet
for i in range(10):
	a = math.radians(i * 36 + 18); y, z = math.sin(a), math.cos(a)
	if z < -.85: continue
	B.tuft((-.34, y * .30, 1.47 + z * .30), (.06 + .05 * math.cos(i * 2.4), y * .60, 1.47 + z * .60), .165, (HONEY, CREAM if i % 2 else FLUFF), up=(0, y, z), bone='chest')
for i in range(8): a = math.radians(i * 45); y, z = math.sin(a), math.cos(a); B.tuft((-.46, y * .24, 1.48 + z * .24), (-.22, y * .50, 1.48 + z * .52), .13, (HONEY, GOLD), up=(0, y, z), bone='chest')
for y, tx, tz in ((0, -.44, 2.02), (.10, -.42, 1.95), (-.10, -.46, 1.97)): B.tuft((-.70, y, 1.78), (tx, y * 2, tz), .085, (DARK, HONEY), bone='head', bend=.2)
B.add(tube([(*AB[2], .105, .105), (*AB[2].lerp(AB[3], .4), .075, .075), (*AB[3], .008, .008)], seg=9, n=2), SOOT, 'sting', 'horn')
for s, n in zip(S, 'RL'):
	B.bendy(tube([(-.84, .09 * s, 1.74, .036), (-.94, .14 * s, 1.98, .030), (-1.02, .17 * s, 2.09, .032), (-1.18, .21 * s, 2.12, .030), (-1.30, .23 * s, 2.07, .062), (-1.36, .24 * s, 2.03, .05)], seg=7, n=2), lambda p, m: DARK, lambda p, n=n: {f'ant0{n}': step(-.98, -.90, p.x) if p.z < 2.04 else step(-1.12, -.98, p.x), f'ant1{n}': 1 - (step(-.98, -.90, p.x) if p.z < 2.04 else step(-1.12, -.98, p.x))})
	for i in range(3):
		a, b, c = LEG[s, i]; fat = 1.25 if i == 2 else 1; o = tube([(*(a + V((0, -.06 * s, .06))), .062), (*b, .050 * fat), (*b.lerp(c, .5), .042 * fat), (*c, .036), (*(c + V((-.10, .02 * s, -.03))), .046)], seg=7, n=2)
		B.bendy(o, lambda p, m: SOOT.lerp(HONEY, step(.95, 1.1, p.z) * .3), lambda p, b=b, i=i, n=n: {f'leg{i}{n}': step(b.z - .06, b.z + .06, p.z), f'toe{i}{n}': 1 - step(b.z - .06, b.z + .06, p.z)})
	b, c = LEG[s, 2][1:]; B.add(ball(b.lerp(c, .42) + V((.02, .03 * s, 0)), (.10, .085, .135), seg=9, rings=7), POLLEN, f'toe2{n}', loose=.2)

# ---- wings: two panes a side, leaded
def pane(at, tip, w, bone, rows=6, thick=.022):
	at, tip = V(at), V(tip); d = (tip - at); L = d.length; d /= L; u = V((-.55, .0, .84)); u = (u - d * u.dot(d)).normalized(); s = d.cross(u); bm = bmesh.new(); loops = []
	for j in range(rows + 1):
		t = j / rows; r = w * (.16 + .84 * math.sin(min(1, t * 1.25) * math.pi / 2)) * (1 - max(0, (t - .62) / .38) ** 2.2 * .80); c = at + d * L * t; loops.append([bm.verts.new(c + s * r * x + u * (thick * k * (1 - .5 * t) + r * .10 * (1 - x * x))) for x, k in ((-1, 0), (-.5, 1), (0, 1.4), (.5, 1), (1, 0), (.5, -1), (0, -1.4), (-.5, -1))])
	for a, b in zip(loops, loops[1:]):
		for i in range(8): bm.faces.new((a[i], a[(i + 1) % 8], b[(i + 1) % 8], b[i]))
	bm.faces.new(loops[0][::-1]); bm.faces.new(loops[-1]); bmesh.ops.triangulate(bm, faces=bm.faces); o = obj('pane', bm); o['n'] = rows
	paint(o, WING); 
	for v, k in zip(o.data.vertices, o.data.color_attributes['Col'].data):
		j, i = divmod(v.index, 8); k.color = (*(VEIN if i in (0, 4) or j in (0,) else WING.lerp(VEIN, .55) if i in (2, 6) and j < rows - 1 else WING), 1)
	mark(o, 'skin', .05); rig.pin(o, bone); return o
FORE = {s: (WR[s], WR[s] + V((.42, .66 * s, .52)), .235) for s in S}; HIND = {s: (WR[s] + V((.12, .02 * s, -.03)), WR[s] + V((.62, .46 * s, .16)), .165) for s in S}
for s, n in zip(S, 'RL'): B.flesh += [pane(*FORE[s], f'wing{n}'), pane(*HIND[s], f'hind{n}', 5)]

# ---- the small loud mouth
B.add(tube([(-.74, 0, 1.235, .23, .04), (-.92, 0, 1.23, .22, .035), (-1.05, 0, 1.235, .14, .03)], seg=10, n=2), GUM, 'head', 'mouth')
B.add(clay('jaw', chin(), .018, 0, 250), lambda p, n: DARK.lerp(HONEY, .30), 'jaw')
B.add(tube([(-.78, 0, 1.225, .16, .03), (-.96, 0, 1.205, .15, .032), (-1.09, 0, 1.20, .09, .022)], seg=8, n=2), lin(0xc9655c), 'tongue', 'mouth')
def tooth(x, y, z, h, r, bone, d): B.add(lock((x, y, z), (x - .01, y, z + h * d), r, .8, (1, 0, 0), .06 * d, 5, 2), BONE, bone, 'horn')
for s in S:
	for x, y, h, r in ((-1.10, .055, .10, .046), (-1.05, .145, .075, .042), (-.95, .215, .065, .040)): tooth(x, y * s, 1.235, h, r, 'head', -1)
	for x, y, h, r in ((-1.075, .10, .115, .040), (-.99, .19, .07, .036)): tooth(x, y * s, 1.185, h, r, 'jaw', 1)
B.eyes(); B.wear(nightcap((-.66, 0, 1.80), .27, (0, -6, 0), (1.45, -.6, .1)), bow((-.56, -.36, 1.12), .42, (-.5, -.85, .0)))
B.shaded(apart=[o for o in B.flesh if o.name.startswith('pane')])

# ---- paper
def leaf(a, b, w, k=1.05): return lock(a, a + (b - a) * k, w * 1.05, .10, (-.55, 0, .84), .05, 4, 3)
sheet = fold('fold', [rump(.01, 12), *front(.06), *skull()], 330, .026, 1, keep=lambda p: step(-.5, -.8, p.x) * .2)
B.paper(sheet, pinned=[(fold('foldjaw', chin(), 36, .02, 0), 'jaw'), *((leaf(*FORE[s]), f'wing{n}') for s, n in zip(S, 'RL')), *((leaf(*HIND[s]), f'hind{n}') for s, n in zip(S, 'RL')),
	*((lock(LEG[s, i][0] + V((0, -.05 * s, .06)), LEG[s, i][2] + V((-.06, 0, -.02)), .055, .7, (-1, 0, .2), .22, 3, 3), f'leg{i}{n}') for s, n in zip(S, 'RL') for i in range(3)), *((lock((-.84, .09 * s, 1.74), (-1.34, .24 * s, 2.06), .05, .5, (1, 0, -1), -.28, 4, 3), f'ant0{n}') for s, n in zip(S, 'RL'))])

# ---- iron: a depth charge with a propeller. Hoops where the stripes were
hull = clay('iron', [rump(.012), *front(.03), *skull()], voxel=.024, fillet=3, tris=1050, even=True, relax=1, keep=lambda p: step(-.5, -.8, p.x) * .25)
rumpish = lambda c: c.x > .08; mid = [V((.02, 0, 1.37)), V((.42, 0, 1.26)), V((.70, 0, 1.16)), V((.98, 0, 1.03)), V((1.36, 0, .80))]
hoops = [(V((.30, 0, 1.29)), V((1, 0, -.25))), (V((.58, 0, 1.20)), V((1, 0, -.36))), (V((.86, 0, 1.09)), V((1, 0, -.44))), (V((1.12, 0, .95)), V((1, 0, -.55)))]
cuts = [(c, n, rumpish) for c, n in hoops] + [(V((-.46, 0, 1.4)), V((1, 0, 0)), lambda c: c.x < .1), (V((.70, 0, 1.16)), V((.36, 0, 1)), rumpish), (V((-.74, 0, 1.5)), V((1, 0, .2)), lambda c: c.x < -.4 and c.z > 1.3)]
rods = [(tube([(*(LEG[s, i][0] + V((0, -.06 * s, .06))), .064), (*LEG[s, i][1], .056), (*LEG[s, i][2], .046), (*(LEG[s, i][2] + V((-.10, .02 * s, -.03))), .056)], seg=6, n=1), lambda p, b=LEG[s, i][1], i=i, n=n: {f'leg{i}{n}': step(b.z - .06, b.z + .06, p.z), f'toe{i}{n}': 1 - step(b.z - .06, b.z + .06, p.z)}) for s, n in zip(S, 'RL') for i in range(3)]
aerials = [(tube([(-.84, .09 * s, 1.74, .040), (-1.00, .16 * s, 2.08, .034), (-1.24, .22 * s, 2.10, .034), (-1.36, .24 * s, 2.04, .068)], seg=6, n=1), f'ant0{n}') for s, n in zip(S, 'RL')]
for o, _ in [*rods, *aerials]: mark(o)
def blade(a, b, w): return plate(lock(a, a + (b - a) * 1.02, w * 1.02, .10, (-.55, 0, .84), .05, 7, 5), [(a.lerp(b, .52), b - a, lambda c: True)], stud=.022, gap=.10, thick=.012, lip=.012)
B.iron(plate(hull, cuts, stud=.036, gap=.18), pinned=[(plate(clay('ironjaw', chin(.01), .02, 0, 110, even=True), [], low=9), 'jaw'), *rods, *aerials, *((blade(*FORE[s]), f'wing{n}') for s, n in zip(S, 'RL')), *((blade(*HIND[s]), f'hind{n}') for s, n in zip(S, 'RL'))])
B.ice(tris=280, pad=.12, close=.24, voxel=.055, icicles=((-1.0, .0, .30), (-.8, -.2, .26), (.2, .1, .3), (.5, -.15, .3), (.9, .1, .3), (1.25, 0, .3)))
B.done()
