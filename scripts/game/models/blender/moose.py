"""The moose: hat stand in front, bath sponge for a nose. Never finished its breakfast and will talk through it.
Rebuild: scripts/game/models/build.sh moose"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_a import *
fresh(); random.seed(17)
COAT, DARK, TIP, SOCK, SNOUT, HORN, HORN2, GUM, BONE, INK, HOOF, WEED, WEED2 = lin(0x604638), lin(0x32252a), lin(0x8d6a50), lin(0xc4b295), lin(0xa58868), lin(0xdcc599), lin(0x94734c), lin(0x7c3430), lin(0xf0e6d0), lin(0x1d1412), lin(0x2c2422), lin(0x6f8238), lin(0x9caa48)

E = Eyes({s: V((-1.14, .205 * s, 1.93)) for s in S}, {s: V((-.80, .60 * s, .02)).normalized() for s in S}, .118, iris=0xb87a2c, lid=COAT.lerp(DARK, .35), under=COAT.lerp(TIP, .2), upper=-36, pupil=.42, roll=12)
FRONT = {s: [V((-.32, .25 * s, 1.30)), V((-.43, .27 * s, .74)), V((-.36, .28 * s, .17)), V((-.48, .28 * s, .06))] for s in S}
BACK = {s: [V((.58, .24 * s, 1.32)), V((.80, .27 * s, .76)), V((.68, .28 * s, .17)), V((.56, .28 * s, .06))] for s in S}
TINE = V((-1.12, -.56, 3.02))   # the point of the near antler where the nightcap goes
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.10, 0, 1.40), None), hips=('body', (.12, 0, 1.48), (.72, 0, 1.48)), chest=('body', (.12, 0, 1.48), (-.40, 0, 1.56)), neck=('chest', (-.46, 0, 1.62), (-.92, 0, 1.84)), head=('neck', (-.94, 0, 1.84), (-1.6, 0, 1.55)), jaw=('head', (-1.16, 0, 1.60), (-1.62, 0, 1.24)), tongue=('jaw', (-1.34, 0, 1.45), None), weed=('jaw', (-1.52, -.13, 1.34), None), bell=('head', (-1.10, 0, 1.50), None), drape=('head', (-.98, -.52, 2.50), None), tail=('hips', (.94, 0, 1.62), (1.05, 0, 1.45)), cap=('head', TINE, None), bow=('neck', (-.74, -.30, 1.52), None))
for s, n in zip(S, 'RL'):
	for k, leg, up in (('f', FRONT, 'chest'), ('b', BACK, 'hips')):
		p = leg[s]; bones |= {f'{k}up{n}': (up, p[0], p[1]), f'{k}low{n}': (f'{k}up{n}', p[1], p[2]), f'{k}flat{n}': (f'{k}low{n}', p[2], p[3]), f'{k}paw{n}': (f'{k}flat{n}', p[2], p[3]), f'{k}goal{n}': ('root', p[2], None)}
	bones[f'ear{n}'] = ('head', (-.90, .20 * s, 1.98), None)
rig = Rig(bones | E.bones('head')); B = Beast('moose', rig, E)

def bulk(f=0.): return [ball((-.24, 0, 1.52), (.46 + f, .37 + f, .46 + f)), ball((-.22, 0, 1.84), (.40 + f, .22 + f, .22 + f)), tube([(-.1, 0, 1.48, .35 + f, .38 + f), (.30, 0, 1.47, .33 + f, .34 + f), (.68, 0, 1.50, .28 + f, .30 + f)]), ball((.64, 0, 1.48), (.30 + f, .30 + f, .33 + f)), tube([(-.40, 0, 1.64, .27 + f, .36 + f), (-.68, 0, 1.74, .21 + f, .28 + f), (-.95, 0, 1.84, .19, .23)])]
def skull(): return [ball((-1.02, 0, 1.88), (.23, .215, .23)), tube([(-1.08, 0, 1.84, .195, .20), (-1.32, 0, 1.70, .165, .175), (-1.54, 0, 1.56, .20, .20), (-1.74, 0, 1.45, .245, .235), (-1.86, 0, 1.38, .22, .20), (-1.92, 0, 1.31, .16, .13)], seg=18), *(ball(E.at[s] + V((.07, -.03 * s, .0)), (.13, .10, .125)) for s in S)]
def legs(f=0.):
	out = []
	for s in S:
		for (a, b, c, d), A in ((FRONT[s], (.13, .19)), (BACK[s], (.15, .23))): out += [tube([(*a, *(x + f for x in A)), (*a.lerp(b, .55), .085 + f, .105 + f), (*b, .082 + f, .088 + f), (*b.lerp(c, .5), .052 + f, .056 + f), (*(c + V((-.01, 0, .02))), .066 + f, .072 + f)]), ball(b, .092 + f)]
	return out
def hoof(d, s, f=0.):
	"""Two toes, turned out a little."""
	return [tube([(d.x + .09, d.y + .045 * j, .17, .055 + f, .062 + f), (d.x + .04, d.y + .052 * j, .09, .062 + f, .080 + f), (d.x + .00, d.y + .058 * j, .015, .068 + f, .105 + f)], seg=7, n=1, side=(0, 1, 0), tip=False) for j in (-1, 1)]
def chin(f=0.): return [tube([(-1.14, 0, 1.56, .13 + f, .085 + f), (-1.36, 0, 1.42, .125 + f, .072 + f), (-1.56, 0, 1.27, .135 + f, .066 + f), (-1.68, 0, 1.18, .11 + f, .055 + f)])]
def antler(s, f=0., seg=12):
	"""A hand held up: a wrist, a palm wider than the head, and too many fingers. Its flat side looks out at the reader."""
	a = V((-.94, .13 * s, 2.02)); up = V((-.02, .50, .86) if s > 0 else (.06, -.26, .95)).normalized(); wide = V((.86, -.14 if s > 0 else -.42, .06)); wide = (wide - up * wide.dot(up)).normalized(); w = lambda u, v, k=0.: a + V((0, .20 * s, .03)) + up * u + wide * v + up.cross(wide) * (k * s)
	out = [tube([(*a, .062 + f, .062 + f), (*(a + V((-.02, .17 * s, .03))), .055 + f, .055 + f), (*w(.10, -.02), .075 + f, .06 + f), (*w(.24, .0), .15 + f, .055 + f)], seg=8, n=3, side=wide), tube([(*w(.18, .0), .14 + f, .05 + f), (*w(.40, .03), .30 + f, .042 + f), (*w(.62, .07), .33 + f, .036 + f), (*w(.82, .12), .22 + f, .028 + f)], seg=seg, n=3, side=wide)]
	for (u, v), (U, V_), r in (((.26, -.12), (.24, -.44), .046), ((.42, -.26), (.56, -.58), .050), ((.62, -.24), (.92, -.46), .052), ((.78, -.08), (1.16, -.16), .052), ((.84, .12), (1.20, .16), .050), ((.74, .30), (1.02, .46), .046), ((.52, .30), (.66, .54), .042)): out.append(tube([(*w(u, v), r + f), (*w(mix(u, U, .55), mix(v, V_, .55) , .03), r * .72 + f), (*w(U, V_, .10), .012 + f * .5)], seg=7, n=2, side=wide))
	return out
A0 = {s: V((-.94, .13 * s, 2.02)) for s in S}

skin = clay('skin', [*bulk(), *skull(), *legs()], voxel=.022, fillet=11, tris=2500, soft=2, keep=lambda p: max(step(-.9, -1.2, p.x) * .30, step(1.1, .9, p.z) * .22))
def coat(p, n):
	w = noise.noise(p * 5) * .05; c = COAT.lerp(TIP, step(.2, .9, n.z) * step(1.6, 1.9, p.z) * .55).lerp(DARK, step(.0, -.8, n.z) * .5)
	c = c.lerp(DARK, step(1.36, 1.08, p.z + w) * .85).lerp(SOCK, step(.98, .86, p.z + w)).lerp(DARK, step(.11, .07, abs(p.z - .74 + w * .5)) * .35)
	if p.x < -.8 and p.z > 1.1: c = COAT.lerp(TIP, .25).lerp(DARK, step(2.0, 2.12, p.z) * .4).lerp(SNOUT, step(-1.40, -1.58, p.x + w * 1.5)).lerp(SOCK, step(-1.80, -1.92, p.x) * .5 + step(1.36, 1.26, p.z) * .4)
	return c
B.hide(skin, coat, ['chest', 'hips', 'neck', 'head', *(f'{k}{j}{n}' for k in 'fb' for j in ('up', 'low') for n in 'RL')])

# ---- a mane like a worn brush, a beard on a string, trousers
for (x, z), (tx, tz), w in (((-.96, 2.03), (-.62, 2.20), .13), ((-.72, 1.98), (-.34, 2.20), .16), ((-.44, 1.98), (.04, 2.18), .18), ((-.14, 1.98), (.40, 2.02), .18), ((.18, 1.80), (.68, 1.88), .16)): B.tuft((x, 0, z), (tx, 0, tz), w, (DARK, COAT.lerp(DARK, .4)), flat=.5, bend=.12)
for s in S:
	for (x, y, z), (tx, ty, tz), w, t in (((-.66, .20, 1.86), (-.26, .32, 1.92), .15, (DARK, COAT)), ((-.42, .24, 1.84), (.08, .36, 1.78), .17, (COAT.lerp(DARK, .5), TIP)), ((-.70, .20, 1.66), (-.34, .36, 1.60), .15, (COAT.lerp(DARK, .3), TIP)), ((-.30, .33, 1.38), (-.12, .36, 1.00), .15, (COAT, DARK)), ((-.06, .33, 1.30), (.10, .34, .98), .14, (COAT.lerp(DARK, .4), DARK)), ((.62, .27, 1.42), (.86, .34, 1.02), .17, (COAT, DARK)), ((.50, .28, 1.62), (.92, .30, 1.42), .15, (COAT.lerp(DARK, .3), COAT))): B.tuft((x, y * s, z), (tx, ty * s, tz), w, t, up=(0, s, .25))
B.tuft((-.52, 0, 1.36), (-.44, 0, .96), .19, (COAT, DARK), up=(-1, 0, 0), flat=.5)
B.tuft((-1.10, 0, 1.56), (-1.02, 0, 1.12), .10, (COAT, DARK), up=(-1, 0, 0), flat=.8, bone='bell'); B.tuft((-1.05, .02, 1.52), (-.92, .03, 1.22), .075, (DARK, DARK), up=(-1, 0, 0), flat=.8, bone='bell')
B.tuft((.90, 0, 1.64), (1.08, 0, 1.30), .10, (COAT, DARK), up=(1, 0, .3), flat=.6, bone='tail')
for s, n in zip(S, 'RL'):
	tone = lambda p, m, s=s: HORN2.lerp(HORN, step(.10, .75, (p - A0[s]).length)).lerp(BONE, step(1.0, 1.35, (p - A0[s]).length) * .6)
	B.add(clay('antler', antler(s), .018, 5, 430, soft=1), tone, 'head')
	at, tip, up = V((-.90, .20 * s, 1.97)), V((-.60, .60 * s, 1.93)), V((-.55, -.2 * s, .75)); B.add(lock(at, tip, .115, .5, up, -.10, 8, 5), COAT.lerp(DARK, .3), f'ear{n}', loose=lambda p, at=at: clamp((p - at).length / .5) * .5); B.add(lock(at + up * .035 + V((-.03, .05 * s, 0)), tip + up * .03 - V((.05, .06 * s, 0)), .07, .3, up, -.10, 6, 3), SNOUT, f'ear{n}', 'mouth')
	for k, leg in (('f', FRONT), ('b', BACK)):
		for o in hoof(leg[s][3], s): B.add(o, HOOF, f'{k}paw{n}', 'horn')
	B.add(ball((-1.835, .205 * s, 1.475), (.060, .034, .082), (0, 30, 24 * s), 8, 6), INK, 'head', 'horn')
# ---- breakfast
B.add(tube([(-1.22, 0, 1.585, .13, .035), (-1.46, 0, 1.43, .13, .035), (-1.74, 0, 1.26, .13, .03)], seg=8, n=2), GUM, 'head', 'mouth')
B.add(clay('jaw', chin(), .02, 0, 230), lambda p, n: GUM if n.x * -.55 + n.z * .83 > .72 else SNOUT.lerp(SOCK, .4), 'jaw')
B.add(tube([(-1.26, 0, 1.55, .09, .028), (-1.48, 0, 1.385, .085, .028), (-1.63, 0, 1.265, .05, .02)], seg=8, n=2), lin(0xc9655c), 'tongue', 'mouth')
for y in (-.075, -.025, .025, .075): B.add(lock((-1.655, y, 1.205), (-1.70, y * 1.1, 1.325), .034, .55, (-1, 0, .6), 0, 5, 2), BONE, 'jaw', 'horn')
for y in (-.036, .036): B.add(lock((-1.76, y, 1.28), (-1.775, y, 1.165), .044, .5, (-1, 0, 0), 0, 5, 2), BONE, 'head', 'horn')
def ribbon(at, *steps, w=.035, bone='weed', c=WEED):
	p = [V(at)]; [p.append(p[-1] + V(q)) for q in steps]; o = tube([(*q, w * (1.1 if 0 < i < len(p) - 1 else .55), .010) for i, q in enumerate(p)], seg=4, n=2, side=(.8, -.6, 0)); B.add(o, lambda p, n: c.lerp(WEED2, step(-.2, .8, n.z)), bone, 'cloth')
ribbon((-1.50, -.10, 1.375), (-.02, -.08, .0), (.03, -.04, -.16), (-.03, .01, -.20), (.02, 0, -.12)); ribbon((-1.40, -.10, 1.44), (-.01, -.07, -.02), (.03, -.02, -.14), (.03, 0, -.12), c=WEED2); ribbon((-1.60, -.09, 1.30), (-.05, -.06, .0), (-.01, -.02, -.12), (-.05, 0, -.12), w=.03); ribbon((-1.48, .10, 1.38), (-.03, .08, .0), (.0, .03, -.18), (-.05, 0, -.10))
ribbon((-.92, -.42, 2.56), (-.03, -.16, .02), (-.04, -.05, -.16), (.05, .02, -.22), (-.04, 0, -.20), (.02, 0, -.10), w=.042, bone='drape'); ribbon((-.78, -.48, 2.62), (.0, -.14, .0), (.03, -.04, -.18), (-.03, .01, -.20), w=.036, bone='drape', c=WEED2)
for (x, z), r in (((-1.00, 2.28), .055), ((-.80, 2.34), .045)): o = ball((x, -.67, z + .04), (r * 1.5, .012, r), (0, 25, 0), 7, 4); B.add(o, WEED2, 'drape', 'cloth')
B.eyes(); B.wear(nightcap(TINE - V((0, 0, .10)), .23, (14, -6, 0), (1.35, -.5, .0)), bow((-.76, -.33, 1.50), .46, (-.45, -.88, .1)))
B.shaded()

# ---- paper
horns = [fold('phorn', antler(s, .012), 84, .024, 0, even=False) for s in S]
sheet = fold('fold', [*bulk(.01), *skull(), *legs(.014), lock((-.80, 0, 1.94), (.02, 0, 2.24), .24, .4, (0, 0, 1), .12, 6, 3)], 420, .026, 2, keep=lambda p: step(-.9, -1.2, p.x) * .30 + step(1.1, .9, p.z) * .45)
B.paper(sheet, pinned=[(fold('foldjaw', chin(), 34, .02, 0), 'jaw'), *((o, 'head') for o in horns), *((lock((-.90, .20 * s, 1.97), (-.58, .62 * s, 1.93), .13, .3, (-.55, -.2 * s, .75), -.08, 4, 2), f'ear{n}') for s, n in zip(S, 'RL'))])

# ---- iron: a stove on four pokers, with fire irons for antlers
hull = clay('iron', [*bulk(.025), *skull(), *legs(.018), tube([(-.62, 0, 1.70, .27, .34), (-.50, 0, 1.68, .32, .40)], seg=18, tip=False)], voxel=.026, fillet=4, tris=960, even=True, relax=1, keep=lambda p: step(-.95, -1.25, p.x) * .25 + step(1.1, .9, p.z) * .2)
trunk = lambda c: c.z > 1.14 and c.x > -.62; leg = lambda c: c.z < 1.2
cuts = [(V((x, 0, 0)), V((1, 0, 0)), trunk) for x in (-.34, .06, .44)] + [(V((-.60, 0, 1.7)), V((1, 0, .30)), lambda c: -.95 < c.x < -.3 and c.z > 1.2), (V((-1.26, 0, 1.7)), V((1, 0, .5)), lambda c: c.x < -.95 and c.z > 1.2), (V((-1.62, 0, 1.5)), V((1, 0, .5)), lambda c: c.x < -1.3 and c.z > 1.2), (V((0, 0, 1.58)), V((0, 0, 1)), trunk), (V((0, 0, 1.14)), V((0, 0, 1)), lambda c: True), (V((0, 0, .86)), V((0, 0, 1)), leg)]
B.iron(plate(hull, cuts, stud=.036, gap=.18), pinned=[(plate(clay('ironjaw', chin(.012), .02, 0, 100, even=True), [], low=9), 'jaw'), *((plate(clay('ihorn', antler(s, .010), .02, 2, 200, relax=1), [(A0[s] + V((0, .20 * s, .33)), V((0, .5 * s, .85)), lambda c: True)], stud=.026, gap=.12), 'head') for s in S), *((plate(lock((-.90, .20 * s, 1.97), (-.58, .62 * s, 1.93), .12, .35, (-.55, -.2 * s, .75), -.08, 6, 3), [], low=9), f'ear{n}') for s, n in zip(S, 'RL'))])
B.ice(also=[o for o in B.face if 'paw' in o.vertex_groups[0].name], tris=330, pad=.10, close=.20, voxel=.06, icicles=((-1.8, .08, .40), (-1.62, -.1, .34), (-1.4, .05, .3), (-.95, .3, .34), (-.9, -.62, .4), (-1.1, .7, .36), (-.7, -.8, .3), (.0, .1, .44), (.25, -.15, .5), (.42, .1, .4), (1.02, .02, .4)))
B.done([(f'{k}low{n}', f'{k}goal{n}', 2) for k in 'fb' for n in 'RL'], [f'{k}flat{n}' for k in 'fb' for n in 'RL'])
