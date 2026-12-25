"""The chair: the L of it is an open mouth. The back is the head, the seat is the jaw, the cushion is the tongue, and it folds shut.
Rebuild: scripts/game/models/build.sh chair"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_b import *
fresh(); random.seed(8)
PAINT, FADED, WOOD, DARK, BARE, CUSH, CUSHD, BRASS = lin(0x8b9a80), lin(0xb9c0a0), lin(0x6b4c3a), lin(0x33241f), lin(0xc2a077), lin(0x8c4a42), lin(0x55292a), lin(0xd0933c)
def lean(p):
	"""Sat on by somebody heavy, for years, always on the same side."""
	x, y, z = p; w = noise.noise_vector(V((x * 1.2, y * 1.2, z * 1.0)) + V((6, 3, 2))) * .05 * min(1, z / .5); k = step(.9, 2.3, z); return V((x + w.x - .05 + .06 * k, y + w.y + .11 * k, z + w.z + .05 * k * y))
EC = {s: V((.50, .285 * s, 1.93)) for s in S}
E = Eyes(EC, {s: V((-.95, .28 * s, -.04)).normalized() for s in S}, .195, white=0xf3e6c2, iris=0xb8752a, lid=PAINT.lerp(DARK, .5), under=PAINT.lerp(DARK, .3), upper=-36, lower=52, pupil=.40, roll=8)
LEGS = {'f': lambda s: (V((-.50, .47 * s, .80)), V((-.68, .58 * s, .50)), V((-.55, .54 * s, .09))), 'b': lambda s: (V((.46, .45 * s, .80)), V((.36, .48 * s, .46)), V((.62, .53 * s, .06)))}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .84), None), back=('body', (.50, 0, .92), None), head=('back', (.60, 0, 1.52), None), teeth=('back', (.55, 0, 1.22), None), tongue=('body', (.34, 0, 1.0), None), tip=('tongue', (-.56, 0, 1.02), None), cap=('head', (.62, .30, 2.32), None), bow=('back', (.48, 0, 1.40), None))
for s, n in zip(S, 'RL'):
	bones[f'ear{n}'] = ('head', (.62, .58 * s, 2.16), None)
	for k, f in LEGS.items(): a, b, c = f(s); bones |= {f'{k}up{n}': ('body', a, b), f'{k}low{n}': (f'{k}up{n}', b, c), f'{k}goal{n}': ('root', c, None)}
bones |= E.bones('head'); rig = Rig({k: (p, lean(V(h)), t and lean(V(t))) for k, (p, h, t) in bones.items()})
def spine(p):
	"""The back bends like a neck, in the middle."""
	a, b = step(.88, .98, p.z), step(1.34, 1.72, p.z); return dict(body=1 - a, back=a * (1 - b), head=b)
T = Making(rig, spine, lean); add = T.add; face = T.face
def bend(k, s, n):
	knee = LEGS[k](s)[1].z; return lambda p: {f'{k}up{n}': step(knee - .09, knee + .09, p.z), f'{k}low{n}': 1 - step(knee - .09, knee + .09, p.z)}
wear = lambda p: noise.noise(p * 3.4 + V((1, 5, 2))) + .5 * noise.noise(p * 9)
def grain(base, lo=DARK): return lambda p, n: base.lerp(lo, clamp(.08 + .8 * noise.noise(V((p.x * 6, p.y * 6, p.z * 1.4))) + .4 * step(.1, -.9, n.z))).lerp(BARE, .7 * step(.3, .9, n.z) * step(-.2, .4, wear(p)))
def painted(p, n):
	"""Chalk paint, worn through to the wood wherever a hand or a shoulder has been."""
	c = PAINT.lerp(FADED, .7 * step(.1, .8, n.z)).lerp(WOOD, .4 * step(.1, -.9, n.z)); return BARE.lerp(WOOD, .3 + .4 * noise.noise(V((p.x * 7, p.y * 7, p.z * 2)))) if wear(p) > .33 else c
# ---- the parts
def board(f=0.):
	"""The top rail: a brow, dipped in the middle, with a bulge for each eye."""
	return [tube([(.60, -.74, 2.02, .085 + f, .17 + f), (.60, -.48, 2.10, .10 + f, .25 + f), (.60, 0, 1.99, .10 + f, .25 + f), (.60, .48, 2.10, .10 + f, .25 + f), (.60, .74, 2.02, .085 + f, .17 + f)], side=(1, 0, 0), power=.7, seg=16), *(ball(EC[s] + V((.09, 0, .0)), (.19 + f, .235 + f, .235 + f)) for s in S)]
def posts(f=0., seg=10): return [tube([(.50, .47 * s, .78, .085 + f), (.53, .49 * s, 1.2, .072 + f), (.60, .55 * s, 1.75, .078 + f), (.62, .575 * s, 2.14, .07 + f)], seg=seg, n=2, power=.8) for s in S]
def rail(f=0.): return tube([(.545, -.52, 1.27, .055 + f, .10 + f), (.51, 0, 1.31, .06 + f, .115 + f), (.545, .52, 1.27, .055 + f, .10 + f)], side=(1, 0, 0), power=.7, seg=12, n=3)
spindles = [(.565, -.30), (.55, -.10), (.55, .10), (.565, .30)]
def rod(x, y, f=0., seg=8): return tube([(x, y, 1.28, .038 + f), (x, y * 1.03, 1.50, .062 + f), (x + .035, y * 1.06, 1.86, .038 + f)], seg=seg, n=2, tip=False)
SEAT = [(-.70, .52), (-.64, .62), (-.40, .64), (.50, .54), (.60, .46), (.60, -.46), (.50, -.54), (-.40, -.64), (-.64, -.62), (-.70, -.52)][::-1]
frame = lambda f=0.: prism([(x * (1 + f * 1.5), y * (1 + f * 1.5)) for x, y in SEAT], .76 - f, .92 + f)
def leg(k, s, f=0., seg=11):
	a, b, c = LEGS[k](s); r = (.095, .115, .062, .085) if k == 'f' else (.09, .10, .065, .08); up = V((0, 0, .0)); L = [tube([(*(a + up), r[0] + f), (*b, r[1] + f), (*b.lerp(c, .55), r[2] + f), (*(c + V((0, 0, .02))), r[3] + f)], seg=seg, n=3)]
	return L + ([ball(c + V((-.05, 0, -.005)), (.125 + f, .10 + f, .085 + f), seg=10, rings=6)] if k == 'f' else [])
def knob(s, f=0., k=13): return lathe([(.0, -.02), (.055 + f, -.02), (.05 + f, .05), (.10 + f, .075), (.165 + f, .15), (.18 + f, .23), (.15 + f, .32), (.07 + f, .375), (.0, .385)], k, (.62, .585 * s, 2.14), (0, .22 * s, 1))

add(clay('head', board(), .02, 9, 950, 1), painted, 'head')
for o in posts(): add(o, grain(WOOD))
for s, n in zip(S, 'RL'): add(knob(s), lambda p, m: grain(WOOD)(p, m), f'ear{n}')
add(rail(), painted)
for i, (x, y) in enumerate(spindles): add(rod(x, y), grain(WOOD.lerp(BARE, .35)))
skin = add(frame(), painted, 'body', bevel=.035)
for k in 'fb':
	for s, n in zip(S, 'RL'): add(clay(f'{k}{n}', leg(k, s), .018, 5, 330), lambda p, m: grain(WOOD)(p, m).lerp(DARK, .55 * step(.30, .02, p.z)), bend(k, s, n))

# ---- a tongue: the cushion, with a button in it, hanging over the front
pad = clay('pad', [tube([(.38, 0, 1.0, .46, .085), (.0, 0, 1.03, .53, .13), (-.44, 0, 1.0, .47, .10)], power=.72, seg=20), tube([(-.40, 0, .99, .40, .085), (-.70, 0, .985, .34, .075), (-.855, 0, .85, .30, .065), (-.885, 0, .66, .25, .055)], power=.85, seg=16)], .024, 8, 460, 1)
add(pad, lambda p, n: CUSH.lerp(CUSHD, .75 * step(.1, -.7, n.z) + .5 * step(.09, .03, abs(p.y)) * step(-.2, -.6, p.x)), lambda p: {'tip': step(-.42, -.66, p.x), 'tongue': 1 - step(-.42, -.66, p.x)}, 'mouth', face)
for x, y in ((-.02, .0),): add(ball((x, y, 1.155), (.07, .07, .03), seg=8, rings=5), BRASS, 'tongue', 'horn', face)
for i in range(7): y = -.40 + i * .133; add(lock((.50, y, 1.25), (.47, y * 1.02, .98 if i in (1, 5) else 1.04), .062, .8, (1, 0, 0), 0, 6, 2), BONE.lerp(BARE, .2 * (i % 2)), 'teeth', 'horn', face)
for i in range(9): y = -.52 + i * .13; add(ball((-.705, y, .84), (.022, .032, .032), seg=6, rings=4), BRASS, 'body', 'horn', face)
T.settle([*T.flesh, *face], .004); E.build(rig, lean); face += E.parts
soft = [*E.parts, *T.wear(nightcap(lean(V((.60, .18, 2.27))), .29, (4, 6, 0), (1.35, -.85, .1)), bow(lean(V((.42, 0, 1.30))), .46))]
T.bake(soft, distance=.7)

# ---- paper: one strip, folded and folded back
CARD = lin(0xf2ead8)
card = lambda o, bone=None, c=CARD: add(o, c, bone, to=T.paper, hard=True)
card(side([(.52, 1.74), (.66, 1.74), (.70, 2.05), (.66, 2.30), (.52, 2.26), (.44, 1.95)], -.74, .74, cuts=[(1, -.37), (1, 0), (1, .37)]), 'head')
for v in T.paper[-1].data.vertices: v.co.z += .10 * (abs(abs(v.co.y) - .37) < .02) * (v.co.z > 2)
card(prism([(-.72, .56), (.60, .50), (.60, -.50), (-.72, -.56)], .76, .92, cuts=[(1, 0)]), 'body')
for s, n in zip(S, 'RL'):
	card(stick((.50, .49 * s, .80), (.61, .57 * s, 2.0), .13, .10, (1, 0, 0), .9, 2)); card(lathe([(.0, .0), (.17, .16), (.12, .36), (.0, .40)], 4, (.62, .585 * s, 2.14), (0, .22 * s, 1)), f'ear{n}')
	for k in 'fb': a, b, c = LEGS[k](s); w = bend(k, s, n); card(stick(a, b, .15, .15, (1, 0, 0), .8), w); card(stick(b + V((0, 0, .04)), V((c.x, c.y, 0)), .13, .13, (1, 0, 0), .7), w)
card(stick((.545, -.52, 1.28), (.545, .52, 1.28), .06, .18, (0, 0, 1)))
for x, y in spindles[::2] if 0 else ((.555, -.2), (.555, .2)): card(stick((x, y, 1.30), (x + .03, y * 1.1, 1.85), .16, .04, (1, 0, 0)))
T.settle(T.paper, .003); shade(T.paper, hide=[*T.flesh, *face], strength=.9, distance=.7)

# ---- iron: what they sit you in to answer questions
T.plates(clay('ihead', board(.015), .03, 2, 330, relax=1), seams((), (-.36, .36)), PAINT, 'head', gap=.17, stud=.034, low=1)
for o in posts(.022, 8): T.plates(o, seams((), (), (1.05, 1.60)), WOOD, gap=.14, stud=.030, thick=.012)
T.plates(rail(.015), seams((), (0,)), PAINT, gap=.16, stud=.030)
for x, y in spindles: add(rod(x, y, .008, 6), WOOD, to=T.iron)
T.plates(frame(.03), seams((-.12,), (0,)), PAINT, 'body', gap=.18, stud=.038, low=.7)
for s, n in zip(S, 'RL'):
	T.plates(knob(s, .012, 9), [], WOOD, f'ear{n}', low=9)
	for k in 'fb': T.plates(clay(f'i{k}{n}', leg(k, s, .02, 8), .03, 2, 100, relax=0), seams((), (), (LEGS[k](s)[1].z,)), WOOD, bend(k, s, n), gap=.13, stud=.030, thick=.014)
T.settle(T.iron, .004); shade(T.iron, hide=[*T.flesh, *face, *T.paper], distance=.7)

lump = freeze('ice', T.flesh + [pad], tris=260, pad=.095, close=.17, voxel=.055, icicles=((-.92, .10, .34), (-.90, -.16, .44), (-.72, -.5, .30), (-.40, -.62, .40), (-.05, -.58, .46), (.25, -.55, .34), (-.2, .3, .5), (.40, .10, .40), (.42, -.34, .30), (.0, -.2, .5)))
paint(lump, lin(0x9fd4e6)); T.weigh(lump, 'body')
T.finish('chair', lump)
for n in 'RL':
	for k in 'fb': c = rig.arm.pose.bones[f'{k}low{n}'].constraints.new('IK'); c.target = rig.arm; c.subtarget = f'{k}goal{n}'; c.chain_count = 2
exec(open(os.path.join(HERE, 'chair_acts.py')).read())
rig.bake([f'{k}{j}{n}' for k in 'fb' for j in ('up', 'low') for n in 'RL'])
export('chair')
