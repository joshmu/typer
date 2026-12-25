"""The perch: a mouth that a fish was put behind, propped on its elbows, with its hair up.
Rebuild: scripts/game/models/build.sh perch"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_a import *
fresh(); random.seed(31)
OLIVE, BACK, BAR, GOLD, BELLY, RUST, RUST2, GUM, BONE, INK, LIP, SAIL = lin(0x8b9348), lin(0x465232), lin(0x2c3629), lin(0xc0b05a), lin(0xf0e4c6), lin(0xc0602f), lin(0x7f3527), lin(0x7c3430), lin(0xf0e6d0), lin(0x171410), lin(0xb98f74), lin(0x6f7a4a)

E = Eyes({s: V((-.86, .245 * s, 1.16)) for s in S}, {s: V((-.66, .75 * s, .04)).normalized() for s in S}, .165, iris=0xd0902c, lid=BACK.lerp(OLIVE, .4), under=OLIVE.lerp(BACK, .3), upper=-34, pupil=.42, roll=10)
ARM = {s: [V((-.40, .27 * s, .62)), V((-.42, .50 * s, .32)), V((-.66, .68 * s, .03))] for s in S}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.05, 0, .50), None), chest=('body', (.0, 0, .84), (-.45, 0, .88)), head=('chest', (-.48, 0, .88), (-1.2, 0, .95)), jaw=('head', (-.62, 0, .66), (-1.3, 0, .62)), tongue=('jaw', (-.80, 0, .66), None), hips=('body', (.0, 0, .84), (.45, 0, .78)), tail0=('hips', (.45, 0, .78), (.85, 0, .72)), tail1=('tail0', (.85, 0, .72), (1.12, 0, .72)), fan=('tail1', (1.10, 0, .72), (1.6, 0, .74)), sail=('body', (-.04, 0, 1.40), (-.04, 0, 1.9)), cap=('head', (-.68, -.24, 1.26), None), bow=('head', (-.54, -.18, 1.38), None))
for s, n in zip(S, 'RL'): p = ARM[s]; bones |= {f'arm{n}': ('chest', p[0], p[1]), f'hand{n}': (f'arm{n}', p[1], p[2]), f'grip{n}': ('root', p[2], None), f'gill{n}': ('head', (-.52, .26 * s, .86), None), f'foot{n}': ('body', (-.06, .15 * s, .36), None)}
rig = Rig(bones | E.bones('head')); B = Beast('perch', rig, E)

# ---- a tall narrow loaf, cut open at the front
def hull(f=0.): return [tube([(-1.26, 0, .94, .15 + f, .13 + f), (-1.08, 0, .94, .245 + f, .23 + f), (-.78, 0, .94, .315 + f, .37 + f), (-.36, 0, .90, .335 + f, .53 + f), (.06, 0, .86, .30 + f, .54 + f), (.46, 0, .80, .21 + f, .36 + f), (.80, 0, .73, .12 + f, .19 + f), (1.14, 0, .72, .07 + f, .15 + f)], seg=22, n=4), *(ball(E.at[s] + V((.07, -.05 * s, .0)), (.16, .12, .16)) for s in S)]
GAPE = [(-1.9, .78), (-1.30, .80), (-1.0, .77), (-.74, .72), (-.58, .66)]
def gap(): return tube([(x, 0, z - .52, 1.0, .52) for x, z in GAPE], power=.30, tip=False, seg=16, n=2)
def chin(f=0.): return [tube([(-.56, 0, .56, .20 + f, .12 + f), (-.80, 0, .53, .285 + f, .165 + f), (-1.08, 0, .57, .275 + f, .145 + f), (-1.30, 0, .66, .20 + f, .10 + f), (-1.40, 0, .73, .11 + f, .06 + f)], seg=16)]
skin = clay('skin', hull(), voxel=.021, fillet=8, tris=2500, soft=2, carve=[gap()], keep=lambda p: step(-.5, -.9, p.x) * .3)
def coat(p, n):
	w = noise.noise(p * 5) * .05; c = GOLD.lerp(OLIVE, step(.70, 1.12, p.z + w)).lerp(BACK, step(1.20, 1.40, p.z + w) * .8); c = c.lerp(BELLY, step(.56, .40, p.z + w))
	bar = 0 * max(step(.095, .055, abs(p.x - x - (p.z - .9) * .10 + w * .4) * (1 + max(0, .85 - p.z) * 1.4)) for x in (-.27, .03, .33, .62, .88)); c = c.lerp(BAR, bar * step(.44, .58, p.z))
	if p.x < -.5: c = c.lerp(OLIVE.lerp(BACK, .45), step(.86, 1.05, p.z) * .5).lerp(LIP, step(.86, .82, p.z + w * .3) * step(-1.0, -1.15, p.x) * .8)
	return GUM if n.z < -.6 and p.x < -.62 and .62 < p.z < .84 and abs(p.y) < .24 else c
B.hide(skin, coat, ['chest', 'head', 'hips', 'tail0', 'tail1'])

# ---- scales, only where the light falls on them; gill covers like shirt collars
for s, n in zip(S, 'RL'):
	edge = lambda x, z: B.near((x, .7 * s, z)).co
	for x, top, low, w in ((-.10, 1.37, .52, .085), (.17, 1.34, .50, .085), (.43, 1.12, .56, .070), (.68, .95, .60, .050), (.90, .86, .62, .035)):   # the bars everybody knows a perch by
		path = [(x + .05 * (1 - t) - .03 * t, mix(top, low, t), w * (1.15 - 1.05 * t ** 1.6)) for t in (0, .14, .3, .46, .62, .8, 1)]; o = stripe(skin, s, path); paint(o, BAR); mark(o); rig.follow(o, skin, 0); B.flesh.append(o)
	for x, z, k in ((.00, 1.10, .85), (.27, 1.02, .8), (.02, .86, .85), (.27, .82, .8), (.00, .66, .75), (.53, .84, .6)):
		v = edge(x, z); B.tuft((v.x - .06, v.y + .012 * s, v.z), (v.x + .17 * k, edge(x + .17 * k, z).y + .05 * s, v.z - .02), .10 * k, (OLIVE.lerp(GOLD, .4), GOLD), flat=.24, bend=.05, up=(0, s, .15), seg=5, rows=3, loose=.3)
	g = lock((-.70, .275 * s, .86), (-.26, .43 * s, .78), .30, .20, (0, s, .1), .06, 9, 5); B.add(g, lambda p, m: OLIVE.lerp(BACK, step(.9, 1.1, p.z) * .7).lerp(GOLD, step(.80, .62, p.z)).lerp(BAR, step(-.36, -.28, p.x) * .8), f'gill{n}')
# ---- the hair: nine spines and what is slung between them
R0 = [(-.52, 1.34), (-.42, 1.40), (-.31, 1.43), (-.20, 1.45), (-.08, 1.45), (.04, 1.43), (.16, 1.38), (.27, 1.32), (.37, 1.26)]; H = (.42, .74, .90, .92, .84, .70, .54, .38, .24)
spines = [((x, 0, z - .07), (x + .12 + .035 * i, 0, z + h)) for i, ((x, z), h) in enumerate(zip(R0, H))]
B.add(fin([a for a, _ in spines], [b for _, b in spines], .66, .020), lambda p, n: SAIL.lerp(BAR, step(1.50, 1.44, p.z) * .7).lerp(BAR, step(.10, .05, (V((p.x - .10, 0, p.z - 1.86))).length) * .9).lerp(RUST, step(1.80, 2.20, p.z) * .75), 'sail', loose=.15)
for a, b in spines: d = V(b) - V(a); B.add(tube([(*a, .030), (*(V(a) + d * .6), .020), (*(V(a) + d * 1.09), .004)], seg=5, n=1), BAR, 'sail', loose=.1)
B.add(fin([(.46, 0, 1.12), (.56, 0, 1.05), (.66, 0, .98), (.76, 0, .92)], [(.72, 0, 1.46), (.84, 0, 1.38), (.94, 0, 1.24), (1.00, 0, 1.08)], .80, .018), lambda p, n: OLIVE.lerp(RUST, step(1.1, 1.4, p.z) * .7), 'tail0', loose=.2)
ray = lambda c, a, r: (c[0] + math.cos(math.radians(a)) * r, 0, c[2] + math.sin(math.radians(a)) * r)
C = (1.08, 0, .72); AN = (62, 44, 24, 0, -24, -44, -60); LEN = (.66, .70, .54, .44, .54, .68, .62)
B.add(fin([(1.02, 0, .72 + math.sin(math.radians(a)) * .14) for a in AN], [ray(C, a, r) for a, r in zip(AN, LEN)], .86, .028), lambda p, n: OLIVE.lerp(RUST, step(1.10, 1.34, p.x)).lerp(RUST2, step(1.36, 1.6, p.x) * .5), 'fan', loose=lambda p: step(1.2, 1.7, p.x) * .4)
B.add(fin([(.34, 0, .50), (.44, 0, .52), (.55, 0, .56), (.66, 0, .60)], [(.46, 0, .12), (.62, 0, .16), (.76, 0, .28), (.84, 0, .42)], .80, .018), lambda p, n: RUST.lerp(RUST2, step(.3, .12, p.z)), 'hips', loose=.2)
# ---- elbows, hands, and two small feet for show
TIPS = ((-.54, -.18), (-.47, .02), (-.32, .19), (-.12, .28), (.06, .25))
def palm(s, t=.026): w = ARM[s][1]; e = ARM[s][2]; return fin([(w.x + dx * .20 + .03, w.y + dy * .20 * s - .02 * s, w.z + .05 - .012 * i) for i, (dx, dy) in enumerate(TIPS)], [(e.x + dx + .20, e.y + dy * s, .018) for dx, dy in TIPS], .84, t, (0, .35 * s, .9))
def sleeve(s, f=0.): a, b, _ = ARM[s]; return tube([(*(a + V((0, -.06 * s, .02))), .115 + f, .13 + f), (*a.lerp(b, .5), .095 + f, .10 + f), (*(b + V((-.02, .02 * s, -.04))), .105 + f, .085 + f)], seg=9, n=2)
for s, n in zip(S, 'RL'):
	B.add(sleeve(s), lambda p, m: OLIVE.lerp(RUST, step(.55, .40, p.z)), f'arm{n}'); B.add(palm(s), lambda p, m, s=s: RUST.lerp(RUST2, step(.26, .10, (V((p.x, p.y, 0)) - V((*ARM[s][1].xy, 0))).length) * .7), f'hand{n}', loose=.1)
	B.add(fin([(-.10, .14 * s, .42), (-.03, .15 * s, .40), (.04, .14 * s, .40)], [(-.16, .30 * s, .03), (.02, .34 * s, .015), (.18, .28 * s, .05)], .84, .020, (0, 1, .3 * s)), RUST, f'foot{n}', loose=.2)

# ---- the wet mouth
B.add(clay('jaw', chin(), .018, 0, 330, carve=[ball((-.98, 0, .80), (.42, .22, .17))]), lambda p, n: GUM if ((p.x + .98) / .42) ** 2 + (p.y / .22) ** 2 + ((p.z - .80) / .17) ** 2 < 1.12 else LIP if p.z > .655 - (p.x + 1.1) * .30 and n.z > -.1 else BELLY.lerp(GOLD, step(.45, .62, p.z) * .5), 'jaw')
B.add(tube([(-.72, 0, .665, .13, .035), (-.98, 0, .675, .135, .038), (-1.18, 0, .72, .08, .025)], seg=8, n=2), lin(0xc9655c), 'tongue', 'mouth')
def tooth(p, h, r, bone, d): B.add(lock(p, (p[0] + .012, p[1], p[2] + h * d), r, .9, (1, 0, 0), .06 * d, 4, 2), BONE, bone, 'horn')
for s in S:
	for x, y, z, h in ((-1.345, .055, .755, .115), (-1.27, .135, .735, .085), (-1.15, .195, .695, .10), (-1.02, .225, .665, .075), (-.90, .235, .645, .085)): tooth((x, y * s, z), h, .034, 'jaw', 1)
	for x, y, z, h in ((-1.24, .06, .835, .085), (-1.15, .15, .83, .075), (-1.02, .21, .81, .07), (-.88, .235, .79, .06)): tooth((x, y * s, z), h, .032, 'head', -1)
	B.add(ball((-1.27, .075 * s, 1.035), (.026, .022, .020), (0, -30, 0), 6, 4), INK, 'head', 'horn')
B.eyes(); B.wear(nightcap((-.66, -.27, 1.24), .26, (62, -8, 0), (1.45, .5, .1)), bow((-.56, -.22, 1.42), .42, (-.45, -.75, .5)))
B.shaded()

# ---- paper: folded flat, with a fan stuck along the top
def crest(t=.012): q = spines[::2]; return fin([a for a, _ in q], [b for _, b in q], .60, t)
sheet = fold('fold', [*hull(.006)], 210, .026, 2, carve=[gap()], keep=lambda p: step(-.5, -.9, p.x) * .2)
B.paper(sheet, pinned=[(crest(), 'sail'), (fin([(1.02, 0, .84), (1.02, 0, .72), (1.02, 0, .60)], [ray(C, 48, .78), ray(C, 0, .46), ray(C, -46, .76)], .9, .012), 'fan'), (fin([(.44, 0, 1.10), (.76, 0, .92)], [(.74, 0, 1.44), (1.0, 0, 1.08)], .9, .010), 'tail0'), (fin([(.34, 0, .50), (.66, 0, .60)], [(.48, 0, .12), (.84, 0, .40)], .9, .010), 'hips'), (fold('foldjaw', chin(), 60, .02, 0, carve=[ball((-.98, 0, .80), (.42, .22, .17))]), 'jaw'),
	*((palm(s, .010), f'hand{n}') for s, n in zip(S, 'RL')), *((tube([(*(ARM[s][0] + V((0, -.06 * s, .02))), .12), (*ARM[s][1], .09)], seg=4, n=1, tip=False), f'arm{n}') for s, n in zip(S, 'RL')), *((lock((-.70, .275 * s, .86), (-.26, .42 * s, .78), .28, .12, (0, s, .1), .05, 5, 2), f'gill{n}') for s, n in zip(S, 'RL'))])

# ---- iron: something that came in a tin, made of the tin
def flat(o, kind=0): mark(o); return o
hull_i = clay('iron', [*hull(.014)], voxel=.025, fillet=4, tris=720, even=True, relax=1, carve=[gap()], keep=lambda p: step(-.5, -.9, p.x) * .25)
cuts = [(V((x, 0, .8)), V((1, 0, -.12)), lambda c: c.x > -.5) for x in (-.40, -.06, .27, .60, .92)] + [(V((0, 0, .92)), V((.10, 0, 1)), lambda c: -.44 < c.x < .95), (V((-.84, 0, 1.0)), V((1, 0, .5)), lambda c: c.x < -.44)]
B.iron(plate(hull_i, cuts, stud=.032, gap=.165), pinned=[(plate(clay('ironjaw', chin(.01), .02, 0, 190, relax=1, carve=[ball((-.98, 0, .80), (.42, .22, .17))]), [(V((-1.02, 0, 0)), V((1, 0, 0)), lambda c: True)], stud=.026, gap=.15, low=9), 'jaw'), (flat(fin([a for a, _ in spines], [b for _, b in spines], .72, .026)), 'sail'), *((flat(tube([(*a, .034), (*(V(b) + (V(b) - V(a)) * .08), .012)], seg=5, n=1)), 'sail') for a, b in spines[::2]),
	(flat(fin([(1.02, 0, .72 + math.sin(math.radians(a)) * .14) for a in AN], [ray(C, a, r) for a, r in zip(AN, LEN)], .86, .030)), 'fan'), (flat(fin([(.46, 0, 1.12), (.61, 0, 1.0), (.76, 0, .92)], [(.72, 0, 1.46), (.89, 0, 1.31), (1.00, 0, 1.08)], .85, .022)), 'tail0'), (flat(fin([(.34, 0, .50), (.50, 0, .55), (.66, 0, .60)], [(.46, 0, .12), (.70, 0, .2), (.84, 0, .42)], .85, .022)), 'hips'),
	*((flat(palm(s, .030)), f'hand{n}') for s, n in zip(S, 'RL')), *((plate(clay('isleeve', [sleeve(s, .012)], .02, 0, 80, relax=0), [(ARM[s][0].lerp(ARM[s][1], .6), ARM[s][1] - ARM[s][0], lambda c: True)], stud=.022, gap=.10, low=9), f'arm{n}') for s, n in zip(S, 'RL')), *((plate(lock((-.70, .275 * s, .86), (-.26, .43 * s, .78), .30, .20, (0, s, .1), .06, 8, 4), [], stud=.026, gap=.12), f'gill{n}') for s, n in zip(S, 'RL'))])
B.ice(tris=300, pad=.11, close=.22, voxel=.055, icicles=((-1.25, .0, .3), (-1.1, .12, .34), (-1.0, -.14, .26), (.55, .05, .3), (.8, -.03, .36), (1.0, .03, .34), (1.35, 0, .3)))
B.done([('handR', 'gripR', 2), ('handL', 'gripL', 2)])
