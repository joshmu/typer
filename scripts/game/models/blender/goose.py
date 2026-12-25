"""The goose: all neck and opinion. Looks down its beak at you, and is about to say so.
Rebuild: scripts/game/models/build.sh goose"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_a import *
fresh(); random.seed(5)
TAUPE, DARK, SOOT, PALE, CREAM, BEAK, NAIL, GUM, INK = lin(0x8b7d6e), lin(0x4a3f3b), lin(0x352c2b), lin(0xb9aa95), lin(0xece0c6), lin(0xcf8230), lin(0x5b4330), lin(0x8e3f38), lin(0x1d1714)

N = [V(p) for p in ((-.36, 0, 1.00), (-.66, 0, 1.28), (-.62, 0, 1.66), (-.50, 0, 2.02), (-.58, 0, 2.36))]  # the neck, an S like a drainpipe
E = Eyes({s: V((-.80, .165 * s, 2.53)) for s in S}, {s: V((-.78, .60 * s, -.06)).normalized() for s in S}, .125, iris=0xc98a2c, lid=SOOT.lerp(TAUPE, .35), under=SOOT.lerp(TAUPE, .2), upper=-40, pupil=.42, roll=8)
LEG = {s: [V((.06, .20 * s, .72)), V((.24, .25 * s, .38)), V((.10, .27 * s, .10)), V((-.12, .28 * s, .04))] for s in S}
WING = {s: [V((-.28, .32 * s, 1.02)), V((.26, .40 * s, .96)), V((1.0, .22 * s, .98))] for s in S}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.1, 0, .72), None), chest=('body', (.1, 0, .82), (-.36, 0, .92)), hips=('body', (.1, 0, .82), (.62, 0, .86)), tail=('hips', (.62, 0, .92), (1.0, 0, 1.06)))
for i in range(4): bones[f'neck{i}'] = (f'neck{i - 1}' if i else 'chest', N[i], N[i + 1])
bones |= dict(head=('neck3', N[4], (-.80, 0, 2.44)), jaw=('head', (-.80, 0, 2.36), (-1.3, 0, 2.27)), tongue=('jaw', (-.90, 0, 2.35), None), cap=('head', (-.62, 0, 2.68), None), bow=('neck1', (-.76, 0, 1.44), None))
for s, n in zip(S, 'RL'):
	p = LEG[s]; w = WING[s]; bones |= {f'thigh{n}': ('hips', p[0], p[1]), f'shin{n}': (f'thigh{n}', p[1], p[2]), f'foot{n}': (f'shin{n}', p[2], p[3]), f'goal{n}': ('root', p[2], None), f'wing{n}': ('chest', w[0], w[1]), f'hand{n}': (f'wing{n}', w[1], w[2])}
rig = Rig(bones | E.bones('head')); B = Beast('goose', rig, E)

# ---- a boat of a body, a pipe of a neck, a small proud head
def barrel(f=0.): return [tube([(-.50, 0, .86, .20 + f, .24 + f), (-.34, 0, .84, .345 + f, .36 + f), (.05, 0, .80, .40 + f, .385 + f), (.42, 0, .82, .325 + f, .31 + f), (.74, 0, .90, .16 + f, .15 + f), (.90, 0, .96, .07 + f, .06 + f)], seg=22)]
def pipe(f=0.): return [tube([(-.26, 0, .90, .26 + f, .27 + f), (-.50, 0, 1.10, .20 + f, .215 + f), (*N[1], .155 + f, .16 + f), (*N[2], .125 + f, .13 + f), (*N[3], .115 + f, .12 + f), (*N[4], .125 + f, .13 + f)], seg=16)]
def skull(f=0.): return [ball((-.655, 0, 2.50), (.235 + f, .19 + f, .20 + f)), tube([(-.70, 0, 2.47, .17 + f, .17 + f), (-.88, 0, 2.43, .125 + f, .12 + f), (-.95, 0, 2.42, .11, .10)]), *(ball(E.at[s] + V((.05, -.035 * s, .0)), (.13, .10, .125)) for s in S)]
def thighs(f=0.): return [tube([(.02, .19 * s, .78, .17 + f, .20 + f), (.12, .22 * s, .58, .12 + f, .15 + f), (.22, .25 * s, .40, .055 + f, .06 + f)]) for s in S]
def upper(f=0.): return tube([(-.84, 0, 2.44, .115 + f, .105 + f), (-.98, 0, 2.425, .10 + f, .085 + f), (-1.14, 0, 2.385, .092 + f, .058 + f), (-1.27, 0, 2.355, .080 + f, .040 + f), (-1.335, 0, 2.335, .05 + f, .03 + f)], seg=12, n=3)
def lower(f=0.): return tube([(-.80, 0, 2.335, .10 + f, .045 + f), (-1.0, 0, 2.325, .082 + f, .034 + f), (-1.18, 0, 2.312, .070 + f, .024 + f), (-1.27, 0, 2.31, .048 + f, .018 + f)], seg=10, n=2)
def web(s, thick=.028, big=1.):
	"""A foot like a wet leaf: three toes and what hangs between them."""
	h = LEG[s][2]; o = V((h.x + .05, h.y, .03)); bm = bmesh.new(); a0 = -10 * s; ends = [(a0 - 58, .26), (a0 - 40, .31), (a0 - 20, .27), (a0, .37), (a0 + 20, .27), (a0 + 40, .31), (a0 + 58, .26)]; ring = []
	for a, r in ends: r *= big * 1.05; ring.append(o + V((-math.cos(math.radians(a)) * r, math.sin(math.radians(a)) * r, 0)))
	pts = [o + V((.05, -.05 * s, 0)), *ring, o + V((.05, .05 * s, 0))]; mid = o + V((-.12, 0, 0)); top = [bm.verts.new(p + V((0, 0, thick * (.75 if 0 < i < 8 and i % 2 else .25)))) for i, p in enumerate(pts)]; low = [bm.verts.new((p.x, p.y, .002)) for p in pts]; k = len(pts); c = bm.verts.new(mid + V((0, 0, thick * 1.1))); c2 = bm.verts.new((mid.x, mid.y, .002))
	for i in range(k): j = (i + 1) % k; bm.faces.new((top[i], top[j], c)); bm.faces.new((low[j], low[i], c2)); bm.faces.new((top[i], low[i], low[j], top[j]))
	bmesh.ops.triangulate(bm, faces=bm.faces); return obj('web', bm)
def leg(s, f=0., seg=7, n=2):
	a, b, c, d = LEG[s]; return tube([(*(b + V((-.03, 0, .06))), .046 + f), (*b, .052 + f), (*b.lerp(c, .5), .036 + f), (*(c - V((-.02, 0, .04))), .044 + f)], seg=seg, n=n)

skin = clay('skin', [*barrel(), *pipe(), *skull(), *thighs()], voxel=.022, fillet=12, tris=2300, soft=2, keep=lambda p: step(2.2, 2.4, p.z) * .32 + step(1.05, 1.2, p.z) * .12)
def coat(p, n):
	w = noise.noise(p * 5) * .05; c = TAUPE.lerp(DARK, step(.3, .9, n.z) * step(-.3, .1, p.x) * .6)
	c = c.lerp(PALE, step(1.02, .80, p.z + w) * step(.2, -.25, p.x)); c = c.lerp(CREAM, step(.74, .60, p.z + w - p.x * .12)); c = c.lerp(CREAM, step(.56, .66, p.x + w))
	nz = step(1.16, 1.30, p.z + w * 1.4 + (p.x + .6) * -.35) * step(-.2, -.3, p.x); c = c.lerp(PALE.lerp(CREAM, .5), step(1.0, 1.12, p.z + w) * step(-.15, -.3, p.x) * (1 - nz)).lerp(SOOT, nz)
	chin = V((p.x + .585, 0, p.z - 2.36)); c = c.lerp(CREAM, step(.215, .185, math.hypot((p.x + .60) * .95, (p.z - 2.375) * .92) + w * .5) * step(.02, .06, abs(p.y)))   # the cheek strap
	return c
B.hide(skin, coat, ['chest', 'hips', 'tail', 'neck0', 'neck1', 'neck2', 'neck3', 'head', 'thighR', 'thighL'])

# ---- wings: three rows of real feathers over a plain slab
def slab(s, f=0.): a, b, c = WING[s]; return tube([(a.x - .02, a.y, a.z - .02, .07 + f, .14 + f), (.0, .41 * s, .94, .085 + f, .25 + f), (.34, .39 * s, .92, .07 + f, .22 + f), (.62, .31 * s, .94, .05 + f, .12 + f)], seg=12, n=3)
EDGE = lambda a, b: (lambda p, t: a.lerp(b, step(.80, .86, t)))  # a pale rim, as on a real one
for s, n in zip(S, 'RL'):
	B.add(slab(s), TAUPE.lerp(DARK, .5), f'wing{n}', loose=.1)
	for (x, y, z), (tx, ty, tz), w in (((.24, .36, 1.06), (1.16, .10, 1.20), .125), ((.22, .385, .97), (1.10, .16, 1.05), .13), ((.18, .39, .88), (.98, .22, .90), .125)): B.tuft((x, y * s, z), (tx, ty * s, tz), w, EDGE(SOOT, SOOT.lerp(TAUPE, .55)), .30, .06, (0, s, .15), bone=f'hand{n}', loose=.7)
	for (x, y, z), (tx, ty, tz), w in (((-.06, .40, 1.09), (.62, .34, 1.17), .13), ((-.08, .435, .98), (.60, .405, 1.02), .135), ((-.10, .44, .87), (.52, .42, .87), .135), ((-.10, .41, .76), (.40, .40, .71), .12)): B.tuft((x, y * s, z), (tx, ty * s, tz), w, EDGE(DARK, CREAM), .32, .07, (0, s, .15), bone=f'wing{n}', loose=.6)
	for (x, y, z), (tx, ty, tz), w in (((-.34, .33, 1.09), (.14, .42, 1.15), .13), ((-.38, .375, .97), (.12, .475, 1.0), .14), ((-.36, .37, .85), (.08, .465, .84), .13)): B.tuft((x, y * s, z), (tx, ty * s, tz), w, EDGE(TAUPE, CREAM), .34, .08, (0, s, .15), bone=f'wing{n}', loose=.5)
	B.tuft((.10, .30 * s, .66), (.30, .34 * s, .44), .13, (CREAM, PALE), .5, .1, (0, s, .1))
for y, z, tx, tz, w, c in ((0, .98, 1.22, 1.24, .13, CREAM), (.10, .96, 1.18, 1.14, .12, CREAM), (-.10, .96, 1.18, 1.14, .12, CREAM), (.05, 1.00, 1.05, 1.24, .10, SOOT), (-.05, 1.00, 1.05, 1.24, .10, SOOT)): B.tuft((.66, y, z), (tx, y * 2.2, tz), w, (c, c), .28, -.08, (0, 0, 1), bone='tail', loose=.5)
for y, tx, tz in ((.0, -.36, 2.80), (.05, -.30, 2.70)): B.tuft((-.56, y, 2.66), (tx, y * 2.4 - .02, tz), .06, (SOOT, SOOT), .5, .12, bone='head')  # a bit of bed hair

# ---- the part that bites
B.add(upper(), lambda p, n: NAIL if p.x < -1.285 else BEAK.lerp(NAIL, step(2.44, 2.50, p.z) * step(-1.05, -.9, p.x) * .35), 'head', 'mouth'); B.add(lower(), lambda p, n: GUM if n.z > .6 else BEAK, 'jaw', 'mouth')
B.add(tube([(-.86, 0, 2.355, .055, .018), (-1.04, 0, 2.352, .05, .018), (-1.20, 0, 2.345, .03, .012)], seg=6, n=1), lin(0xd07468), 'tongue', 'mouth')
for s in S:
	B.add(ball((-1.03, .070 * s, 2.455), (.030, .018, .016), (0, 14, 0), 6, 4), INK, 'head', 'horn')
	for i in range(5): x = -.95 - i * .065; B.add(lock((x, s * (.078 - i * .005), 2.375 - i * .010), (x + .012, s * (.074 - i * .005), 2.325 - i * .008), .024, .8, (1, 0, 0), 0, 3, 1), CREAM, 'head', 'horn')   # geese do have teeth, more or less
for s, n in zip(S, 'RL'):
	B.add(leg(s), BEAK, f'shin{n}', 'mouth'); o = web(s); B.add(o, lambda p, q: BEAK.lerp(NAIL, .25 if p.z < .02 else 0), f'foot{n}', 'mouth')
B.eyes(); B.wear(nightcap((-.62, 0, 2.66), .20, (0, -6, 0), (1.5, .8, .0)), bow((-.80, 0, 1.45), .40, (-1, 0, .15)))
B.shaded()

# ---- paper: every child can fold this one
def flatwing(s, w=.30, f=.16): return lock((-.36, .36 * s, .95), (1.14, .16 * s, 1.12), w, f, (0, s, .1), .04, 4, 3)
sheet = fold('fold', [*barrel(.01), *pipe(.012), *skull(), *thighs(.012), lock((.62, 0, .94), (1.26, 0, 1.22), .20, .22, (0, 0, 1), -.05, 4, 2)], 300, .026, 2, keep=lambda p: step(1.9, 2.3, p.z) * .55 + step(1.1, 1.3, p.z) * .35)
B.paper(sheet, pinned=[(flatwing(s), f'wing{n}') for s, n in zip(S, 'RL')])

# ---- iron: a kettle with a stove pipe. Four lengths of pipe, each let into the next
def flue(): return [tube([(*N[i].lerp(N[i + 1], -.10), r + .034, r + .034), (*N[i].lerp(N[i + 1], .16), r + .012, r + .012), (*N[i].lerp(N[i + 1], .86), r - .004, r - .004)], seg=18, n=2, tip=False) for i, r in enumerate((.205, .165, .145, .135))]
hull = clay('iron', [*barrel(.02), *pipe(.0), *skull(.012), *thighs(.03), *flue()], voxel=.024, fillet=3, tris=1050, even=True, relax=1, keep=lambda p: step(1.0, 1.2, p.z) * .35)
trunk = lambda c: c.z < 1.12 and c.x > -.62; head = lambda c: c.z > 2.36
cuts = [(V((x, 0, 0)), V((1, 0, 0)), trunk) for x in (-.24, .22, .58)] + [(V((0, 0, .86)), V((0, 0, 1)), trunk), (V((0, 0, .56)), V((0, 0, 1)), lambda c: c.z < .72 and abs(c.y) > .06), (V((-.44, 0, 1.0)), V((-.75, 0, .66)), lambda c: c.x < -.1 and .8 < c.z < 1.3), (V((-.64, 0, 0)), V((1, 0, 0)), head), (V((0, 0, 2.52)), V((0, 0, 1)), head)] + [(N[i], (N[i + 1] - N[i - 1]).normalized(), lambda c, z=N[i].z: abs(c.z - z) < .3) for i in (1, 2, 3)]
wings = []
for s in S:
	w = clay('iwing', [slab(s, .02), tube([(.3, .39 * s, .95, .05, .17), (.78, .27 * s, 1.0, .04, .11), (1.06, .16 * s, 1.08, .02, .03)], seg=12, n=2)], .024, 4, 220, even=False, relax=1)
	wings.append(plate(w, [(V((x, 0, 0)), V((1, 0, .22)), lambda c: True) for x in (.02, .36, .70)], stud=.030, gap=.14))
tail = plate(lock((.60, 0, .94), (1.20, 0, 1.20), .17, .3, (0, 0, 1), -.05, 6, 3), [], stud=.026, gap=.14)
B.iron(plate(hull, cuts, stud=.030, gap=.155), pinned=[*((o, f'wing{n}') for o, n in zip(wings, 'RL')), (tail, 'tail')])
B.ice(also=[o for o in B.face if o.vertex_groups[0].name.startswith(('shin', 'foot'))], tris=260, pad=.11, close=.22, voxel=.05, icicles=((-1.05, -.05, .5), (-.88, .05, .30), (-.5, .12, .3), (-.3, -.2, .34), (.36, .1, .36), (.6, -.12, .42), (.85, .05, .5), (1.02, -.06, .34)))
B.done([('shinR', 'goalR', 2), ('shinL', 'goalL', 2)], ['footR', 'footL'])
