"""The kettle: a heron's neck for a spout, a lid pulled down like a cap, and embers in its belly.
Rebuild: scripts/game/models/build.sh kettle"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_b import *
fresh(); random.seed(3)
ENAMEL, DARK, PALE, CREAM, SOOT, EMBER, WIRE, GRIP, STEAM = lin(0x4f7463), lin(0x26382f), lin(0x86a690), lin(0xeaddb9), lin(0x1f1b1a), lin(0xe2641c), lin(0x2c2a2b), lin(0x5d4236), lin(0xf4efe2)
CX = .16; BACK = .36                                                       # drawn round the pot, then moved back so that spout and pot balance about the middle
SPOUT = [(-.20, 0, .60, .32), (-.62, 0, .62, .28), (-.96, 0, .82, .205), (-1.09, 0, 1.16, .155), (-1.20, 0, 1.47, .135), (-1.42, 0, 1.63, .145), (-1.60, 0, 1.63, .165)]
CURVE = [V(p[:3]) for p in spline(SPOUT, 8)]; RAD = [p[3] for p in spline(SPOUT, 8)]
def lean(p):
	"""Dropped once, on its near side, and set down crooked."""
	x, y, z = p; w = noise.noise_vector(V((x * 1.4, y * 1.4, z * 1.2)) + V((9, 2, 4))) * .035 * min(1, z / .4); return V((x + BACK + w.x, y + w.y + .04 * math.sin(z * 1.8) * min(1, z), z + w.z))
EC = {s: V((-.455, .315 * s, 1.085)) for s in S}
E = Eyes(EC, {s: V((-.90, .42 * s, .05)).normalized() for s in S}, .185, white=0xf3e6c2, iris=0xc98a2e, lid=ENAMEL.lerp(DARK, .45), under=ENAMEL.lerp(DARK, .25), upper=-36, lower=52, pupil=.40, roll=7)
J = {'sp0': V((-.66, 0, .64)), 'sp1': V((-1.06, 0, 1.06)), 'sp2': V((-1.24, 0, 1.52))}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (CX, 0, .20), None), sp0=('body', J['sp0'], None), sp1=('sp0', J['sp1'], None), sp2=('sp1', J['sp2'], None), jaw=('sp2', (-1.52, 0, 1.58), None), teeth=('sp2', (-1.66, 0, 1.62), None), tongue=('jaw', (-1.52, 0, 1.60), None), lid=('body', (.56, 0, 1.36), None), knob=('lid', (.10, 0, 1.62), None), bail=('body', (CX, 0, 1.18), None), cap=('lid', (.10, 0, 1.70), None), bow=('sp1', (-1.10, -.14, 1.06), None))
FOOT = dict(R=V((-.26, .46, 0)), L=V((-.26, -.46, 0)), B=V((.66, 0, 0)))
for k, a in FOOT.items(): bones[f'foot{k}'] = ('root', a + V((0, 0, .30)), None)
for i in range(4): bones[f'puff{i}'] = ('sp2', (-1.86, 0, 1.64), None)
bones |= E.bones('body'); rig = Rig({k: (p, lean(V(h)), None) for k, (p, h, t) in bones.items()})
def sway(p):
	"""The pot is stiff. The spout is a neck of three joints."""
	d, i = min(((p - c).length / RAD[i], i) for i, c in enumerate(CURVE)); t = i / (len(CURVE) - 1)
	if d > 1.7 or math.hypot(p.x - CX, p.y) < .62: return {'body': 1}
	a, b, c = step(.14, .32, t), step(.42, .58, t), step(.68, .82, t); return dict(body=1 - a, sp0=a * (1 - b), sp1=b * (1 - c), sp2=c)
T = Making(rig, sway, lean); add = T.add; face = T.face

# ---- the parts
POT = [(.0, .20), (.50, .20), (.62, .25), (.765, .44), (.82, .68), (.77, .92), (.63, 1.12), (.50, 1.24), (.46, 1.27), (.0, 1.27)]
pot = lambda k=30, f=0.: lathe([(r + f * (r > 0), z) for r, z in POT], k, (CX, 0, 0))
neck = lambda f=0., seg=16, n=5: tube([(x, y, z, r + f) for x, y, z, r in SPOUT], seg=seg, n=n)
def tilt(o, a=-8, at=(CX, 0, 1.30)): o.data.transform(M.Translation(V(at)) @ M.Rotation(math.radians(a), 4, 'Y') @ M.Translation(-V(at))); return o  # the lid sits forward, over its eyes
LIDP = [(.0, 1.25), (.58, 1.25), (.665, 1.27), (.675, 1.31), (.63, 1.345), (.50, 1.40), (.32, 1.485), (.12, 1.52), (.0, 1.525)]
hat = lambda k=22, f=0.: tilt(lathe([(r + f * (r > 0), z + f * (z > 1.3)) for r, z in LIDP], k, (CX - .05, 0, .02)))
def bill(f=0., seg=10): return tube([(-1.50, 0, 1.655, .15 + f, .085 + f), (-1.70, 0, 1.675, .185 + f, .07 + f), (-1.90, 0, 1.655, .20 + f, .055 + f), (-2.02, 0, 1.61, .15 + f, .04 + f)], seg=seg, n=2)
def under(f=0., seg=10): return tube([(-1.48, 0, 1.575, .13 + f, .06 + f), (-1.68, 0, 1.555, .15 + f, .05 + f), (-1.88, 0, 1.555, .15 + f, .04 + f)], seg=seg, n=2)
def paw(k, f=0., seg=9): a = FOOT[k]; o = V((a.x - CX, a.y, 0)).normalized(); return tube([(*(a + V((0, 0, .34))), .13 + f), (*(a + o * .10 + V((0, 0, .20))), .095 + f), (*(a + o * .20 + V((0, 0, .085))), .10 + f), (*(a + o * .30 + V((0, 0, .075))), .085 + f, .07 + f)], seg=seg, n=2)
chip = lambda p: noise.noise(p * 5.2 + V((2, 7, 1))) + .5 * noise.noise(p * 11)
def enamel(p, n):
	c = ENAMEL.lerp(DARK, .5 * step(.1, -.7, n.z)).lerp(PALE, .75 * step(.25, .95, n.z) * step(-.4, .3, noise.noise(p * 2.2)))
	c = c.lerp(SOOT, step(.62, .24, p.z + .16 * noise.noise(p * 4)) * .92)                           # years on the fire
	return SOOT.lerp(c, .25) if chip(p) > .50 else c                                                # and years of being knocked about
sock = lambda f=0.: [ball(EC[s] + V((.075, -.02 * s, .0)), .205 + f) for s in S]
skin = clay('pot', [pot(), neck(), *sock()], .02, 12, 2600, 1, keep=lambda p: .45 * step(-.7, -1.1, p.x)); add(skin, enamel)
def prad(z):
	for (r0, z0), (r1, z1) in zip(POT[1:], POT[2:]):
		if z0 <= z <= z1: return mix(r0, r1, (z - z0) / (z1 - z0))
hoop = lambda z0, z1, k=34, f=.0: lathe([(prad(z0) - .03, z0), (prad(z0) + .013 + f, z0), (prad((z0 + z1) / 2) + .018 + f, (z0 + z1) / 2), (prad(z1) + .013 + f, z1), (prad(z1) - .03, z1), (prad(z0) - .03, z0)], k, (CX, 0, 0))
add(hoop(.80, .92), lambda p, n: SOOT if chip(p) > .46 else CREAM.lerp(ENAMEL, .2 * step(0, -.4, noise.noise(p * 5))), 'body'); add(hoop(.715, .75), CREAM.lerp(ENAMEL, .3), 'body')
add(hat(), lambda p, n: SOOT if 1.0 < p.z < 1.345 and p.z < 1.34 and n.z < .35 else enamel(p, n), 'lid'); add(clay('bill', [bill()], .018, 0, 200), lambda p, n: enamel(p, n).lerp(SOOT, .55 * step(-1.8, -2.0, p.x)), 'sp2'); add(clay('under', [under()], .018, 0, 150), lambda p, n: ENAMEL.lerp(DARK, .55), 'jaw')
add(ringof((-1.55, 0, 1.63), .165, .03, 14, 5, (1, 0, .02)), SOOT.lerp(DARK, .5), 'sp2')
for k in 'RLB': add(paw(k), lambda p, n: SOOT.lerp(ENAMEL, .25 * step(.0, .8, n.z)), f'foot{k}')

# ---- hot by nature: it glows from below, and it never quite stops steaming
add(lathe([(.0, .13), (.46, .13), (.585, .17), (.60, .215), (.545, .235), (.0, .235)], 18, (CX, 0, 0)), lambda p, n: EMBER.lerp(lin(0xf3a62c), step(.0, .5, noise.noise(p * 7))), 'body', 'lamp', face)
for i in range(4): add(ball((-1.86, .02 * (i % 2), 1.64), (.13, .12, .12), (i * 40, 0, 0), 7, 5), STEAM, f'puff{i}', 'eye', face)
# ---- face
add(tube([(-1.50, 0, 1.615, .115, .03), (-1.88, 0, 1.612, .13, .028)], seg=8, n=1), GUM, 'sp2', 'mouth', face)
add(tube([(-1.52, 0, 1.605, .06, .018), (-1.72, 0, 1.60, .07, .018), (-1.90, 0, 1.60, .045, .014)], seg=7, n=2), lin(0xc9655c), 'tongue', 'mouth', face)
for s in S:
	for i, x in enumerate((-1.92, -1.80, -1.68)): add(lock((x, s * (.13 + .012 * i), 1.63), (x - .01, s * (.13 + .012 * i), 1.63 - (.13 if i == 0 else .085)), .038, .9, (1, 0, 0), 0, 5, 2), BONE, 'teeth', 'horn', face)
add(ball((.105, 0, 1.60), (.115, .115, .095), seg=11, rings=7), SOOT, 'lid', 'pupil', face)
bail = [(CX, .74, 1.16), (CX, .80, 1.42), (CX, .70, 1.80), (CX, .42, 2.02), (CX, 0, 2.09), (CX, -.42, 2.02), (CX, -.70, 1.80), (CX, -.80, 1.42), (CX, -.74, 1.16)]
wire = lambda r, k, seg: tube([(*p, r) for p in bail], seg=seg, n=k, side=(1, 0, 0))
add(wire(.036, 2, 6), WIRE, 'bail', 'pupil', face)
grip = lambda f=0., seg=9: tube([(CX, .36, 2.045, .055 + f), (CX, .22, 2.075, .082 + f), (CX, 0, 2.09, .088 + f), (CX, -.22, 2.075, .082 + f), (CX, -.36, 2.045, .055 + f)], seg=seg, n=1, side=(1, 0, 0))
add(grip(), lambda p, n: GRIP.lerp(SOOT, .5 * step(.2, -.8, n.z)), 'bail')
for s in S: add(ball((CX, .745 * s, 1.16), (.085, .06, .085), seg=9, rings=6), WIRE, 'body', 'pupil', face)
T.settle([*T.flesh, *face]); E.build(rig, lean); face += E.parts
puffs = [o for o in face if o.vertex_groups[0].name[:4] == 'puff']; lidded = [o for o in [*T.flesh, *face] if o.vertex_groups[0].name == 'lid']
soft = [*E.parts, *puffs, *T.wear(nightcap(lean(V((.06, 0, 1.56))), .30, (0, -10, 0), (1.35, -.75, .1)), bow(lean(V((-1.14, -.17, 1.06))), .42, (-.55, -.84, .1)))]
T.bake(soft, lidded, distance=.7)

# ---- paper: a pot folded by somebody patient
CARD = lin(0xf2ead8)
card = lambda o, bone=None, c=CARD: add(o, c, bone, to=T.paper, hard=True)
card(lathe([(.0, .20), (.60, .20), (.84, .66), (.50, 1.27), (.0, 1.27)], 8, (CX, 0, 0)), 'body')
card(tube([(-.40, 0, .62, .30), (-.92, 0, .78, .22), (-1.10, 0, 1.22, .165), (-1.24, 0, 1.52, .15), (-1.58, 0, 1.63, .165)], seg=4, n=1, tip=False))
card(tilt(lathe([(.0, 1.26), (.64, 1.27), (.10, 1.56), (.0, 1.56)], 8, (CX - .05, 0, .02))), 'lid'); card(tube([(-1.50, 0, 1.66, .16, .06), (-1.90, 0, 1.66, .21, .05), (-2.04, 0, 1.61, .12, .02)], seg=4, n=1, tip=False), 'sp2'); card(tube([(-1.50, 0, 1.57, .13, .04), (-1.90, 0, 1.555, .14, .03)], seg=4, n=1, tip=False), 'jaw')
for k, a in FOOT.items(): o = V((a.x - CX, a.y, 0)).normalized(); card(lock(a + V((0, 0, .36)), a + o * .32, .15, .6, o, 0, 4, 2), f'foot{k}')
card(grip(.02, 4), 'bail'); T.settle(T.paper); shade(T.paper, hide=[*T.flesh, *face], strength=.9, distance=.7)

# ---- iron: a boiler with a gun for a nose
T.plates(lathe([(r + .012 * (r > 0), z) for r, z in POT], 18, (CX, 0, 0)), seams((CX,), (0,), (.50, .98)), ENAMEL, 'body', gap=.19, stud=.040, thick=.012, low=.22)
T.plates(clay('isock', sock(.012), .03, 0, 160), [], ENAMEL, 'body', low=9); T.plates(neck(.016, 10, 2), [(V((-.60, 0, .62)), V((1, 0, 0)), lambda c: True), (J['sp0'] + V((-.24, 0, .14)), V((.55, 0, -.8)), lambda c: c.x < -.7), (J['sp1'] + V((-.06, 0, .12)), V((.2, 0, -1)), lambda c: True), (V((-1.36, 0, 1.6)), V((1, 0, -.3)), lambda c: c.z > 1.2)], ENAMEL, gap=.15, stud=.032, thick=.012, low=.3)
T.plates(hat(14, .014), seams((), (0,)), ENAMEL, 'lid', gap=.17, stud=.036, thick=.01); T.plates(bill(.012, 8), [], ENAMEL, 'sp2', low=9); T.plates(under(.012, 8), [], ENAMEL, 'jaw', low=9); add(ringof((-1.55, 0, 1.63), .175, .038, 10, 5, (1, 0, .02)), SOOT, 'sp2', to=T.iron)
for k in 'RLB': add(paw(k, .015, 7), SOOT, f'foot{k}', to=T.iron)
add(grip(.012, 7), SOOT, 'bail', to=T.iron); T.settle(T.iron); shade(T.iron, hide=[*T.flesh, *face, *T.paper], distance=.7)

lump = freeze('ice', T.flesh, tris=250, pad=.10, close=.14, voxel=.055, icicles=((-1.59, 0.06, 0.34), (-1.42, -0.10, 0.46), (-1.19, 0.08, 0.36), (-0.96, -0.05, 0.42), (-0.72, -0.12, 0.30), (-0.19, -0.40, 0.24), (0.31, -0.74, 0.30), (0.76, -0.76, 0.34), (1.16, -0.50, 0.28), (0.56, -0.72, 1.00), (0.51, 0.40, 0.40)))
paint(lump, lin(0x9fd4e6)); T.weigh(lump, lambda p: sway(p - V((BACK, 0, 0))))
T.finish('kettle', lump)
exec(open(os.path.join(HERE, 'kettle_acts.py')).read())
export('kettle')
