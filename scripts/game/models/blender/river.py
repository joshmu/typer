"""The river: an old gentleman of a wave, with a quiff that is about to break and a moustache of foam, lying across the road like a cat in a doorway.
It is wet through by nature. Said to be dry, it sinks to a trickle in a cracked bed (see cast.ts).
Rebuild: scripts/game/models/build.sh river"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; from kit_e import *
fresh(); random.seed(5)
WATER, DEEP, PALE, FOAM, MUD, GRASS, REED, STONE, INK, GUM, TONGUE = lin(0x4f9a97), lin(0x1f5560), lin(0x93c9b8), lin(0xf3ecd8), lin(0x7a5a3e), lin(0x7d8a3e), lin(0x6a4630), lin(0xb7a487), lin(0x171210), lin(0x5a1f26), lin(0xb0484a)
# ---- the lie of it: far away behind the road it rears up, at the road it is flat, and its tail lolls out towards the reader
mid = lambda y: .30 * math.sin(y * 1.15 + .5) + .10 * step(-1.2, -2.8, y)
half = lambda y: mix(1.02, .16, step(-1.35, -2.95, y)) * mix(1., .86, step(.8, 2.2, y))
F = V((-.62, -.785, 0)).normalized(); SIDE = V((.785, -.62, 0)).normalized()                       # which way the wave looks, and its other side
B0 = V((mid(1.75) + .12, 1.80, 0))                                                                    # the foot of the wave
col = lambda f, z: B0 + F * f + V((0, 0, z))
WAVE = [(*col(-.10, .0), 1.02, .62), (*col(-.20, .40), .86, .56), (*col(-.24, .85), .74, .50), (*col(-.16, 1.30), .66, .44), (*col(.00, 1.76), .64, .35), (*col(.36, 2.13), .62, .25), (*col(.80, 2.22), .50, .17), (*col(1.12, 2.02), .30, .11), (*col(1.22, 1.68), .06, .05)]
stem = Line(WAVE); at = lambda z: next(stem.at(stem.d[i]) for i, p in enumerate(stem.p) if p.z >= z)
FACE = 1.10; EYE = {s: at(FACE) + F * .41 + SIDE * (-.255 * s) + V((0, 0, .06)) for s in S}
E = Eyes(EYE, {s: (F + SIDE * (-.26 * s) + V((0, 0, .02))).normalized() for s in S}, .185, white=0xf6efd9, iris=0xb07a2c, lid=WATER.lerp(DEEP, .45), under=WATER.lerp(DEEP, .2), upper=-26, lower=50, pupil=.44, slit=1.15, roll=12)
d0 = lambda z: next(stem.d[i] for i, p in enumerate(stem.p) if p.z >= z); q0, q1, q2 = d0(1.42), d0(1.95), stem.d[-1] - .42
MOUTH = at(.70) + F * .50
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .02), None), level=('body', (mid(0), 0, .04), None), flow0=('level', (mid(1.), 1., .1), None), flow1=('level', (mid(0), 0, .1), None), flow2=('level', (mid(-1), -1., .1), None), tail0=('level', (mid(-1.7), -1.7, .1), (mid(-2.3), -2.3, .1)), tail1=('tail0', (mid(-2.3), -2.3, .1), (mid(-2.9), -2.9, .1)),
	swell=('level', B0 + V((0, 0, .1)), None), neck=('swell', at(.50), None), head=('neck', at(.92), None), quiff0=('head', stem.at(q0), None), quiff1=('quiff0', stem.at(q1), None), quiff2=('quiff1', stem.at(q2), None), mouth=('head', MOUTH, None), jaw=('head', MOUTH + V((0, 0, -.02)), None), fangs=('head', MOUTH + V((0, 0, .10)), None), tongue=('jaw', MOUTH - F * .10, None), cap=('quiff0', stem.at(q0 + .22) + V((0, 0, .22)), None), bow=('neck', at(.32) + F * .60, None))
for s, n in zip(S, 'RL'): bones[f'tache{n}'] = ('head', MOUTH + V((0, 0, .10)) + F * .06 + SIDE * .04 * s, None)
for i in range(4): bones[f'raft{i}'] = ('level', (mid(.9 - i * .8) + (-.35, .3, -.1, .25)[i], .9 - i * .8, .30), None)
rig = Rig(bones | E.bones('head')); flesh = []; face = []

# ---- the water: one skin from the tip of the tail to the tip of the quiff
YS = [2.35, 1.9, 1.3, .7, .1, -.5, -1.1, -1.7, -2.25, -2.75, -3.05]
COLS = 19
def stream(f=0., n=28, m=COLS, amp=.022, top=.255):
	"""A long shallow loaf of water. Its columns wander down its length together, so that what is painted on them looks like current."""
	rows = []
	for i in range(n + 1):
		y = mix(2.45, -3.12, i / n); w = half(y) - .03 + f; e = math.sqrt(clamp((y + 3.16) / .5)) * math.sqrt(clamp((2.6 - y) / .5)); hi = mix(top, .16, step(-1.7, -2.9, y)) * e; r = []
		for j in range(m): u = -math.cos(math.pi * j / (m - 1)); u = mix(u, 2 * j / (m - 1) - 1, .45); u += (1 - u * u) * .10 * math.sin(y * 1.9 + j * .5); r.append((mid(y) + w * u * e ** .5, y, .02 + (hi + f) * (1 - abs(u) ** 3.4) ** .6 + amp * (1 - u * u) * math.sin(y * 7.5 + 2.2 * math.sin(j * 1.9)) * e))
		rows.append(r + [(mid(y) + w * .9 * e, y, 0), (mid(y) - w * .9 * e, y, 0)])
	return sweep(rows, closed=True)
def wave(f=0., seg=22, n=6): return tube([(*p[:3], p[3] + f, p[4] + f) for p in WAVE], seg=seg, n=n, side=SIDE, power=.9)
def horns(f=0.):
	"""The quiff breaks into three, like the hand of a wave in an old print."""
	out = []
	for a, d, dn, L in ((-.62, -.12, .46, .10), (-.33, .30, .50, .06), (.33, .30, .46, .06), (.62, -.12, .40, .10)):
		p = stem.at(q1 + d) + SIDE * a * .86; out.append(tube([(*(p - F * .28 + V((0, 0, .02))), .20 + f, .15 + f), (*(p + F * .10 + SIDE * a * .10), .17 + f, .12 + f), (*(p + F * (.24 + L) + SIDE * a * .16 - V((0, 0, dn * .42))), .11 + f, .08 + f), (*(p + F * (.20 + L) + SIDE * a * .10 - V((0, 0, dn))), .03 + f, .03 + f)], side=SIDE, seg=10, n=4))
	return out
skirt = lambda: [ball(B0 + F * .25 + V((0, 0, .08)), (.98, .82, .32)), ball(B0 - F * .50 + V((0, 0, .10)), (.82, .66, .34))]
sockets = lambda: [ball(EYE[s] - F * .07 + V((0, 0, .02)), (.25, .25, .25)) for s in S]
brow = tube([(*(at(FACE + .27) + F * .34 + SIDE * a + V((0, 0, b))), .11, .085) for a, b in ((-.50, -.06), (-.22, .03), (0, -.02), (.22, .03), (.50, -.06))], seg=10, side=(0, 0, 1)); nose = ball(at(.90) + F * .49, (.115, .115, .13))
skin = clay('skin', [wave(), *horns(), *skirt(), *sockets(), brow, nose], voxel=.034, fillet=5, tris=2400, soft=2, keep=lambda p: step(.5, .9, p.z) * .4)
crest = lambda p: stem.near(p)[0]
def wet(p, n):
	t, off = stem.near(p); on = p.z > .42; w = noise.noise(p * 2.6)
	if on:
		a = math.atan2((p - B0).dot(SIDE), .5); run = math.sin(a * 13 + p.z * 2.2 + w * 2.5); c = WATER.lerp(DEEP, .55 * step(1.3, .3, p.z)).lerp(PALE, step(.35, .95, run) * .42).lerp(DEEP, step(-.45, -.95, run) * .35)
		inner = step(.2, .8, n.dot((-V((0, 0, 1)) * .8 + F * .2).normalized())) * step(q0, q1, t); c = c.lerp(PALE, inner * .5); lip = step(q1 + .10, q1 + .42, t + w * .22) * step(-.7, .1, n.z + .3); return c.lerp(FOAM, max(lip, step(q2 - .10, q2 + .08, t), step(.46, .56, abs((p - B0).dot(SIDE))) * step(q1 - .25, q1, t)))
	return WATER.lerp(DEEP, .35 + w * .3).lerp(FOAM, step(.0, .22, noise.noise(p * 5.5) + (.24 - p.z) * 1.1) * .85)                                      # froth where it stands in its own water
LANES = [.9, .15, .55, .0, .75, .1, .35, .95, .2, .0, .65, .25, .0, .85, .1, .5, .05, .7, .9]
def current(o):
	paint(o, WATER); d = o.data.color_attributes['Col'].data; n = COLS + 2
	for v in o.data.vertices:
		p = v.co; u = (p.x - mid(p.y)) / max(.1, half(p.y)); j = u * 9 + 9 - (1 - u * u) * .9 * math.sin(p.y * 1.9 + 4.5); k = LANES[int(clamp(round(j), 0, 18))]; k *= step(-.25, .35, noise.noise(V((j * .9, p.y * .75, 2)))) ; c = WATER.lerp(DEEP, .62 * step(1., .15, abs(u))).lerp(PALE, k * .85); edge = step(.82, .97, abs(u) + .12 * noise.noise(V((p.y * 3.4, u, 0)))); d[v.index].color = (*c.lerp(FOAM, max(edge * .8, step(-2.75, -3.05, p.y))), 1)
water = stream(); current(water); mark(water, 'skin', .06)
stand(skin); paint(skin, wet); mark(skin, 'skin', lambda p: .22 * step(q1, q2, crest(p)) * step(1.5, 1.8, p.z) + .10 * step(.35, .2, p.z))
bed_w = lambda p: (lambda y: {'level': .25, 'flow0': step(-.0, .9, y), 'flow1': 1 - abs(clamp(y, -1, 1)), 'flow2': step(0, -.9, y) * step(-2.1, -1.5, y), 'tail0': step(-1.5, -2.1, y) * step(-2.7, -2.15, y), 'tail1': step(-2.15, -2.7, y) * 1.3})(p.y)
wave_w = along(stem, [('swell', 0), ('neck', d0(.50)), ('head', d0(.92)), ('quiff0', q0), ('quiff1', q1), ('quiff2', q2)], .20)
def rear(p): return step(.12, .42, p.z) * step(.4, 1.0, p.y)
rig.weigh(skin, blend((bed_w, lambda p: 1 - rear(p)), (wave_w, rear))); flesh.append(skin); rig.weigh(water, bed_w); flesh.append(water)
def add(o, colour, bone, kind='skin', to=face, loose=0.): paint(o, colour); mark(o, kind, loose); rig.pin(o, bone); to.append(o); return o

# ---- the bed: two low banks with grass on them, stones, and mud that is only seen when the water has gone
def banks(n=20, wob=.05, ys=(1.62, -2.0), h=.23, grow=0.):
	rows = []
	for i in range(n + 1):
		y = mix(*ys, i / n); e = min(1, min(i, n - i) / 2.2) ** .6; m, w = mid(y), half(y); k = wob * math.sin(i * 2.3); l = wob * math.sin(i * 1.7 + 2); g = grow
		rows.append([(m + s * (w + a * e + b + (k if s < 0 else l) * .6), y, z * (.25 + .75 * e) + (g if z > .05 else 0)) for s, prof in ((-1, ((.42, 0, 0), (.33, 0, .11), (.17, 0, h), (.02, 0, h * .88), (-.10, 0, .05))), (1, ((-.10, 0, .05), (.02, 0, h * .88), (.17, 0, h), (.33, 0, .11), (.42, 0, 0)))) for a, b, z in prof])
	return rows
def crack(p, n):
	w = noise.noise(p * 4); u = abs(p.x - mid(p.y)) - half(p.y); g = step(-.02, .10, u + w * .05) * step(.03, .12, p.z); v = abs(noise.noise(p * 3.1 + V((5, 0, 0)))); return MUD.lerp(INK, .55 * step(.06, .0, v) * step(-.05, -.12, u)).lerp(GRASS.lerp(lin(0xa39a4a), clamp(.5 + w)), g)
bed = sweep(banks()); paint(bed, crack); mark(bed); rig.pin(bed, 'body'); flesh.append(bed)
plates = []
for i in range(9):
	for j in range(5):
		y = 1.25 - i * .36 + .16 * (j % 2) + random.uniform(-.04, .04); u = -.80 + j * .40 + random.uniform(-.03, .03); c = V((mid(y) + u * half(y), y, .062)); bm = bmesh.new(); q = [bm.verts.new(c + V((math.cos(a) * .185 * random.uniform(.85, 1.08), math.sin(a) * .185 * random.uniform(.85, 1.08), random.uniform(0, .02)))) for a in (math.tau * k / 6 + .2 for k in range(6))]; bm.faces.new(q); o = obj('mud', bm); hard(o)
		plates.append(add(o, MUD.lerp(STONE, random.uniform(.12, .4)), 'body', 'skin', flesh))
for i in range(13):
	s = S[i % 2]; y = 1.35 - i * .27 + random.uniform(-.06, .06)
	if abs(y) < .42: continue
	r = random.uniform(.07, .15); o = ball((mid(y) + s * (half(y) + random.uniform(-.02, .10)), y, .15 + r * .25), (r * 1.2, r, r * .8), (0, 0, random.uniform(0, 90)), 7, 4); add(o, STONE.lerp(MUD, random.uniform(0, .5)), 'body', 'skin', flesh)
def tuft(x, y, h, k=3):
	for i in range(k): a = random.uniform(-.5, .5); b = random.uniform(-.4, .4); add(lock((x + a * .1, y + b * .1, .14), (x + a * h * .9, y + b * h * .8, .16 + h * random.uniform(.75, 1.)), .042, .5, (0, 1, 0), .1 * a, 4, 2), lambda p, n: GRASS.lerp(lin(0xb6ad55), clamp((p.z - .15) / h)), 'body', 'cloth')
def rush(x, y, h, lean):
	top = V((x + lean, y + lean * .3, .15 + h)); add(tube([(x, y, .12, .022), (x + lean * .4, y, .15 + h * .6, .018), (*top, .012)], seg=5, n=1), GRASS, 'body', 'cloth'); add(tube([(*(top + V((0, 0, -.02))), .05), (*(top + V((lean * .15, 0, .24))), .045)], seg=7, n=1), REED, 'body', 'cloth')
for x, y, h in ((-1.30, 1.10, .42), (1.30, .95, .36), (-1.18, -1.05, .34), (.82, -1.55, .30), (1.52, .62, .22)): tuft(x, y, h)
for x, y, h, l in ((1.40, 1.25, 1.05, .10), (1.56, 1.05, .74, .14), (1.30, 1.42, .84, .02), (-1.10, -1.30, .52, -.10)): rush(x, y, h, l)

# ---- foam: a moustache, the tips of the quiff, and rafts that drift down the current
for s, n in zip(S, 'RL'):
	m = MOUTH + V((0, 0, .13)) + F * .05; w = lambda a, z, f=0.: m + SIDE * (a * s) + V((0, 0, z)) + F * f
	add(tube([(*w(.02, 0), .075, .08), (*w(.20, .02, .04), .115, .12), (*w(.40, -.09, .0), .10, .10), (*w(.56, -.24, -.10), .06, .06), (*w(.68, -.24, -.18), .022, .022)], seg=9, n=3, side=(0, 0, 1)), lambda p, q: FOAM.lerp(PALE, step(.0, -.8, q.z) * .6), f'tache{n}', 'cloth')
for i in range(4):
	c = V((mid(.9 - i * .8) + (-.35, .3, -.1, .25)[i], .9 - i * .8, .262))
	for a, b, L in ((0, 0, .30), (.13, .16, .20), (-.12, -.20, .17)): add(tube([(*(c + V((a - .05, b + L, -.012))), .008, .006), (*(c + V((a + .03, b + L * .3, 0))), .036, .020), (*(c + V((a + .02, b - L * .4, 0))), .042, .022), (*(c + V((a - .05, b - L, -.012))), .008, .006)], seg=6, n=1, tip=False), FOAM, f'raft{i}', 'cloth')

# ---- the mouth: under the moustache, hardly there until it opens
dm = lambda o: (o.data.transform(M.Translation(MOUTH) @ F.to_track_quat('X', 'Z').to_matrix().to_4x4()), o)[1]
add(dm(ball((0, 0, 0), (.085, .30, .20), seg=16, rings=8)), GUM, 'mouth', 'mouth'); add(dm(tube([(.05, -.30, -.10, .05), (.08, -.16, -.19, .062), (.09, 0, -.22, .066), (.08, .16, -.19, .062), (.05, .30, -.10, .05)], seg=8, n=2, side=(1, 0, 0))), WATER.lerp(PALE, .35), 'jaw', 'lid')
for i, y in enumerate((-.19, -.07, .07, .19)): add(dm(lock((.06, y, .06), (.09, y * .95, -.10 - .05 * (i in (0, 3))), .045, .8, (1, 0, 0), 0, 5, 2)), FOAM, 'fangs', 'horn')
add(dm(tube([(.0, 0, -.10, .13, .04), (.16, 0, -.13, .13, .045), (.34, .02, -.24, .10, .04), (.42, .03, -.42, .06, .03)], seg=8, n=2, side=(0, 1, 0))), TONGUE, 'tongue', 'mouth')
E.build(rig); face += E.parts
c0 = stem.at(q0 + .22) + V((0, 0, .26)) - F * .08 + SIDE * .26; cap = nightcap(c0, .42, (10, -8, 0), (1.25, -.9, -.1)); ties = bow(at(.32) + F * .60, .52, F)
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
soft = [*E.parts, *cap, *ties]; shy = [o for o in face if o.vertex_groups[0].name in ('mouth', 'fangs', 'tongue', 'jaw') or o.vertex_groups[0].name[:4] == 'raft']
census(flesh=flesh, face=face)
shade([o for o in [*flesh, *face] if o not in soft and o not in shy and o is not bed and o not in plates], hide=[*shy, *cap, *ties, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))]); shade([bed, *plates], hide=[skin, water, *shy, *soft]); shade([*soft, *shy], strength=.3, ground=False)

# ---- paper: pleats across the current, like a map folded too often, and the wave folded from one square
def pleats(m=13, top=.33, low=.09, n=5):
	"""Folded down its length, so that from above one side of each fold is light and the other dark."""
	rows = []
	for y in (2.1, 1.0, 0., -1.1, -2.1, -3.05): w = half(y) * 1.02; k = mix(1, .5, step(-1.8, -3, y)); rows.append([(mid(y) + w * (2 * j / (m - 1) - 1), y + .06 * (j % 2) * (y != 0), .03 if j in (0, m - 1) else (top if j % 2 else low) * k) for j in range(m)])
	return sweep(rows, flat=True)
fw = lambda f, tris: fold('fold', [wave(f, 10, 2), *horns(f), brow_(), *skirt()], tris, .045, 2, even=False)
brow_ = lambda: tube([(*(at(FACE + .27) + F * .34 + SIDE * a + V((0, 0, b))), .13, .09) for a, b in ((-.50, -.06), (0, .0), (.50, -.06))], seg=5, n=1, side=(0, 0, 1))
wp = stand(fw(.02, 300)); pl = pleats(); bp = sweep(banks(7, 0, h=.24), flat=True)
for o in (wp, pl): borrow(o, skin); mark(o)
borrow(bp, bed); mark(bp); rig.follow(wp, skin, 1, only=lambda v, b: v.co.z > .2); rig.weigh(pl, bed_w); rig.pin(bp, 'body'); paper = [wp, pl, bp]; shade(paper, hide=[*flesh, *face], strength=.9)

# ---- iron: a corrugated roof laid in a gutter, and a wave of boiler plate
def sheet(n=12, m=33, amp=.05):
	rows = []
	for i in range(n + 1): y = mix(1.9, -3.05, i / n); w = half(y); k = mix(1, .55, step(-1.8, -3, y)); rows.append([(mid(y) + w * (2 * j / (m - 1) - 1), y, .02 if j in (0, m - 1) else (.245 + amp * math.sin(j * math.pi / 2)) * k) for j in range(m)])
	return sweep(rows)
wi = clay('iron', [wave(.01), *horns(.01), *skirt(), *(ball(EYE[s] - F * .09, (.24, .24, .24)) for s in S), tube([(*(at(FACE + .27) + F * .34 + SIDE * a + V((0, 0, b))), .12, .09) for a, b in ((-.50, -.06), (0, .0), (.50, -.06))], seg=8, n=2, side=(0, 0, 1))], voxel=.04, fillet=3, tris=620, relax=1)
stand(wi); any_ = lambda c: True; cut = lambda d: (stem.at(d), stem.way(d), any_)
iron = [plate(wi, [cut(d0(.42)), cut(d0(.80)), cut(q0 + .02), cut(q1 - .02), cut(q1 + .40), (B0, SIDE, lambda c: c.z < .75)], stud=.046, gap=.26, thick=.026, low=.30)]
hs = sheet(); paint(hs, PALE); mark(hs); gut = plate(sweep(banks(12, 0, h=.25)), [(V((0, y, 0)), V((0, 1, 0)), any_) for y in (.95, .0, -.95)], stud=.045, gap=.30, thick=.014, low=.12); iron += [hs, gut]
borrow(iron[0], skin); borrow(gut, bed); rig.follow(iron[0], skin, 1, only=lambda v, b: v.co.z > .2); rig.weigh(hs, bed_w); rig.pin(gut, 'body'); shade(iron, hide=[*flesh, *face, *paper])

tip3 = stem.at(q1 + .3); lump = freeze('ice', [wave(), *horns(), *skirt()], tris=190, pad=.13, close=.16, voxel=.07, icicles=[(tip3.x + x, tip3.y + y, L) for x, y, L in ((0, 0, .5), (-.25, -.1, .62), (.18, -.28, .44), (-.22, .22, .5))])
rows = []
for i in range(13):
	y = mix(1.35, -3.12, i / 12); w = half(y) + .05; k = .075 * (-1) ** i; t = mix(1, .5, step(-1.8, -3.1, y)); rows.append([(mid(y) + a * w, y + .13 * b, max(.01, z * t)) for a, b, z in ((-1.04, 0, .02), (-.98, 0, .25 - k * .4), (-.36, 1, .34 + k), (.30, -1, .33 - k), (.98, 0, .25 + k * .4), (1.04, 0, .02))])
floe = sweep(rows, closed=True, flat=True); mark(floe); rig.weigh(floe, bed_w); paint(floe, lin(0x9fd4e6))
paint(lump, lin(0x9fd4e6)); rig.weigh(lump, blend((bed_w, lambda p: 1 - rear(p)), (wave_w, rear)))
census(flesh=flesh, face=face, paper=paper, iron=iron)
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump, floe])): join(n, o, rig)
exec(open(os.path.join(HERE, 'river_acts.py')).read())
export('river')
