"""The bridge: a glum old hump of planks. The arch is its mouth, so it always looks sorry, until it is kind and the whole of it turns up into a smile.
The road goes over its back in every state. Weight on it is `root.userData.load`, 0 to 1: see cast.ts.
Rebuild: scripts/game/models/build.sh bridge"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; from kit_e import *
fresh(); random.seed(12)
WOOD, GREY, DARK, PALE, MOSS, TIP, ROPE, STONE, IRONC, INK, TONGUE, GLOW = lin(0xa67f52), lin(0x958064), lin(0x5a412d), lin(0xcdaa77), lin(0x73813a), lin(0xa9b04e), lin(0xdcc698), lin(0xab9a80), lin(0x3a3431), lin(0x171210), lin(0xa04a44), lin(0xf3c667)
LONG, HIGH, WIDE = 3.2, 1.22, .86                                                                       # half its length, height of its back, half its width
dk = lambda x: HIGH * math.cos(math.pi * clamp(x, -LONG, LONG) / (2 * LONG)) + .05
slope = lambda x: -HIGH * math.pi / (2 * LONG) * math.sin(math.pi * x / (2 * LONG))
MW = 1.42; lipz = lambda x: dk(x) - .30 - .36 * math.cos(math.pi * x / (2 * MW))                         # the lower lip: corners at +-MW
FX = -.26; NEAR = -WIDE - .10
E = Eyes({s: V((FX - .37 * s, NEAR - .02, dk(FX - .37 * s) + .01)) for s in S}, {s: V((-.16 - .16 * s, -1, .10)).normalized() for s in S}, .235, white=0xf3e6c4, iris=0x8a6a2e, lid=GREY.lerp(DARK, .35), under=WOOD.lerp(DARK, .3), upper=-20, lower=46, pupil=.42, slit=1.1, roll=13)
DX = [-2.7 + .9 * i for i in range(7)]; LX = [-1.05, -.52, 0, .52, 1.05]; LEG = {'A': (-1.72, -.74), 'B': (1.72, -.74), 'C': (-1.72, .74), 'D': (1.72, .74)}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .01), None))
for i, x in enumerate(DX): bones[f'd{i}'] = ('body', (x, 0, dk(x)), None)
for i, x in enumerate(LX): bones[f'l{i}'] = ('body', (x, 0, lipz(x)), None)
for k, (x, y) in LEG.items(): bones[f'leg{k}'] = ('body', (x * 1.10, y * 1.16, .02), None)
bones |= dict(face=('d3', (FX, NEAR, dk(FX)), None), nose=('face', (FX, NEAR - .04, dk(FX) - .15), None), tongue=('l2', (.42, -.60, lipz(.42) + .06), None), lamp=('d5', (1.55, .96, dk(1.55) + .86), None), cap=('face', (FX + .30, NEAR + .08, dk(FX) + .20), None), bow=('d4', (1.17, -1.02, dk(1.15) + .20), None))
for s, n in zip(S, 'RL'): bones[f'brow{n}'] = ('face', E.at[s] + V((0, -.06, .26)), None)
rig = Rig(bones | E.bones('face')); flesh = []; face = []
def share(xs, name):
	def fn(p):
		x = clamp(p.x, xs[0], xs[-1]); i = min(len(xs) - 2, max(0, int((x - xs[0]) / (xs[1] - xs[0])))); t = (x - xs[i]) / (xs[i + 1] - xs[i]); return {f'{name}{i}': 1 - t, f'{name}{i + 1}': t}
	return fn
ride_d, ride_l = share(DX, 'd'), share(LX, 'l')
def add(o, colour, w, kind='skin', to=flesh, loose=0.):
	"""`w` is a bone, or a weight function read at every point, or (function, place) to keep a board stiff."""
	paint(o, colour); mark(o, kind, loose); rig.pin(o, w) if isinstance(w, str) else rig.weigh(o, w) if callable(w) else rig.weigh(o, lambda p, q=w[0](V(w[1])): q); to.append(o); return o
def grain(base, seed=0.):
	return lambda p, n: base.lerp(DARK, .30 * step(.0, .45, noise.noise(V((p.x * 5 + seed, p.y * 1.2, p.z * 5 + seed * 3)))) + .25 * step(.2, -.7, n.z)).lerp(PALE, .30 * step(-.05, -.4, noise.noise(V((p.x * 4 + seed, p.y, seed)))))

# ---- the back: boards of every length, laid by somebody in a hurry
PL = []; x = -LONG + .10
while x < LONG - .05: w = random.uniform(.20, .27); PL.append((x + w / 2, w, random.uniform(-.09, .09), random.uniform(.0, .10), random.uniform(-3, 3), random.uniform(-2.5, 2.5))); x += w + .022
def plank(i, thick=.085, bevel=.014, grow=0.):
	x, w, dy, dl, yaw, rock = PL[i]; return block((x, dy, dk(x) - thick / 2), (w + grow, WIDE * 2 + dl * 2, thick), (rock, math.degrees(-math.atan(slope(x))), yaw), bevel=bevel)
SPLIT = len(PL) * 2 // 3
for i in range(len(PL)):
	c = GREY.lerp(WOOD, random.uniform(0, 1)).lerp(PALE if random.random() < .25 else DARK, random.uniform(0, .25)); add(plank(i), grain(c, i * 1.7), (ride_d, (PL[i][0], 0, 0)))
	if i % 3 == 0:
		for s in (-1, 1)[:1 + (i % 2)]: add(ball((PL[i][0], (WIDE - .12) * s + PL[i][2] * .3, dk(PL[i][0]) + .004), (.026, .026, .014), seg=6, rings=3), IRONC, (ride_d, (PL[i][0], 0, 0)), 'horn', face)
x = 1.02; add(block((x, .10, dk(x) + .03), (.62, .17, .05), (0, math.degrees(-math.atan(slope(x))), 24), bevel=.012), grain(PALE), (ride_d, (x, 0, 0)))  # mended once
# ---- the two long beams that carry them, and the bent timber under each that makes the mouth
def beam(y, top, deep, wide, x0, x1, n=22, f=0., taper=.35):
	rows = []
	for i in range(n + 1):
		x = mix(x0, x1, i / n); e = mix(1, taper, step(.80, 1, abs(2 * i / n - 1))); z = top(x); wob = .012 * math.sin(i * 2.1 + y); rows.append([(x, y + (wide + f) * a + wob, max(.0, z + b)) for a, b in ((-.5, -.02 + f), (.5, -.02 + f), (.5, -deep * e - f), (-.5, -deep * e - f))])
	return sweep(rows, closed=True, flat=True)
under = lambda x: dk(x) - .085
for s in S: add(beam(s * (WIDE - .02), under, .235, .15, -LONG + .02, LONG - .02), grain(WOOD.lerp(DARK, .22), s * 4.), ride_d)
for s in S: add(beam(s * (WIDE - .05), lipz, .17, .17, -MW - .12, MW + .12, n=16, taper=.6), grain(WOOD.lerp(PALE, .35), s * 9.), ride_l)
for x in (-1.0, 0., 1.0): add(block((x, 0, lipz(x) - .09), (.12, 1.55, .10)), grain(DARK.lerp(WOOD, .3), x), (ride_l, (x, 0, 0)))
rows = [[(x, -WIDE + .10, under(x) - .10), (x, -WIDE + .10, lipz(x) - .06)] for x in (mix(-MW - .05, MW + .05, i / 14) for i in range(15))]; bk = sweep(rows)  # it is dark in there
add(bk, lin(0x35141a), lambda p: ride_d(p) if p.z > lipz(p.x) + .04 or abs(p.x) > MW - .02 else ride_l(p), 'mouth', face)
# teeth: struts that no longer reach. One is missing, one was never straight
for s in S[1:]:
	for i, x in enumerate((-1.02, -.74, -.46, -.18, .38, .68, .98)):
		h = .17 + .05 * math.sin(i * 2.7) + .05 * math.cos(math.pi * x / 2.8); add(block((x, s * (WIDE - .02), under(x) - .20 - h / 2), (.17, .085, h), (0, 6 * math.sin(i * 1.9), 0), taper=-.12, bevel=.012 if s < 0 else 0), lambda p, n: lin(0xf4ead0), (ride_d, (x, 0, 0)), 'horn', face)
	for i, x in enumerate((-.62, -.30, .14, .52, .84)): h = .10 + .035 * math.sin(i * 3.1); add(block((x, s * (WIDE - .05), lipz(x) + h / 2 - .02), (.15, .08, h), (0, -5 * math.sin(i * 2.3), 0), taper=.15), lambda p, n: lin(0xeadcb8), (ride_l, (x, 0, 0)), 'horn', face)
# ---- four legs in boots, and stones where it is planted
for k, (x, y) in LEG.items():
	sx, sy = math.copysign(1, x), math.copysign(1, y); h = under(x) - .02
	add(tube([(x * .97, y, h, .105), (x * 1.02, y * 1.05, h * .58, .085), (x * 1.055, y * 1.10, h * .52, .115), (x * 1.08, y * 1.13, h * .40, .09), (x * 1.10, y * 1.16, .10, .10)], seg=8, n=2, side=(0, 1, 0)), grain(WOOD.lerp(DARK, .30), x + y), f'leg{k}'); add(tube([(x * 1.10 + sx * .06, y * 1.16, .09, .13, .10), (x * 1.10 - .10, y * 1.17, .08, .13, .09), (x * 1.10 - .24, y * 1.19, .06, .09, .06)], seg=9, n=2, side=(0, 1, 0)), lambda p, n: DARK.lerp(INK, .35), f'leg{k}')
for i in range(12):
	sx = S[i % 2]; sy = S[i // 2 % 2]; r = random.uniform(.11, .20); x = sx * random.uniform(2.55, 3.15); y = sy * (WIDE + random.uniform(.10, .26)); add(stand(ball((x, y, r * .40), (r * 1.25, r, r * .80), (0, 0, random.uniform(0, 90)), 7, 4)), STONE.lerp(DARK, random.uniform(0, .35)), 'body')
def tuft(x, y, z, h, w, k=3, kind='cloth'):
	for i in range(k): a = random.uniform(-.5, .5); add(lock((x + a * .10, y, z - .02), (x + a * h * 1.1, y - .05 * h, z + h * random.uniform(.7, 1.)), .035, .5, (0, 1, 0), .1 * a, 4, 2), lambda p, n: MOSS.lerp(TIP, clamp((p.z - z) / h)), w, kind, face)
for x, y, h in ((-2.9, -1.12, .30), (2.75, -1.18, .34), (2.95, 1.1, .3), (-2.6, 1.12, .32), (2.3, -1.05, .22)): tuft(x, y, .05, h, 'body', 4)
for x, y in ((1.9, -.93), (-1.95, -.93), (2.25, .92)): add(ball((x, y, dk(x) - .10), (.20, .07, .09), seg=8, rings=5), lambda p, n: MOSS.lerp(TIP, step(.2, .9, n.z) * .5), (ride_d, (x, 0, 0)))
# ---- posts and a rope: low on the reader's side, where the letters go by
def rail(s, h, xs, f=0., seg=5, to=None, w=.105, soft=.012, kind='skin'):
	to = flesh if to is None else to; tops = []
	for i, x in enumerate(xs):
		l = 5 * math.sin(i * 2.4 + s); z = dk(x); y = s * (WIDE + .09); add(block((x + math.sin(math.radians(l)) * h * .4, y, z + h / 2 - .16), (w, w, h + .32), (0, l, 0), taper=.12, bevel=soft if s < 0 else 0), grain(WOOD.lerp(GREY, .5), i * 3.3 + s), (ride_d, (x, 0, 0)), kind, to); tops.append(V((x + math.sin(math.radians(l)) * h * .85, y, z + h * .84)))
	for a, b in zip(tops, tops[1:]): add(tube([(*a, .026 + f), (*(a.lerp(b, .5) - V((0, 0, .13))), .026 + f), (*b, .026 + f)], seg=seg, n=2, tip=False), ROPE, ride_d, 'cloth' if to is flesh else kind, face if to is flesh else to)
	for t in tops:
		if to is flesh: add(tube([(*(t - V((0, 0, .035))), .078), (*(t + V((0, 0, .035))), .078)], seg=6, n=1, tip=False, side=(1, 0, 0)), ROPE, (ride_d, t), 'cloth', face)
rail(-1, .30, (-2.55, -1.55, 1.15, 2.05, 2.75)); rail(1, .74, (-2.6, -1.55, -.5, .55, 1.55, 2.6))
lx, ly, lz = 1.55 + .10, .96, dk(1.55) + .80; add(tube([(lx - .10, ly - .02, lz - .06, .020), (lx + .05, ly - .20, lz + .03, .018), (lx + .06, ly - .26, lz - .06, .014)], seg=5, n=2), IRONC, (ride_d, (1.55, 0, 0)), 'horn', face)
c = V((lx + .06, ly - .26, lz - .20)); add(tube([(*(c + V((0, 0, -.10))), .075), (*c, .088), (*(c + V((0, 0, .08))), .055)], seg=7, n=1, tip=False, side=(1, 0, 0)), GLOW, 'lamp', 'lamp', face); add(tube([(*(c + V((0, 0, .06))), .10), (*(c + V((0, 0, .15))), .03)], seg=7, n=1, tip=False, side=(1, 0, 0)), IRONC, 'lamp', 'horn', face); add(tube([(*(c + V((0, 0, -.13))), .085), (*(c + V((0, 0, -.095))), .085)], seg=7, n=1, tip=False, side=(1, 0, 0)), IRONC, 'lamp', 'horn', face)

# ---- a face: moss for eyebrows, a bolt for a nose, and a loose board for a tongue
for s, n in zip(S, 'RL'):
	e = E.at[s] + V((0, -.05, .25))
	for i in range(6): a = (i - 2.5) / 2.5; b = e + V((a * .25, 0, .02 - .07 * a * a)); add(lock(b - V((0, -.05, .03)), b + V((a * .12 - .07 * s, -.10, .10 + .05 * math.sin(i * 2.6))), .082, .7, (0, -1, .6), .1, 5, 3), lambda p, q: MOSS.lerp(TIP, clamp((p.z - e.z + .02) / .13) * .8), f'brow{n}', 'cloth', face)
	for i in range(8):
		a0, a1 = math.tau * i / 8 + .05, math.tau * (i + 1) / 8 - .05; c = E.at[s]; q = lambda r, a, y: (c.x + math.cos(a) * r, c.y + y, c.z + math.sin(a) * r)
		o = sweep([[q(.205, a, .13), q(.30, a, .15), q(.29, a, .03), q(.222, a, .02)] for a in (a0, (a0 + a1) / 2, a1)], closed=True, flat=True); add(o, WOOD.lerp(PALE if i % 2 else DARK, .3), 'face')
nz = V((FX, NEAR - .02, dk(FX) - .17)); add(tube([(nz.x, nz.y + .10, nz.z, .085), (nz.x, nz.y - .06, nz.z, .085)], seg=8, n=1, side=(1, 0, 0), tip=False), IRONC, 'nose', 'horn', face); add(ball(nz + V((0, -.08, 0)), (.135, .10, .125), seg=10, rings=6), lambda p, n: WOOD.lerp(PALE, step(-.2, .8, n.z) * .6), 'nose', 'lid', face)
t = V((.42, -.60, lipz(.42) + .06)); add(tube([(t.x, t.y + .15, t.z, .17, .035), (t.x, t.y - .30, t.z - .02, .17, .035), (t.x, t.y - .44, t.z - .20, .16, .035), (t.x + .02, t.y - .46, t.z - .46, .12, .03)], seg=8, n=2, side=(1, 0, 0)), TONGUE, 'tongue', 'mouth', face)
E.build(rig); face += E.parts
cap = nightcap((FX + .30, NEAR + .12, dk(FX) + .20), .27, (14, 10, 0), (1.3, -.5, .15)); ties = bow((1.17, -1.04, dk(1.15) + .20), .46, (0, -1, .1))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
soft = [*E.parts, *cap, *ties]; shy = [o for o in face if o.vertex_groups[0].name == 'tongue']
census(flesh=flesh, face=face)
shade([o for o in [*flesh, *face] if o not in soft and o not in shy], hide=[*shy, *cap, *ties, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))], distance=.6, samples=24); shade([*soft, *shy], strength=.3, ground=False)

# ---- paper: one strip pleated into steps, on legs made of folded card
CARD = lin(0xefe2c8); paper = []; n = 17; rows = []
for i in range(n + 1): x = mix(-LONG, LONG, i / n); rows.append([(x, y, dk(x) - (.10 if i % 2 else 0)) for y in (-WIDE - .04, 0., WIDE + .04)])
add(sweep(rows, flat=True), CARD, ride_d, 'skin', paper)
for s in S:
	rows = [[(x, s * WIDE, dk(x) - .06), (x, s * (WIDE + .02), max(.0, dk(x) - .34 * mix(1, .3, step(.8, 1, abs(x) / LONG))))] for x in (mix(-LONG, LONG, i / 10) for i in range(11))]; add(sweep(rows, flat=True), CARD, ride_d, 'skin', paper); rows = [[(x, s * WIDE, lipz(x)), (x, s * (WIDE - .05), lipz(x) - .19)] for x in (mix(-MW - .1, MW + .1, i / 7) for i in range(8))]; add(sweep(rows, flat=True), CARD, ride_l, 'skin', paper)
for k, (x, y) in LEG.items(): add(tube([(x * .97, y, under(x), .12), (x * 1.10, y * 1.16, .0, .13)], seg=4, n=1, tip=False, side=(1, 1, 0)), CARD, f'leg{k}', 'skin', paper)
rail(-1, .30, (-2.55, -1.55, 1.15, 2.05, 2.75), .012, 3, paper, .13, 0); rail(1, .74, (-2.6, -1.55, -.5, .55, 1.55, 2.6), .012, 3, paper, .13, 0)
for o in paper:
	if len(o.data.polygons) > 30 and o not in paper[:5]: modify(o, 'DECIMATE', ratio=.5)
shade(paper, hide=[*flesh, *face], strength=.9, distance=.6, samples=24)
# ---- iron: a girder bridge. Chequer plate, a riveted web, and tie rods where the rope was
iron = []; any_ = lambda c: True; n = 20
def web(top, bot, y, x0, x1, n): return sweep([[(x, y - .05, top(x)), (x, y + .05, top(x)), (x, y + .05, bot(x)), (x, y - .05, bot(x))] for x in (mix(x0, x1, i / n) for i in range(n + 1))], closed=True)
def smith(o, w, cuts, **k): r = plate(o, cuts, **k); add(r, STONE, w, 'skin', []); e = r; iron.append(r); return r
pan = sweep([[(x, -WIDE - .02, dk(x) - .02), (x, WIDE + .02, dk(x) - .02), (x, WIDE + .02, max(0, dk(x) - .10)), (x, -WIDE - .02, max(0, dk(x) - .10))] for x in (mix(-LONG + .02, LONG - .02, i / n) for i in range(n + 1))], closed=True)
def forged(o, w, cuts, **k):
	r = plate(o, cuts, **k); kind = [tuple(a.vector) for a in r.data.attributes['_KIND'].data]; paint(r, STONE); rig.weigh(r, w); iron.append(r); return r
bm = bmesh.new(); bm.from_mesh(pan.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(pan.data); bm.free(); forged(pan, ride_d, [(V((x, 0, 0)), V((1, 0, 0)), any_) for x in (-2.2, -1.1, 0, 1.1, 2.2)], stud=.040, gap=.24, thick=.012, low=.08)
for s in S:
	for top, bot, x0, x1, w, m in ((lambda x: dk(x) - .06, lambda x: max(0, dk(x) - .36), -LONG + .02, LONG - .02, ride_d, 14), (lipz, lambda x: lipz(x) - .17, -MW - .12, MW + .12, ride_l, 8)): forged(web(top, bot, s * (WIDE + (.02 if m == 14 else -.03)), x0, x1, m), w, [(V((x, 0, 0)), V((1, 0, 0)), any_) for x in ((-1.6, 0, 1.6) if m == 14 else (0,))] if s < 0 else [], stud=.034, gap=.24, thick=.010, low=.08 if s < 0 else 9)
	for x in (-2.55, -1.55, 1.15, 2.05, 2.75) if s < 0 else (-2.6, -1.55, -.5, .55, 1.55, 2.6): h = .30 if s < 0 else .74; add(tube([(x, s * (WIDE + .09), dk(x) - .2, .05), (x, s * (WIDE + .09), dk(x) + h, .045)], seg=6, n=1, side=(1, 0, 0), tip=False), STONE, (ride_d, (x, 0, 0)), 'skin', iron); add(ball((x, s * (WIDE + .09), dk(x) + h), .075, seg=7, rings=4), STONE, (ride_d, (x, 0, 0)), 'skin', iron)
	xs = [(-2.55, -1.55), (1.15, 2.05), (2.05, 2.75)] if s < 0 else [(-2.6, -1.55), (-1.55, -.5), (-.5, .55), (.55, 1.55), (1.55, 2.6)]
	for a, b in xs: h = (.30 if s < 0 else .74) * .9; add(tube([(a, s * (WIDE + .09), dk(a) + h, .026), ((a + b) / 2, s * (WIDE + .09), dk((a + b) / 2) + h * .98, .026), (b, s * (WIDE + .09), dk(b) + h, .026)], seg=5, n=1, tip=False), STONE, ride_d, 'skin', iron)
for k, (x, y) in LEG.items(): add(tube([(x * .97, y, under(x), .10), (x * 1.04, y * 1.08, .42, .10), (x * 1.10, y * 1.16, .10, .10)], seg=8, n=1, side=(0, 1, 0), tip=False), STONE, f'leg{k}', 'skin', iron); add(tube([(x * 1.10, y * 1.16, .12, .19), (x * 1.10, y * 1.16, .0, .22)], seg=8, n=1, side=(1, 0, 0), tip=False), STONE, f'leg{k}', 'skin', iron)
for s in S: add(tube([(E.at[s].x, NEAR + .16, E.at[s].z, .29), (E.at[s].x, NEAR + .02, E.at[s].z, .275)], seg=12, n=1, side=(1, 0, 0), tip=False), STONE, 'face', 'skin', iron)
shade(iron, hide=[*flesh, *face, *paper], distance=.6, samples=24)

slab = sweep([[(x, -WIDE - .05, dk(x) - .02), (x, WIDE + .05, dk(x) - .02), (x, WIDE + .05, max(0, dk(x) - .42)), (x, -WIDE - .05, max(0, dk(x) - .42))] for x in (mix(-LONG, LONG, i / 14) for i in range(15))], closed=True)
under_ = [(x, s * (WIDE - .02), L) for s in (-1, 1) for x, L in ((-1.15, .30), (-.85, .52), (-.55, .38), (-.15, .62), (.25, .44), (.62, .58), (.95, .34))]
lump = freeze('ice', [slab, *(tube([(x * .97, y, under(x), .16), (x * 1.1, y * 1.16, .05, .20)], seg=8, n=1) for x, y in LEG.values()), *(ball(E.at[s], .22) for s in S)], tris=230, pad=.09, close=.05, voxel=.07, icicles=[(x, y, L) for x, y, L in under_])
paint(lump, lin(0x9fd4e6)); rig.weigh(lump, ride_d)
census(flesh=flesh, face=face, paper=paper, iron=iron)
for nn, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(nn, o, rig)
exec(open(os.path.join(HERE, 'bridge_acts.py')).read())
export('bridge')
