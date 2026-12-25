"""The snail: a helter-skelter with a lodger. Somebody has already had a bite out of the roof.
Rebuild: scripts/game/models/build.sh snail"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_a import *
fresh(); random.seed(23)
FLESH, DARK, PALE, SOLE, SHELL, BAND, RIM, GUM, BONE, INK, MOSS = lin(0x877085), lin(0x4d3d51), lin(0xb79fa6), lin(0xe3cdb0), lin(0xeedcb2), lin(0x6b3a2c), lin(0xf6ead0), lin(0x6d3236), lin(0xf0e6d0), lin(0x1d1412), lin(0x7d8a3e)

K = {s: [V((-.98, .13 * s, .62)), V((-1.03, .23 * s, 1.10)), V((-1.15, .32 * s, 1.60))] for s in S}   # the stalks
E = Eyes({s: K[s][2] for s in S}, {s: V((-.92, .28 * s, -.04)).normalized() for s in S}, .165, iris=0xb98a35, lid=FLESH.lerp(DARK, .35), under=FLESH.lerp(PALE, .2), upper=-34, pupil=.42, roll=10)
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.1, 0, .05), None), chest=('body', (-.10, 0, .26), (-.55, 0, .32)), neck=('chest', (-.55, 0, .32), (-.90, 0, .46)), head=('neck', (-.90, 0, .46), (-1.25, 0, .46)), jaw=('head', (-1.02, 0, .30), (-1.30, 0, .26)), tongue=('jaw', (-1.08, 0, .31), None), mid=('body', (-.10, 0, .20), (.45, 0, .18)), tail0=('body', (.45, 0, .16), (.90, 0, .12)), tail1=('tail0', (.90, 0, .12), (1.45, 0, .06)), shell=('body', (.18, 0, .42), None), cap=('shell', (.36, -.10, 2.10), None), bow=('neck', (-1.0, -.24, .36), None))
for s, n in zip(S, 'RL'): bones |= {f'stalk0{n}': ('head', K[s][0], K[s][1]), f'stalk1{n}': (f'stalk0{n}', K[s][1], K[s][2]), f'horn{n}': ('head', (-1.22, .13 * s, .50), None)}
eyes = {k: (f'stalk1{k[-1]}' if p == 'head' else p, h, t) for k, (p, h, t) in E.bones('head').items()}
rig = Rig(bones | eyes); B = Beast('snail', rig, E)
def stalky(s, n):
	"""How a stalk bends: at the root, and once half way up."""
	def f(p): t = (p.z - .60) / 1.0; return {'head': step(.16, .0, t), f'stalk0{n}': step(.0, .16, t) * step(.68, .38, t), f'stalk1{n}': step(.38, .68, t)}
	return f

# ---- one long foot, with a neck at one end of it
def foot(f=0.): return [tube([(-1.16, 0, .06, .16 + f, .05), (-.80, 0, .07, .33 + f, .06), (-.10, 0, .07, .42 + f, .065), (.55, 0, .065, .36 + f, .06), (1.10, 0, .055, .17 + f, .05), (1.50, 0, .04, .04 + f, .03)], seg=18), tube([(-.96, 0, .36, .20 + f, .24 + f), (-.58, 0, .30, .25 + f, .25 + f), (.0, 0, .28, .30 + f, .24 + f), (.58, 0, .20, .24 + f, .16 + f), (1.05, 0, .11, .12 + f, .07 + f), (1.40, 0, .06, .04, .03)], seg=16)]
def skull(f=0.): return [ball((-1.00, 0, .49), (.27 + f, .27 + f, .24 + f)), ball((-1.16, 0, .46), (.17, .22, .15)), *(ball((-1.02, .14 * s, .62), (.12, .11, .10)) for s in S)]
def chin(f=0.): return [tube([(-1.02, 0, .28, .20 + f, .075 + f), (-1.20, 0, .275, .195 + f, .07 + f), (-1.31, 0, .285, .13 + f, .055 + f)])]
def stalk(s, f=0., seg=9, n=3): a, b, c = K[s]; return tube([(*(a - V((-.02, 0, .10))), .100 + f, .100 + f), (*a.lerp(b, .3), .066 + f, .066 + f), (*b, .054 + f, .054 + f), (*c.lerp(b, .35), .060 + f, .060 + f), (*(c + V((.03, 0, -.08))), .090 + f, .090 + f)], seg=seg, n=n)
skin = clay('skin', [*foot(), *skull()], voxel=.018, fillet=12, tris=1500, soft=2, keep=lambda p: step(-.8, -1.05, p.x) * .35)
def coat(p, n):
	w = noise.noise(p * 7) * .06; c = FLESH.lerp(DARK, step(.25, .95, n.z + w) * .75).lerp(PALE, step(.30, .14, p.z + w) * .7)
	c = c.lerp(SOLE, step(.115, .085, p.z + w * .3)); return c.lerp(PALE, step(.60, .30, p.z + w) * step(-1.02, -1.2, p.x) * .6)
B.hide(skin, coat, ['chest', 'neck', 'head', 'mid', 'tail0', 'tail1'])
warts = 0
for i in range(46):   # pebbled, like the real thing, but only as many as can be seen from far off
	a = i * 2.4; x = -.95 + 1.9 * ((i * .618) % 1); y = .30 * math.sin(a); v = B.near((x, y, .50 - .30 * max(0, x)))
	if v.co.z < .16 or (abs(v.co.y) < .1 and -.6 < v.co.x < .8) or warts > 21: continue
	r = .030 + .018 * ((i * .37) % 1); o = ball(v.co, (r * 1.4, r * 1.1, r), seg=6, rings=4); paint(o, PALE if i % 3 else DARK); mark(o); rig.ride(o, B.body, v.co); B.flesh.append(o); warts += 1
stalks = []
for s, n in zip(S, 'RL'): stalks.append(B.bendy(stalk(s), lambda p, m: FLESH.lerp(DARK, step(.7, 1.3, p.z) * .55).lerp(PALE, step(-.1, -.7, m.x) * .35), stalky(s, n))); B.add(tube([(-1.17, .12 * s, .50, .05), (-1.31, .15 * s, .56, .036), (-1.42, .17 * s, .54, .042)], seg=7, n=2), lambda p, m: FLESH.lerp(PALE, .5), f'horn{n}', loose=.2)

# ---- the shell: a pipe wound round itself, growing as it goes, and leaning
C = V((.22, .0, 1.16)); LEAN = Euler((math.radians(-10), math.radians(9), 0)).to_matrix(); GROW = 2.35; D0, R0 = .56, .425
def at(t): k = GROW ** -t; a = math.radians(232) - math.tau * t; return C + LEAN @ V((math.cos(a) * D0 * k, -(1 - k) * .46, math.sin(a) * D0 * k)), R0 * k
def coil(f=0., per=11, turns=2.7, seg=14): return tube([(*at(i / per)[0], at(i / per)[1] * 1.06 + f, at(i / per)[1] + f) for i in range(int(turns * per) + 1)], seg=seg, n=1, side=tuple(LEAN @ V((0, 1, 0))))
BITES = [(C + LEAN @ V((math.cos(math.radians(a)) * (D0 + R0) * GROW ** -((232 - a) / 360) * 1.02, -(1 - GROW ** -((232 - a) / 360)) * .46 + y, math.sin(math.radians(a)) * (D0 + R0) * GROW ** -((232 - a) / 360) * 1.02)), q) for a, y, q in ((84, -.06, .13), (70, .0, .135), (56, -.04, .115), (72, .16, .13), (86, .14, .11))]
SPOTS = [(*at(i / 28), i / 28) for i in range(80)]
def grain(p, n):
	"""Cream, with a dark band round the outside and lines where it stopped growing for a winter."""
	c, r, t = min(SPOTS, key=lambda q: abs((p - q[0]).length / q[1] - 1) + (0 if (p - q[0]).length < q[1] * 1.12 else 9)); inv = LEAN.transposed(); a, b = inv @ (p - C), inv @ (c - C); rim = (math.hypot(a.x, a.z) - math.hypot(b.x, b.z)) / r
	if any((p - q).length < k * 1.06 for q, k in BITES): return RIM.lerp(BAND, .10)
	col = SHELL.lerp(BAND, .55 if int(t * 14 + .01) % 5 == 0 else .10 if int(t * 14 + .01) % 2 else 0).lerp(BAND, step(.28, .50, rim) * .92)
	return col.lerp(RIM, step(.10, .0, t)).lerp(BAND, step(-.55, -.8, rim) * .7)
house = coil(per=14, seg=16)
for q, k in BITES:
	b = ball(q, k, seg=10, rings=7); modify(house, 'BOOLEAN', operation='DIFFERENCE', object=b, solver='EXACT'); bpy.data.objects.remove(b)
bm = bmesh.new(); bm.from_mesh(house.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(house.data); bm.free(); house.data.materials.clear()
B.add(house, grain, 'shell')
lipc, lipr = at(-.015); o = tube([(*(lipc + LEAN @ (V((math.cos(b) * math.cos(math.radians(232)), math.sin(b), math.cos(b) * math.sin(math.radians(232)))) * lipr * 1.02)), .055) for b in (math.tau * i / 14 for i in range(15))], seg=6, n=1, side=tuple(LEAN @ V((-math.sin(math.radians(232)), 0, math.cos(math.radians(232))))), tip=False); B.add(o, RIM, 'shell')
p, r = at(.27); d = (p - C).normalized(); top = p + d * r * .98   # moss, and a sprig that has rooted in it
for i, (x, y, h) in enumerate(((-.06, .02, .16), (.03, -.08, .20), (.08, .06, .14))): B.add(lock(top + V((x, y, -.04)), top + V((x * 2.4 + .05, y * 1.6, h)), .035, .5, (0, 1, 0), .1, 4, 2), MOSS, 'shell', 'cloth')

# ---- the lunch end
B.add(tube([(-1.02, 0, .345, .20, .05), (-1.20, 0, .345, .185, .045), (-1.30, 0, .355, .11, .035)], seg=8, n=2), GUM, 'head', 'mouth')
B.add(clay('jaw', chin(), .016, 0, 200), lambda p, n: GUM if n.z > .75 else PALE, 'jaw')
B.add(tube([(-1.04, 0, .335, .12, .025), (-1.18, 0, .330, .11, .025), (-1.28, 0, .325, .06, .018)], seg=8, n=2), lin(0xc9655c), 'tongue', 'mouth')
for y in (-.045, .045): B.add(lock((-1.285, y, .365), (-1.31, y * 1.05, .255), .046, .55, (-1, 0, 0), 0, 5, 2), BONE, 'head', 'horn')
B.eyes(); B.wear(nightcap((.42, -.10, 2.03), .27, (0, 12, 0), (1.4, -.5, .1)), bow((-.98, -.29, .40), .40, (-.4, -.9, .15)))
B.shaded(stalks)

# ---- paper
sheet = fold('fold', [*foot(.01), *skull(.01)], 170, .024, 2, keep=lambda p: step(-.8, -1.05, p.x) * .3)
B.paper(sheet, pinned=[(fold('pshell', [coil(.02, 9, 2.2, 10)], 300, .03, 0, even=False), 'shell'), (fold('foldjaw', chin(.005), 34, .016, 0), 'jaw'), *((stalk(s, .016, 4, 1), stalky(s, n)) for s, n in zip(S, 'RL'))])

# ---- iron: a diving bell on a caterpillar track
hull = clay('iron', [*foot(.012), *skull(.012)], voxel=.02, fillet=3, tris=560, even=True, relax=1)
cuts = [(V((x, 0, 0)), V((1, 0, 0)), lambda c: c.z > .10) for x in (-.76, -.42, .62, .92)] + [(V((0, 0, .12)), V((0, 0, 1)), lambda c: True)]
dome = clay('ishell', [coil(.012)], voxel=.024, fillet=0, tris=1050, relax=1); ax = lambda a: LEAN @ V((-math.sin(math.radians(a)), 0, math.cos(math.radians(a))))
def half(a, inner=-1): u = LEAN @ V((math.cos(math.radians(a)), 0, math.sin(math.radians(a)))); return lambda c: (c - C).dot(u) > 0 and (c - C).length > inner
B.iron(plate(hull, cuts, stud=.026, gap=.15), pinned=[(plate(dome, [(C, ax(a), half(a)) for a in (20, 80, 140, 200, 270)], stud=.036, gap=.17), 'shell'), (plate(clay('ironjaw', chin(.008), .016, 0, 90, even=True), [], low=9), 'jaw'), *((plate(clay('istalk', [stalk(s, .008)], .014, 0, 110, relax=1), [(K[s][0].lerp(K[s][1], .55), V((0, 0, 1)), lambda c: True), (K[s][1].lerp(K[s][2], .35), V((0, 0, 1)), lambda c: True)], stud=.018, gap=.09), stalky(s, n)) for s, n in zip(S, 'RL'))])
B.ice(tris=250, pad=.10, close=.20, voxel=.05, icicles=((-1.15, .30, .4), (-1.12, -.32, .36), (-.5, .2, .3), (-.55, -.1, .34), (1.05, .05, .4), (.98, -.2, .3), (.9, .2, .34)))
B.done()
