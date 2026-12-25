"""The piano: a bulldog. Bow legs, an underbite of keys, a lid it cannot keep shut.
Rebuild: scripts/game/models/build.sh piano"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_b import *
fresh(); random.seed(5)
WOOD, DEEP, EDGE, GOLD, BRASS, IVORY, STAIN, EBONY, FELT, BOARD, STRING = lin(0x7d5642), lin(0x30201d), lin(0xbb9470), lin(0xc79543), lin(0xd79a3c), lin(0xf4ead2), lin(0xd9c08c), lin(0x241c1c), lin(0x9a4440), lin(0xb58a55), lin(0xe8dcc0)
def lean(p):
	"""Too heavy for its legs: it sags between them, and nothing about it is quite square any more."""
	x, y, z = p; w = noise.noise_vector(V((x * 1.1, y * 1.1, z * .9)) + V((3, 1, 8))) * .05 * min(1, z / .5); return V((x + w.x, y + w.y + .02 * math.sin(z * 2), z * (1 - .03 * math.cos(x * 1.6)) + w.z * .8))
# ---- the outline of a grand from above: straight on the far side, bent on the near one
BENT = [(1.0, .80), (1.28, .68), (1.44, .40), (1.40, .10), (1.18, -.09), (.86, -.17), (.52, -.32), (.24, -.60), (-.04, -.78), (-.32, -.82)]
plan = lambda x0, g=0., n=2: [(x0, .80 + g), *[(p.x + g * (1.2 if p.x > .9 else .2), p.y + g * (1 if p.y > .5 else -1)) for p in spline([(*q, 0) for q in BENT], n)], (x0, -.82 - g)][::-1]
EY = 1.40
E = Eyes({s: V((-.90, .30 * s, EY)) for s in S}, {s: V((-.94, .32 * s, .02)).normalized() for s in S}, .185, white=0xf5e6bd, iris=0xb8752a, lid=WOOD.lerp(DEEP, .35), under=WOOD.lerp(DEEP, .15), upper=-36, lower=52, pupil=.40, roll=7)
FEET = dict(R=(V((-.70, .62, 0)), V((-.86, .92, 0))), L=(V((-.70, -.62, 0)), V((-.86, -.92, 0))), B=(V((1.02, .30, 0)), V((1.16, .26, 0))))
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.1, 0, .60), None), tail=('body', (-.05, 0, .86), None), lid=('tail', (.5, .80, 1.20), None), head=('body', (-.42, 0, 1.12), None), brow=('head', (-.36, 0, 1.70), None), jaw=('body', (-.70, 0, .66), None), teeth=('head', (-.92, 0, 1.06), None), tongue=('jaw', (-.80, 0, .86), None), lyre=('body', (-.18, 0, .60), None), cap=('brow', (-.72, .30, 1.74), None), bow=('jaw', (-1.52, 0, .54), None))
for k, (a, b) in FEET.items(): bones[f'leg{k}'] = ('root', a + V((0, 0, .60)), None)
KEYB = [-.62, -.31, 0, .31, .62]
for i, y in enumerate(KEYB): bones[f'key{i}'] = ('jaw', (-.80, y, .84), None)
bones |= E.bones('head'); rig = Rig({k: (p, lean(V(h)), None) for k, (p, h, t) in bones.items()})
T = Making(rig, lambda p: {'body': 1 - step(-.3, .35, p.x), 'tail': step(-.3, .35, p.x)}, lean); add = T.add; face = T.face
grain = lambda base, lo=DEEP: lambda p, n: base.lerp(lo, clamp(.04 + .7 * noise.noise(V((p.x * 1.6, p.y * 8, p.z * 8))) + .75 * step(.2, -.9, n.z))).lerp(EDGE, .8 * step(.2, .8, n.z) * step(-.3, .35, noise.noise(p * 2.6)))

# ---- the parts, drawn once and poured four times
def case(f=0.): return [prism(plan(-.80, f), .60, 1.16), prism(plan(-.76, .035 + f), .56, .68)]
well = lambda: [prism(plan(-.30, -.10), 1.0, 1.4)]
def skull(f=0.): return [tube([(-.60, -.74, 1.36, .23 + f, .25 + f), (-.64, -.36, 1.40, .25 + f, .27 + f), (-.62, 0, 1.37, .24 + f, .23 + f), (-.64, .36, 1.40, .25 + f, .27 + f), (-.60, .74, 1.36, .23 + f, .25 + f)], side=(1, 0, 0), power=.72, seg=20), tube([(-.80, -.86, 1.17, .09 + f), (-.95, -.42, 1.13, .10 + f), (-.95, 0, 1.17, .085 + f), (-.95, .42, 1.13, .10 + f), (-.80, .86, 1.17, .09 + f)], side=(1, 0, 0)), *(ball(E.at[s] + V((.07, 0, 0)), (.20, .225, .225)) for s in S)]
FRONT = lambda y: -1.42 - .14 * (1 - (y / .84) ** 2)                      # the keys bulge forward in the middle
LIFT = lambda y: .13 * (abs(y) / .84) ** 2.2                               # and turn up at both ends: a grin
def chin(f=0.):
	P = [(-.70, .86 + f), (-1.36, .90 + f), *((FRONT(y) - f, y) for y in (.62, .3, 0, -.3, -.62)), (-1.36, -.90 - f), (-.70, -.86 - f)]
	return [prism(P, .46, .74), *(tube([(-.76, .92 * s, .66, .10 + f, .20 + f), (-1.10, .95 * s, .70, .12 + f, .25 + f), (-1.40, .93 * s, .72, .11 + f, .22 + f)], power=.75) for s in S), *(ball((-1.42, .94 * s, .86), (.15 + f, .13 + f, .15 + f)) for s in S)]
def shank(k, f=0., seg=11):
	a, b = FEET[k]; big = 1.5 if k != 'B' else 1.2; return lathe([(r * big + f, z) for r, z in ((.085, .10), (.11, .13), (.08, .19), (.10, .27), (.15, .40), (.165, .50), (.12, .56), (.15, .60), (.15, .72))], seg, a, lambda z: (b - a) * (1 - step(.0, .55, z)))
def leaf(x0, x1, z, t, g=.05, cuts=()): P = [(max(x, x0), y) for x, y in plan(x0, g)]; return prism(P, z, z + t, cuts=cuts)
FLAP = lambda y0=-.84, y1=.84, t=.075: side([(-.34, 1.70), (-.34, 1.70 + t), (-1.06, 1.66 + t), (-1.09, 1.68), (-1.06, 1.66)], y0, y1, cuts=[(1, y) for y in (-.5, -.17, .17, .5)])

skin = clay('case', case(), .024, 6, 1250, 1, carve=well()); add(skin, lambda p, n: BOARD.lerp(DEEP, .4) if abs(n.z) > .8 and .9 < p.z < 1.1 and p.x > -.34 else grain(WOOD)(p, n))
add(prism(plan(-.80, .05), .70, .735), lambda p, n: GOLD.lerp(INK, .25), kind='horn', to=face, hard=True); add(clay('head', skull(), .022, 10, 900, 2), grain(WOOD), 'head'); add(clay('jaw', chin(), .024, 8, 800, 1), grain(WOOD.lerp(DEEP, .12)), 'jaw')
add(leaf(-.33, 0, 1.19, .065, cuts=((0, .1), (0, .5), (0, .9), (1, .3), (1, -.2))), lambda p, n: grain(WOOD)(p, n) if n.z > -.3 else EDGE.lerp(BOARD, .3 + .5 * noise.noise(V((p.x, p.y * 5, 0)))), 'lid', bevel=.02)
add(FLAP(), grain(WOOD.lerp(DEEP, .30)), 'brow', bevel=.022)
for k in 'RLB':
	add(shank(k), grain(WOOD.lerp(DEEP, .45)), f'leg{k}'); b = FEET[k][1]; add(ball((b.x, b.y, .075), (.11, .07, .076), seg=9, rings=5), BRASS, f'leg{k}', 'horn', face)
for s in S: add(tube([(-.18, .13 * s, .62, .032), (-.20, .19 * s, .46, .03), (-.22, .12 * s, .26, .03), (-.22, .15 * s, .16, .03)], seg=6, n=2), WOOD.lerp(DEEP, .4), 'lyre')
add(box(-.30, -.14, -.23, .23, .10, .19), grain(WOOD.lerp(DEEP, .4)), 'lyre', bevel=.018)
for y in (-.13, 0, .13): add(tube([(-.26, y, .12, .034, .014), (-.40, y, .10, .044, .016), (-.50, y, .085, .036, .014)], seg=6, n=1), BRASS, 'lyre', 'horn', face)

# ---- a mouth: ivory below, felt hammers above, a red runner for a tongue
W = 12; ys = [mix(-.80, .80, i / W) for i in range(W + 1)]
near = lambda y: f'key{min(range(5), key=lambda i: abs(KEYB[i] - y))}'
for i, (a, b) in enumerate(zip(ys, ys[1:])):
	m = (a + b) / 2; a, b = a + .008, b - .008; l = LIFT(m); f = FRONT(m) - .03; short = .06 if i == 8 else 0
	k = side([(-.80, .80 + l), (-.80, .88 + l), (f + .03 + short, .885 + l), (f + short, .86 + l), (f + .012 + short, .68 + l), (f + .09 + short, .70 + l)], a, b); c = BRASS if i == 3 else STAIN if i in (5, 10) else IVORY.lerp(STAIN, .12 * (i % 3)); add(k, lambda p, n, c=c, f=f: c.lerp(STAIN, .5 * step(f + .3, -.8, p.x)), near(m), 'horn', face, bevel=.012)
for i in range(1, W):
	if i % 7 in (0, 3): continue
	y = ys[i]; l = LIFT(y); add(side([(-.80, .87 + l), (-.80, .955 + l), (-1.17, .95 + l), (-1.21, .88 + l)], y - .034, y + .034), EBONY, near(y), 'horn', face, hard=True)
add(side([(-.82, .62), (-.74, .62), (-.74, 1.16), (-.82, 1.16)], -.80, .80), GUM, 'body', 'mouth', face); add(tube([(-.76, 0, 1.10, .75, .05), (-.88, 0, 1.09, .75, .035)], seg=8, n=1, tip=False), GUM.lerp(INK, .4), 'head', 'mouth', face)
for i in range(8): y = -.63 + i * .18; add(lock((-.90, y, 1.10), (-.93, y, .955), .062, .8, (1, 0, 0), 0, 6, 2), IVORY.lerp(STAIN, .4 * (i % 2)), 'teeth', 'horn', face)
add(tube([(-.80, 0, .93, .20, .022), (-1.10, 0, .925, .20, .022), (-1.38, 0, .92, .19, .022), (-1.52, 0, .84, .17, .02), (-1.555, 0, .68, .13, .018)], seg=8, n=2), lin(0xb0524b), 'tongue', 'mouth', face)

# ---- the harp, where everyone can see it when the lid goes up
harp = prism(plan(-.28, -.16), 1.075, 1.11); add(harp, lambda p, n: GOLD.lerp(BRASS, .3), 'tail', 'horn', face)
add(box(-.10, -.02, -.60, .62, 1.11, 1.15), FELT, 'tail', 'cloth', face)
for i in range(9):
	y = .56 - i * .135; x1 = 1.18 - max(0, i - 2) * .165; add(stick((-.22, y, 1.16), (x1, y + .10 * (1 - i / 9), 1.16), .02, .02), STRING if i % 2 else GOLD.lerp(INK, .6), 'tail', 'horn', face, hard=True)
add(stick((-.20, -.62, 1.13), (1.22, .28, 1.13), .07, .06), GOLD.lerp(INK, .25), 'tail', 'horn', face)
T.settle([*T.flesh, *face]); E.build(rig, lean); face += E.parts
soft = [*E.parts, *T.wear(nightcap(lean(V((-.72, .34, 1.77))), .27, (6, -8, 0), (1.3, .95, .2)), bow(lean(V((-1.62, 0, .56))), .42))]
T.bake(soft, [o for o in T.flesh if o.vertex_groups[0].name == 'lid'], distance=.8)

# ---- paper: cut from card. Few faces, both sides alike
CARD, INKED = lin(0xf2ead8), lin(0xcfc4ae)
def card(o, bone=None, c=CARD): return add(o, c, bone, to=T.paper, hard=True)
P0 = [(-.80, .80), (1.0, .80), (1.42, .52), (1.36, .02), (.60, -.26), (.0, -.82), (-.80, -.82)][::-1]
card(prism(P0, .58, 1.17)); card(prism([(max(x, -.33) + (.05 if x > .9 else 0), y * 1.05) for x, y in P0], 1.19, 1.215), 'lid'); card(side([(-.34, 1.72), (-1.13, 1.66), (-1.13, 1.685), (-.34, 1.75)], -.84, .84, cuts=[(1, 0)]), 'brow')
card(side([(-.40, 1.14), (-.40, 1.58), (-.62, 1.68), (-.86, 1.56), (-.94, 1.18), (-1.02, 1.06), (-.80, 1.08)], -.80, .80, cuts=[(1, -.55), (1, 0), (1, .55)]), 'head')
card(side([(-.70, .44), (-.70, .76), (-1.42, .74), (-1.50, .60), (-1.36, .46)], -.88, .88, cuts=[(1, 0)]), 'jaw')
for s in S: card(side([(-.76, .48), (-.76, .90), (-1.30, 1.0), (-1.54, .84), (-1.46, .50)], *sorted((s * .84, s * 1.04))), 'jaw')
for k, (a, b) in FEET.items(): card(lathe([(.08, 0), (.17, .42), (.10, .56), (.17, .62)], 4, a, lambda z, a=a, b=b: (b - a) * (1 - step(0, .55, z))), f'leg{k}')
card(stick((-.18, 0, .62), (-.24, 0, .12), .30, .04, (0, 1, 0)), 'lyre')
T.settle(T.paper); shade(T.paper, hide=[*T.flesh, *face], strength=.9, distance=.7)

# ---- iron: a safe that somebody taught to play
T.plates(clay('icase', case(.01), .034, 0, 260, carve=well(), relax=0), [*seams((-.28, .30, .84), (), (.88,))], WOOD, gap=.30, stud=.04, thick=.012, lip=.012)
T.plates(clay('ihead', skull(.012), .03, 3, 230, relax=1), seams((), (0, -.55, .55), (1.24,)), WOOD, 'head', gap=.19, stud=.034, low=1.2)
T.plates(clay('ijaw', chin(.01), .03, 2, 210, relax=1), seams((), (-.45, .45), ()), WOOD, 'jaw', gap=.18, stud=.036)
T.plates(leaf(-.33, 0, 1.19, .07, .06), seams((.30, .84)), WOOD, 'lid', gap=.20, stud=.036, thick=.01); T.plates(FLAP(-.86, .86, .08), seams((), (0,)), WOOD, 'brow', gap=.2, stud=.034, thick=.01)
for k in 'RLB': add(shank(k, .02, 7), DEEP, f'leg{k}', to=T.iron, hard=True)
add(box(-.30, -.14, -.24, .24, .09, .20), DEEP, 'lyre', to=T.iron, bevel=.015); add(stick((-.18, 0, .62), (-.22, 0, .18), .2, .07, (0, 1, 0)), DEEP, 'lyre', to=T.iron, bevel=.012)
T.settle(T.iron); shade(T.iron, hide=[*T.flesh, *face, *T.paper], distance=.7)

# ---- ice. The lid is caught a little open, so the lump is built round it as it stands
lump = freeze('ice', T.flesh, tris=250, pad=.10, close=.16, voxel=.06, icicles=((-1.50, .30, .30), (-1.52, -.20, .38), (-1.40, -.62, .28), (-1.1, -.90, .36), (-.72, -.80, .3), (-.10, -.76, .34), (.22, -.52, .42), (.60, -.24, .34), (.95, -.06, .40), (1.36, .16, .30), (.5, .1, .3)))
paint(lump, lin(0x9fd4e6)); T.weigh(lump, lambda p: {'body': 1})
T.finish('piano', lump)
exec(open(os.path.join(HERE, 'piano_acts.py')).read())
export('piano')
