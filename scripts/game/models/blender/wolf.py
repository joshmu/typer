"""The wolf: heavy lids, shifty eyes, never quite looking at you.
Rebuild: scripts/game/models/build.sh wolf"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
fresh(); random.seed(7)
FUR, DARK, PALE, CREAM, GUM, BONE, INK = lin(0x7d6d62), lin(0x322b2c), lin(0xb09b86), lin(0xe6d6b8), lin(0x7c3430), lin(0xf3ead6), lin(0x1d1714)

def warp(p):
	"""Drawn at natural size, then exaggerated: the head swells, the way a child remembers it."""
	c = V((-.72, 0, 1.40)); k = step(-.62, -.95, p.x) * step(.95, 1.15, p.z); return V(p) + (V(p) - c) * (.17 * k)
# ---- skeleton first: the shapes hang on it
E = Eyes({s: V((-1.13, .182 * s, 1.635)) for s in S}, {s: V((-.90, .42 * s, .06)).normalized() for s in S}, .122, iris=0xd0862a, lid=FUR.lerp(DARK, .38), under=FUR.lerp(DARK, .15), pupil=.40, roll=6)
FRONT = {s: [V((-.42, .23 * s, 1.06)), V((-.29, .25 * s, .64)), V((-.41, .26 * s, .24)), V((-.47, .27 * s, .08))] for s in S}
BACK = {s: [V((.70, .18 * s, 1.0)), V((.52, .23 * s, .68)), V((.84, .23 * s, .36)), V((.70, .24 * s, .08))] for s in S}
TAIL = [V(p) for p in ((.92, 0, 1.06), (1.22, 0, 1.0), (1.60, 0, .90), (2.02, 0, 1.0))]
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.2, 0, .95), None), hips=('body', (.15, 0, 1.08), (.86, 0, 1.0)), chest=('body', (.15, 0, 1.08), (-.45, 0, 1.18)), neck=('chest', (-.45, 0, 1.18), (-.86, 0, 1.42)), head=('neck', (-.86, 0, 1.42), (-1.2, 0, 1.5)), jaw=('head', (-.92, 0, 1.30), (-1.45, 0, 1.18)), fangs=('head', (-1.35, 0, 1.33), None), lowfangs=('jaw', (-1.32, 0, 1.235), None), tongue=('jaw', (-1.0, 0, 1.30), None), cap=('head', (-.86, 0, 1.80), None), bow=('neck', (-.90, 0, 1.02), None))
for s, n in zip(S, 'RL'):
	for k, leg, up in (('f', FRONT, 'chest'), ('b', BACK, 'hips')):
		p = leg[s]; bones |= {f'{k}up{n}': (up, p[0], p[1]), f'{k}low{n}': (f'{k}up{n}', p[1], p[2]), f'{k}paw{n}': (f'{k}low{n}', p[2], p[3]), f'{k}goal{n}': ('root', p[2], None)}
	bones[f'ear{n}'] = ('head', (-.83, .19 * s, 1.72), None)
bones |= E.bones('head')
for i in range(3): bones[f'tail{i}'] = (f'tail{i - 1}' if i else 'hips', TAIL[i], TAIL[i + 1])
rig = Rig({k: (p, warp(V(h)), t and warp(V(t))) for k, (p, h, t) in bones.items()})

# ---- the shapes. Drawn once, then poured four times: flesh, paper, iron, ice
def torso(f=0.):
	"""`f` fattens it for iron."""
	return [ball((-.26, 0, 1.08), (.50 + f, .37 + f, .47 + f)), ball((-.22, 0, 1.40), (.42, .26, .27)), tube([(-.1, 0, 1.08, .32 + f, .38 + f), (.36, 0, 1.12, .20 + f, .22 + f), (.72, 0, 1.03, .235 + f, .27 + f)]), tube([(-.35, 0, 1.25, .30, .35), (-.68, 0, 1.38, .28, .30), (-.92, 0, 1.5, .27, .26)])]
def skull(): return [ball((-.95, 0, 1.53), (.34, .345, .30)), tube([(-1.0, 0, 1.475, .24, .205), (-1.27, 0, 1.42, .165, .145), (-1.46, 0, 1.385, .135, .12), (-1.565, 0, 1.385, .115, .10)], power=.8)] + [q for s in S for q in (ball(E.at[s] + V((.09, -.01 * s, .0)), (.13, .11, .12)), ball((-.98, .22 * s, 1.40), (.2, .15, .15)))]
def legs(f=0.):
	out = []
	for s in S:
		for (a, b, c, d), A, B in ((FRONT[s], (.17, .22), (.105, .115)), (BACK[s], (.18, .25), (.115, .15))):
			out += [tube([(*a, *A), (*b, B[0] + f, B[1] + f), (*c, .074 + f, .078 + f), (*(d + V((0, 0, .04))), .086 + f, .085 + f)]), tube([(d.x + .06, d.y, .08, .096, .078), (d.x - .10, d.y, .07, .108, .068)]), *(ball((d.x - .145 + .028 * abs(j), d.y + j * .072, .054), (.08, .047, .053)) for j in (-1, 0, 1))]
	return out
def brush(): return [tube([(.82, 0, 1.06, .11, .11), (1.08, 0, 1.03, .12, .12), (1.36, 0, .94, .20, .19), (1.70, 0, .89, .235, .215), (1.98, 0, .97, .15, .14), (2.24, 0, 1.12, .03, .03)])]
def chin(): return [tube([(-.88, 0, 1.28, .2, .1), (-1.15, 0, 1.242, .145, .08), (-1.38, 0, 1.232, .105, .062), (-1.47, 0, 1.24, .085, .045)], power=.85)]
def ear(s, rows=5, seg=9):
	b = V((-.80, .19 * s, 1.64)); t = V((-.60 if s < 0 else -.54, (.34 if s < 0 else .43) * s, 2.16 if s < 0 else 2.05)); up = V((-.9, .35 * s, .1)); return lock(b, t, .205, .42, up, -.06, seg, rows), lock(b + up * .055 + V((0, 0, .07)), t + up * .035 + V((0, 0, -.12)), .125, .3, up, -.06, 7, 4)

skin = clay('skin', [*torso(), *skull(), *legs(), *brush()], voxel=.022, fillet=14, tris=3300, soft=2, keep=lambda p: max(step(-.7, -1.0, p.x) * .8, step(.2, .12, p.z) * .6))
def coat(p, n):
	w = noise.noise(p * 6) * .05; c = FUR.copy()
	c = c.lerp(DARK, step(.62, .90, n.z + w * 2) * step(.98, 1.14, p.z + w) * step(-1.08, -.86, p.x) * .95).lerp(PALE, step(.62, .15, n.z) * step(.62, .85, p.z) * step(-.5, -.1, p.x) * .75)                              # saddle
	c = c.lerp(PALE, step(.75, .55, p.z) * .35)
	c = c.lerp(CREAM, step(-.2, -.6, n.z + w) * step(.72, .85, p.z) * step(1.0, .8, p.x))                                               # belly
	c = c.lerp(CREAM, step(.15, .55, -n.x + w * 3) * step(-.45, -.6, p.x) * step(.74, .9, p.z) * step(1.36, 1.2, p.z))                  # bib
	if p.x < -.78 and p.z > 1.1: c = c.lerp(DARK, step(1.60, 1.72, p.z + (p.x + 1.1) * .3) * .75).lerp(CREAM, step(1.505, 1.46, p.z + w * .4 + (p.x + 1.1) * .16))  # forehead, then muzzle and cheeks
	odd = p.x < 0 and p.y < 0; c = c.lerp(CREAM if odd else DARK, step(*((.33, .30) if odd else (.60, .36)), p.z + w))                   # stockings, and one odd sock
	if p.x > .95: c = c.lerp(DARK, step(-.5, .4, n.z) * .9).lerp(CREAM, step(1.86, 1.94, p.x + w))
	return c
paint(skin, coat); rest = [v.co.copy() for v in skin.data.vertices]
for v in skin.data.vertices: v.co = warp(v.co); v.co.z = max(v.co.z, .002)
rig.melt(skin, [b for b in bones if b not in ('root', 'body', 'jaw', 'fangs', 'lowfangs', 'tongue', 'cap', 'bow') and not b.startswith(('ear', 'eye', 'lid', 'cheek', 'pupil')) and 'goal' not in b])
kd = kdtree.KDTree(len(skin.data.vertices)); [kd.insert(p, i) for i, p in enumerate(rest)]; kd.balance(); body = dict(o=skin, kd=kd); flesh = [skin]; face = []
def add(o, colour, bone, kind='skin', to=flesh, loose=0.): paint(o, colour); mark(o, kind, loose); rig.pin(o, bone); to.append(o); return o

# ---- fur: a few big clumps, dark above and pale below, only where the outline wants them
def fur(at, tip, w, tone, flat=.42, bend=.14, up=(0, 0, 1), seg=7, rows=5):
	o = lock(at, tip, w, flat, up, bend, seg, rows); a, z = V(at), V(tip); L = (z - a).length
	paint(o, lambda p, n: tone[0].lerp(tone[1], step(.1, .95, (p - a).length / L))); mark(o, 'skin', lambda p: clamp((p - a).length / L)); rig.ride(o, body, at); flesh.append(o)
def ring(cx, cz, ry, rz, back, out, w, L, turns, tone):
	"""Clumps round the neck. turns: degrees from straight up, to one side and the other."""
	for i, t in enumerate(turns):
		a = math.radians(90 - t); y, z = math.cos(a), math.sin(a); k = 1 + .14 * math.sin(i * 2.4); fur((cx, y * ry, cz + z * rz), (cx + back * L * k, y * (ry + out * L * k), cz + z * (rz + out * L * k) - .04), w, tone, up=(0, y, z))
M1 = (DARK, FUR.lerp(DARK, .55)); M2 = (DARK, FUR.lerp(DARK, .25)); M3 = (FUR.lerp(DARK, .3), PALE)
ring(-.20, 1.24, .28, .34, .96, .26, .27, .62, (0, 52, -52), M2); ring(-.20, 1.24, .28, .34, .96, .26, .25, .56, (100, -100), M3)
ring(-.44, 1.29, .28, .32, .88, .46, .27, .60, (24, -24, 74, -74), M1)
ring(-.68, 1.40, .23, .25, .80, .62, .23, .52, (0, 46, -46), M1); ring(-.68, 1.40, .23, .25, .80, .62, .22, .48, (92, -92), M2)
for x, y, z, tx, tz, w in ((-.66, 0, 1.14, -.60, .74, .19), (-.50, .17, 1.04, -.44, .68, .17), (-.50, -.17, 1.04, -.44, .68, .17)): fur((x, y, z), (tx, y * 1.25, tz), w, (CREAM, CREAM), up=(-1, 0, 0), flat=.45)
for s in S:
	for x, z, tx, ty, tz, w in ((-.95, 1.47, -.56, .56, 1.46, .145), (-.98, 1.35, -.64, .49, 1.12, .14)): fur((x, .27 * s, z), (tx, ty * s, tz), w, (CREAM, CREAM), up=(0, s, .2))
	fur((-.26, .25 * s, .80), (.02, .30 * s, .52), .12, (FUR, DARK)); fur((.76, .24 * s, .92), (1.06, .30 * s, .60), .16, (FUR, DARK))
fur((.20, 0, 1.32), (.66, 0, 1.40), .16, (DARK, DARK), up=(-1, 0, .3))
for x, y, z, tx, ty, tz, w, t in ((1.30, 0, 1.08, 1.78, 0, 1.26, .17, (DARK, DARK)), (1.40, .14, .90, 1.86, .30, .78, .17, (DARK, FUR)), (1.40, -.14, .90, 1.86, -.30, .78, .17, (DARK, FUR)), (1.78, 0, 1.0, 2.38, 0, 1.36, .20, (CREAM, CREAM)), (1.74, 0, .86, 2.22, 0, .92, .18, (CREAM, CREAM))): fur((x, y, z), (tx, ty, tz), w, t, up=(0, y * 6, 1 if tz > z else -1))

# ---- head
add(ball((-1.60, 0, 1.445), (.085, .105, .078), seg=12, rings=8), INK, 'head', 'horn', face)
add(tube([(-1.05, 0, 1.31, .15, .05), (-1.3, 0, 1.30, .11, .045), (-1.46, 0, 1.295, .08, .035)], seg=8, n=2), GUM, 'head', 'mouth', face)
add(clay('jaw', chin(), .02, 0, 260), lambda p, n: CREAM, 'jaw')
add(tube([(-1.0, 0, 1.315, .11, .03), (-1.22, 0, 1.285, .09, .028), (-1.40, 0, 1.268, .06, .02)], seg=8, n=2), lin(0xc9655c), 'tongue', 'mouth', face)
def tooth(x, y, z, h, r, bone, d): add(lock((x, y, z), (x - .01, y, z + h * d), r, .9, (1, 0, 0), .08 * d, 5, 2), BONE, bone, 'horn', face)
for s in S:
	for i, (x, h) in enumerate(((-1.47, .14), (-1.34, .07), (-1.22, .075))): tooth(x, s * (.088 + i * .02), 1.325 + i * .004, h, .036 if i == 0 else .042, 'fangs', -1)
	for i, (x, h) in enumerate(((-1.40, .115), (-1.27, .065))): tooth(x, s * (.078 + i * .02), 1.25 + i * .004, h, .032, 'lowfangs', 1)
E.build(rig); face += E.parts
for s, n in zip(S, 'RL'):
	o, i = ear(s); add(o, DARK, f'ear{n}', loose=lambda p: step(1.8, 2.1, p.z) * .4); add(i, lin(0xb9705c), f'ear{n}', 'mouth', face)
cap = nightcap((-.86, 0, 1.79), .25, (0, -14, 0), (1.45, .7, .15)); ties = bow((-.96, 0, 1.0), .42)
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
def settle(objs):
	for o in objs:
		for v in o.data.vertices: v.co = warp(v.co); v.co.z = max(v.co.z, .002)
settle([*flesh[1:], *face]); lids = [o for o in face if o.vertex_groups[0].name.startswith(('lid', 'cheek', 'eye', 'pupil', 'cap', 'bow'))]; hidden = [o for o in face if o.vertex_groups[0].name.startswith(('lid', 'cheek', 'cap', 'bow'))]
shade([*flesh, *(o for o in face if o not in lids)], hide=hidden); shade(lids, strength=.35, ground=False)

# ---- paper: one sheet for the body, big flat folds, and the mane as three pleated collars
def soft(b): return b if b in ('head', 'neck', 'chest', 'hips') or b[:4] == 'tail' or b[1:3] in ('up', 'lo', 'pa') else None
def big(cx, cz, ry, rz, w, turns, L=.6, back=.9, out=.4): return [lock((cx, math.sin(math.radians(t)) * ry, cz + math.cos(math.radians(t)) * rz), (cx + back * L, math.sin(math.radians(t)) * (ry + out * L), cz + math.cos(math.radians(t)) * (rz + out * L)), w, .4, (0, math.sin(math.radians(t)), math.cos(math.radians(t))), .1, 6, 3) for t in turns]
WHITE = lin(0xf6f1e4)
mane = lambda: [*big(-.62, 1.40, .22, .24, .30, (0, 72, -72), .66), *big(-.36, 1.28, .28, .32, .32, (36, -36), .66)]
def tufts(): return [lock((1.72, 0, .96), (2.36, 0, 1.34), .22, .5, (0, 0, 1), .1, 6, 3), *(lock((-.95, .26 * s, 1.44), (-.56, .56 * s, 1.36), .17, .5, (0, s, .2), .1, 6, 3) for s in S), lock((-.62, 0, 1.12), (-.56, 0, .70), .22, .5, (-1, 0, 0), .1, 6, 3)]
paper = [fold('fold', [*torso(), *skull(), *legs(.012), *brush(), *mane(), *tufts()], 470, .026, 2, keep=lambda p: step(-.9, -1.15, p.x) * .3 + step(.75, .6, p.z) * .62), fold("foldjaw", chin(), 34, .02, 0)]
paper += [lock(*[(V((-.80, .19 * s, 1.62)), V((-.60 if s < 0 else -.54, (.34 if s < 0 else .43) * s, 2.18 if s < 0 else 2.07)))[k] for k in (0, 1)], .27, .22, (-.9, .35 * s, .1), -.06, 4, 2) for s in S]
settle(paper); [(borrow(o, skin), mark(o)) for o in paper]; rig.follow(paper[0], skin, 1); rig.pin(paper[1], 'jaw'); rig.pin(paper[2], 'earR'); rig.pin(paper[3], 'earL'); shade(paper, hide=[*flesh, *face], strength=.9)

# ---- iron: a boiler that was once a wolf. Seams run where a smith would put them: hoops round the barrel, a line along each side
GREY = lin(0x5c6066)
collar = lambda: [tube([(-.98, 0, 1.52, .24, .24), (-.72, 0, 1.44, .36, .36), (-.58, 0, 1.40, .42, .44)], seg=20, tip=False), tube([(-.66, 0, 1.36, .30, .32), (-.34, 0, 1.28, .43, .47), (-.12, 0, 1.22, .47, .52)], seg=20, tip=False)]
hull = clay('iron', [*torso(.02), *skull(), *legs(.028), *brush(), *collar()], voxel=.026, fillet=5, tris=1500, even=True, relax=1, keep=lambda p: step(-.9, -1.2, p.x) * .35)
trunk = lambda c: c.z > .80 and -.62 < c.x < .95; leg = lambda c: c.z < .80 and c.x < 1.0
cuts = [(V((x, 0, 0)), V((1, 0, 0)), trunk) for x in (-.12, .30, .66)] + [(V((-.60, 0, 0)), V((1, 0, .25)), lambda c: c.z > .9 and -1.0 < c.x < -.2), (V((-1.12, 0, 0)), V((1, 0, 0)), lambda c: c.x < -.9 and c.z > 1.1), (V((0, 0, 1.10)), V((0, 0, 1)), trunk), (V((0, 0, 1.52)), V((-.16, 0, 1)), lambda c: c.x < -.62 and c.z > 1.1), (V((0, 0, .80)), V((0, 0, 1)), lambda c: c.x < 1.0), (V((0, 0, .50)), V((0, 0, 1)), leg), (V((0, 0, .20)), V((0, 0, 1)), leg)] + [(V((x, 0, 0)), V((1, 0, 0)), lambda c: c.x > .9 and c.z > .6) for x in (1.02, 1.36, 1.72)]
iron = [plate(hull, cuts, stud=.036, gap=.165), plate(clay('ironjaw', chin(), .02, 0, 120, even=True, swell=.012), [], low=9)]
for s in S: o = lock(V((-.80, .19 * s, 1.62)), V((-.60 if s < 0 else -.54, (.34 if s < 0 else .43) * s, 2.18 if s < 0 else 2.07)), .205, .3, (-.9, .35 * s, .1), -.06, 6, 3); iron.append(plate(o, [(V((0, 0, 1.82)), V((0, 0, 1)), lambda c: True)], stud=.026, gap=.12, low=9))
settle(iron); [borrow(o, skin) for o in iron]; rig.follow(iron[0], skin, 1); rig.pin(iron[1], 'jaw'); rig.pin(iron[2], 'earR'); rig.pin(iron[3], 'earL'); shade(iron, hide=[*flesh, *face, *paper])

# ---- ice: a lump with the wolf caught in it
lump = freeze('ice', flesh, tris=230, pad=.12, close=.30, voxel=.06, icicles=((-1.45, .06, .34), (-1.25, -.12, .26), (-1.0, .24, .30), (-.62, .16, .40), (-.1, -.2, .3), (.1, .16, .34), (.36, 0, .42), (1.05, .1, .34), (1.36, -.1, .44), (1.62, .12, .36), (1.86, -.05, .28)))
paint(lump, lin(0x9fd4e6)); rig.follow(lump, skin, 2)

for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)

# ---- feet stay planted: Blender's own IK bends the legs, and the exporter records the result
for n in 'RL':
	for k in 'fb': c = rig.arm.pose.bones[f'{k}low{n}'].constraints.new('IK'); c.target = rig.arm; c.subtarget = f'{k}goal{n}'; c.chain_count = 2
exec(open(os.path.join(HERE, 'wolf_acts.py')).read())
rig.bake([f'{k}{j}{n}' for k in 'fb' for j in ('up', 'low') for n in 'RL'], flat=[f'{k}paw{n}' for k in 'fb' for n in 'RL'])
export('wolf')
