"""The bear: a hill that somebody put a face on. Harmless while it lies there, and it mostly lies there.
Rebuild: scripts/game/models/build.sh bear"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_a import *
fresh(); random.seed(11)
RUST, DARK, TIP, TAN, CREAM, GUM, BONE, INK, PAD = lin(0x84502f), lin(0x3c241d), lin(0xb87b45), lin(0xd0a873), lin(0xecdcb8), lin(0x7c3430), lin(0xf0e6d0), lin(0x1d1412), lin(0x6b3b38)

E = Eyes({s: V((-1.33, .205 * s, 1.385)) for s in S}, {s: V((-.88, .45 * s, .05)).normalized() for s in S}, .112, iris=0xc07a28, lid=RUST.lerp(DARK, .45), under=RUST.lerp(DARK, .15), upper=-38, pupil=.42, roll=10)
FRONT = {s: [V((-.42, .36 * s, 1.0)), V((-.30, .42 * s, .58)), V((-.46, .43 * s, .22)), V((-.62, .43 * s, .08))] for s in S}
BACK = {s: [V((.60, .32 * s, .86)), V((.46, .42 * s, .52)), V((.74, .40 * s, .22)), V((.58, .40 * s, .08))] for s in S}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.52, 0, .74), None), hips=('body', (.28, 0, 1.0), (.80, 0, 1.0)), chest=('body', (.28, 0, 1.0), (-.45, 0, 1.12)), neck=('chest', (-.55, 0, 1.28), (-.92, 0, 1.24)), head=('neck', (-.92, 0, 1.24), (-1.4, 0, 1.2)), jaw=('head', (-1.10, 0, 1.06), (-1.5, 0, .97)), fangs=('head', (-1.42, 0, 1.05), None), lowfangs=('jaw', (-1.38, 0, .985), None), tongue=('jaw', (-1.16, 0, 1.03), None), tail=('hips', (1.02, 0, 1.12), (1.2, 0, 1.16)), cap=('head', (-1.04, .02, 1.60), None), bow=('head', (-1.04, -.22, 1.60), None))
for s, n in zip(S, 'RL'):
	for k, leg, up in (('f', FRONT, 'chest'), ('b', BACK, 'hips')):
		p = leg[s]; bones |= {f'{k}up{n}': (up, p[0], p[1]), f'{k}low{n}': (f'{k}up{n}', p[1], p[2]), f'{k}flat{n}': (f'{k}low{n}', p[2], p[3]), f'{k}paw{n}': (f'{k}flat{n}', p[2], p[3]), f'{k}goal{n}': ('root', p[2], None)}
	bones[f'ear{n}'] = ('head', (-1.00, .32 * s, 1.50), None)
rig = Rig(bones | E.bones('head')); B = Beast('bear', rig, E)

def bulk(f=0.): return [ball((-.26, 0, 1.12), (.62 + f, .54 + f, .60 + f)), ball((-.16, 0, 1.55), (.46 + f, .36 + f, .33 + f)), tube([(-.1, 0, 1.0, .50 + f, .53 + f), (.36, 0, .96, .53 + f, .50 + f), (.74, 0, 1.0, .42 + f, .42 + f)]), ball((.70, 0, 1.02), (.42 + f, .45 + f, .43 + f)), tube([(-.42, 0, 1.30, .42 + f, .44 + f), (-.74, 0, 1.28, .38 + f, .38 + f), (-1.02, 0, 1.22, .33, .31)])]
def skull(): return [ball((-1.06, 0, 1.27), (.37, .43, .38)), *(ball((-1.10, .29 * s, 1.11), (.21, .18, .19)) for s in S), tube([(-1.20, 0, 1.15, .25, .20), (-1.40, 0, 1.12, .195, .165), (-1.52, 0, 1.125, .155, .14), (-1.58, 0, 1.135, .12, .11)], power=.85), *(ball(E.at[s] + V((.08, -.02 * s, .01)), (.13, .11, .115)) for s in S)]
def legs(f=0.):
	out = []
	for s in S:
		for (a, b, c, d), A, B_ in ((FRONT[s], (.22, .28), (.165, .18)), (BACK[s], (.24, .32), (.17, .20))):
			out += [tube([(*a, *(x + f for x in A)), (*b, B_[0] + f, B_[1] + f), (*c, .14 + f, .145 + f), (*(d + V((.02, 0, .03))), .15 + f, .12 + f)]), tube([(d.x + .12, d.y, .10, .15, .10), (d.x - .06, d.y, .09, .195, .092), (d.x - .16, d.y, .075, .17, .073)]), *(ball((d.x - .19 + .022 * j * j, d.y + j * .092, .062), (.085, .056, .060)) for j in (-1.5, -.5, .5, 1.5))]
	return out
def chin(): return [tube([(-1.08, 0, 1.02, .22, .10), (-1.28, 0, .985, .175, .080), (-1.43, 0, .985, .125, .062), (-1.49, 0, .99, .095, .045)], power=.85)]
def ear(s, f=0., seg=10): c = V((-.98, .365 * s, 1.60)); return clay('ear', [ball(c, (.085 + f, .175 + f, .175 + f), (0, 10, 22 * s), seg, 8)], .02, 0, 90), clay('inner', [ball(c + V((-.045, .01 * s, .0)), (.058, .115, .118), (0, 10, 22 * s), 8, 6)], .02, 0, 44)

skin = clay('skin', [*bulk(), *skull(), *legs()], voxel=.026, fillet=13, tris=3000, soft=2, keep=lambda p: max(step(-.8, -1.1, p.x) * .5, step(.24, .12, p.z) * .35))
def coat(p, n):
	w = noise.noise(p * 5) * .06; c = RUST.lerp(TIP, step(.2, .9, n.z) * .35).lerp(DARK, step(.95, .45, p.z + w) * .85)
	under = step(-.25, -.7, n.z) * step(.42, .58, p.z) * step(-.95, -.8, p.x); c = c.lerp(RUST.lerp(TIP, .55), under * .9)   # only seen when it stands up
	if p.x < -.80 and p.z > .85: c = RUST.lerp(TIP, .15).lerp(DARK, step(1.46, 1.60, p.z + w) * .45).lerp(TAN, step(-1.20, -1.30, p.x + w * .6 + abs(p.y) * .42 + max(0, p.z - 1.2) * 1.4))   # muzzle
	c = c.lerp(CREAM, step(.075, .045, abs(math.hypot(p.x + .30, p.y * .95) - .36) + w * .4) * step(-.36, -.46, p.x) * step(-.1, -.4, n.z) * step(.5, .6, p.z))   # and so is this pale half moon
	return c
B.hide(skin, coat, ['chest', 'hips', 'neck', 'head', *(f'{k}{j}{n}' for k in 'fb' for j in ('up', 'low', 'paw') for n in 'RL')])

for v in skin.data.vertices:   # paws are one piece with their claws
	if v.co.z < .15: x = [(k, s, n) for s, n in zip(S, 'RL') for k in 'fb' if s * v.co.y > 0 and (k == 'f') == (v.co.x < .1)][0]; [skin.vertex_groups[g.group].remove([v.index]) for g in list(v.groups)]; skin.vertex_groups[f'{x[0]}paw{x[2]}'].add([v.index], 1, 'REPLACE')

# ---- fur in slabs, like thatch: down the hump, along the flanks, over the elbows
M1, M2, M3 = (DARK.lerp(RUST, .3), RUST), (RUST.lerp(DARK, .4), TIP.lerp(RUST, .4)), (DARK, RUST.lerp(DARK, .4))
def slab(x, a, tx, ta, w, tone, r=(.40, .36), tr=(.56, .52), cz=1.42, tz=0, **k):
	"""A clump on the shoulders. a: degrees round the back from straight up."""
	p = lambda x, a, r, z: (x, math.sin(math.radians(a)) * r[0], cz + z + math.cos(math.radians(a)) * r[1]); n = p(0, a, (1, 1), -cz); B.tuft(p(x, a, r, 0), p(tx, ta, tr, tz), w, tone, up=n, flat=.40, bend=.16, **k)
for a in (0, 48, -48, 96, -96): slab(-.74, a, -.22, a * 1.02, .27, M1, (.33, .32), (.52, .50), 1.30, .06)
for a in (26, -26, 74, -74): slab(-.42, a, .16, a * 1.05, .29, M2, (.38, .36), (.52, .46), 1.44, .0)
for a in (0, 50, -50): slab(-.10, a, .52, a * 1.1, .29, M1, (.34, .36), (.50, .34), 1.44, -.08)
for s in S:
	for i, x in enumerate((-.36, -.14, .08, .30, .52)): k = i % 2; B.tuft((x, (.50 - .02 * k) * s, 1.02 + .06 * k), (x + .20, (.60 - .02 * i) * s, .50 + .06 * k), .17, (RUST.lerp(DARK, .25), DARK if k else DARK.lerp(RUST, .4)), up=(0, s, .25), flat=.36, bend=.10)
	for x, y, z, tx, ty, tz, w, t in ((.74, .42, 1.08, 1.00, .50, .60, .20, (RUST, DARK)), (.50, .45, 1.24, .96, .50, 1.02, .20, (RUST.lerp(DARK, .3), RUST)), (-.34, .44, .62, -.12, .50, .38, .12, M3), (.50, .44, .56, .72, .52, .40, .12, M3)): B.tuft((x, y * s, z), (tx, ty * s, tz), w, t, up=(0, s, .25), flat=.40)
	for x, z, tx, ty, tz in ((-1.04, 1.22, -.74, .60, 1.24), (-1.06, 1.08, -.82, .56, .86)): B.tuft((x, .34 * s, z), (tx, ty * s, tz), .15, (RUST, TIP), up=(0, s, .2), bone='head')
B.tuft((-1.14, .03, 1.60), (-1.00, .10, 1.82), .075, (DARK, DARK), bone='head'); B.tuft((-1.08, -.06, 1.62), (-.88, -.10, 1.79), .07, (DARK, DARK), bone='head')
B.tuft((1.0, 0, 1.18), (1.30, 0, 1.24), .13, M1, flat=.7, bone='tail')

# ---- head and hands
B.add(ball((-1.625, 0, 1.205), (.080, .130, .082), seg=12, rings=8), INK, 'head', 'horn')
B.add(tube([(-1.18, 0, 1.03, .18, .05), (-1.40, 0, 1.03, .145, .045), (-1.52, 0, 1.035, .10, .035)], seg=8, n=2), GUM, 'head', 'mouth')
B.add(clay('jaw', chin(), .02, 0, 240), lambda p, n: TAN if n.z < .6 else GUM, 'jaw')
B.add(tube([(-1.18, 0, 1.052, .12, .03), (-1.33, 0, 1.035, .10, .03), (-1.45, 0, 1.025, .06, .02)], seg=8, n=2), lin(0xc9655c), 'tongue', 'mouth')
def tooth(x, y, z, h, r, bone, d): B.add(lock((x, y, z), (x - .01, y, z + h * d), r, .9, (1, 0, 0), .08 * d, 5, 2), BONE, bone, 'horn')
for s in S:
	for i, (x, h) in enumerate(((-1.50, .13), (-1.41, .055), (-1.33, .06))): tooth(x, s * (.098 + i * .024), 1.045, h, .040, 'fangs', -1)
	for i, (x, h) in enumerate(((-1.43, .11), (-1.34, .055))): tooth(x, s * (.090 + i * .022), 1.01, h, .036, 'lowfangs', 1)
for s, n in zip(S, 'RL'):
	o, i = ear(s); B.add(o, DARK.lerp(RUST, .35), f'ear{n}', loose=.1); B.add(i, lin(0xa8685a), f'ear{n}', 'mouth')
	for k, leg in (('f', FRONT), ('b', BACK)):
		d = leg[s][3]; L = .19 if k == 'f' else .13
		for j in (-1.5, -.5, .5, 1.5): x = d.x - .245 + .022 * j * j; B.add(lock((x, d.y + j * .092, .085), (x - L, d.y + j * .104, .012), .046, .85, (0, 0, 1), .16, 4, 2), BONE, f'{k}paw{n}', 'horn')
	d = BACK[s][3]
	for x, y, r in ((.05, 0, .085), (-.13, -.095, .042), (-.155, 0, .046), (-.13, .095, .042)): B.add(ball((d.x + x, d.y + y, .010), (r, r * 1.05, .022), seg=8, rings=4), PAD, f'bpaw{n}', 'mouth')   # you see these when it sits
B.eyes(); B.wear(nightcap((-1.02, .02, 1.58), .29, (6, -4, 0), (1.45, -.7, .1)), bow((-1.10, -.24, 1.66), .44, (-.8, -.5, .35)))
B.shaded()

# ---- paper
def big(x, a, tx, w): p = lambda x, r: (x, math.sin(math.radians(a)) * r, 1.42 + math.cos(math.radians(a)) * r); return lock(p(x, .36), p(tx, .54), w, .4, (0, math.sin(math.radians(a)), math.cos(math.radians(a))), .12, 6, 3)
sheet = fold('fold', [*bulk(.01), *skull(), *legs(.01), *(big(-.66, a, -.14, .32) for a in (0, 70, -70)), *(big(-.18, a, .46, .34) for a in (34, -34))], 520, .03, 2, keep=lambda p: step(-1.0, -1.25, p.x) * .35 + step(.5, .3, p.z) * .5)
B.paper(sheet, pinned=[(fold('foldjaw', chin(), 34, .02, 0), 'jaw'), *((fold('pear', [ball((-.97, .375 * s, 1.62), (.07, .19, .19), (0, 10, 22 * s), 10, 6)], 28, .02, 0, even=False), f'ear{n}') for s, n in zip(S, 'RL'))])

# ---- iron: a safe with legs. Two great hoops, a lid along the spine, a collar
hull = clay('iron', [*bulk(.025), *skull(), *legs(.03), tube([(-.60, 0, 1.30, .50, .50), (-.44, 0, 1.30, .56, .56)], seg=20, tip=False), tube([(-.02, 0, 1.12, .60, .62), (.12, 0, 1.10, .60, .62)], seg=20, tip=False)], voxel=.03, fillet=4, tris=1250, even=True, relax=1, keep=lambda p: step(-.95, -1.25, p.x) * .3)
trunk = lambda c: c.z > .62 and c.x > -.72; leg = lambda c: c.z < .72
cuts = [(V((x, 0, 0)), V((1, 0, 0)), trunk) for x in (-.40, .05, .50)] + [(V((-.70, 0, 1.2)), V((1, 0, .12)), lambda c: c.x < -.4 and c.z > .7), (V((-1.30, 0, 1.2)), V((1, 0, -.25)), lambda c: c.x < -.95 and c.z > .8), (V((0, 0, 1.18)), V((0, 0, 1)), lambda c: c.x > -.72 and c.z > .7), (V((0, 0, .70)), V((0, 0, 1)), lambda c: True), (V((0, 0, .26)), V((0, 0, 1)), leg)]
B.iron(plate(hull, cuts, stud=.042, gap=.20, thick=.024), pinned=[(plate(clay('ironjaw', chin(), .02, 0, 110, even=True, swell=.012), [], low=9), 'jaw'), *((plate(ear(s, .012)[0], [], low=9), f'ear{n}') for s, n in zip(S, 'RL'))])
for o in [o for o in bpy.data.objects if o.name.startswith('inner') and o not in B.face]: bpy.data.objects.remove(o)
B.ice(tris=240, pad=.13, close=.28, voxel=.065, icicles=((-1.6, .05, .34), (-1.42, -.12, .28), (-1.2, .2, .34), (-.95, -.1, .4), (-.1, -.4, .3), (.12, .1, .34), (.3, -.35, .36), (1.02, .1, .4), (1.1, -.15, .34)))
B.done([(f'{k}low{n}', f'{k}goal{n}', 2) for k in 'fb' for n in 'RL'], [f'{k}flat{n}' for k in 'fb' for n in 'RL'])
