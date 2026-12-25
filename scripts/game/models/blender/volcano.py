"""The volcano: sleeps with its mouth open. What it dribbles is not spit.
Rebuild: scripts/game/models/build.sh volcano"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_c import *
fresh(); random.seed(5)
ROCK, DARK, EARTH, MOSS, ASH, GUM, LAVA, HOT, CRUST, INK, BONE, SMOKE, LEAF = lin(0x7a5f63), lin(0x43343b), lin(0x9a7a56), lin(0x7f8a3f), lin(0xa38a80), lin(0x7c3528), lin(0xff7a1c), lin(0xffc04a), lin(0x5a2a22), lin(0x1d1714), lin(0xd9c7a8), lin(0x8d807c), lin(0x5c7038)
E = Eyes({s: V((-.985, .385 * s, 1.40)) for s in S}, {s: V((-.90, .42 * s, .02)).normalized() for s in S}, .205, white=0xf5e6c0, iris=0xc9641e, lid=lin(0x9a6a5c), under=ROCK.lerp(DARK, .2), upper=-22, lower=48, pupil=.40, slit=1.15, roll=-9)
TOP = 2.12; MID = V((.04, 0, TOP - .14)); HINGE = V((-.30, 0, .62))
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.1, 0, .02), None), chest=('body', (.1, 0, .55), None), head=('chest', (.0, 0, 1.05), None), crown=('head', (.03, 0, 1.70), None), jaw=('chest', HINGE, None), nose=('head', (-1.02, 0, 1.12), None), brow=('head', (-.86, 0, 1.58), None), lake=('crown', MID, None), bubble=('lake', MID + V((0, 0, .02)), None), spout=('crown', MID, None), bombs=('crown', MID, None), drool=('jaw', (-1.60, -.24, .66), None), cap=('crown', (.16, -.52, TOP - .02), None), bow=('head', (-.86, -.05, 1.78), None))
for i in range(3): bones[f'puff{i}'] = ('crown', MID + V((0, 0, .1)), None)
rig = Rig(bones | E.bones('head'))
def soft_(p): a, b, c = step(.2, .75, p.z), step(.78, 1.2, p.z), step(1.55, 1.95, p.z); return dict(body=1 - a, chest=a * (1 - b), head=b * (1 - c), crown=c)
B = Bench(rig, soft_); flesh, face, paper, iron = [], [], [], []

# ---- the mountain: slumped to one side, with a face it has had for a while
def cone(k=40, g=0., gully=.085, rough=.12): return crag(k, [(z, r + g, x, y) for z, r, x, y in ((-.04, 1.72, .08, 0), (.22, 1.52, .08, 0), (.55, 1.27, .07, 0), (.95, 1.05, .05, 0), (1.35, .88, .03, 0), (1.70, .74, .02, 0), (1.98, .655, .03, 0), (TOP + .02, .64, .04, 0))], gully, 9, rough, 2.0)
def features(g=0.):
	"""Brow, nose bridge, cheeks, and the sockets that the eyes sit in."""
	return [tube([(-.60, .74, 1.33, .09 + g, .09 + g), (-.93, .46, 1.665, .12 + g, .11 + g), (-1.00, 0, 1.60, .12 + g, .10 + g), (-.93, -.46, 1.665, .12 + g, .11 + g), (-.60, -.74, 1.33, .09 + g, .09 + g)], seg=10, n=3, side=(1, 0, 0)), *(ball(E.at[s] + V((.10, .02 * s, .0)), (.26 + g, .27 + g, .25 + g)) for s in S), tube([(-1.02, .0, 1.55, .13 + g, .10 + g), (-1.10, 0, 1.25, .17 + g, .12 + g)], seg=10, side=(0, 1, 0)), *(ball((-.72, .56 * s, .99), (.38 + g, .34 + g, .24 + g)) for s in S)]
gap = lambda g=0.: tube([(-2.6, 0, .42 - g, 1.25, .40), (-1.2, 0, .44 - g, 1.05, .40), (-.45, 0, .46 - g, .78, .30)], power=.4, tip=False, seg=20)
bowl = lambda: turned([(0, .40), (.5, .56)], 20, MID + V((0, 0, -.12)), (0, 0, 1))
def rim():
	"""Broken teeth of rock round the top, high at the back."""
	out = []
	for i in range(9): a = math.tau * (i + .3) / 9; h = .10 + .07 * math.sin(i * 2.3) + .06 * math.cos(a); p = V((.04 + .60 * math.cos(a), .60 * math.sin(a), TOP)); out.append(ball(p, (.14, .15, .10 + h), (0, 0, math.degrees(a)), 10, 6))
	return out
def rocky(p, n):
	w = noise.noise(p * 2.6) * .5 + noise.noise(p * 7) * .25; w += .22 * math.sin(9 * math.atan2(p.y, p.x - .05) + 5.1 + 1.2 * math.sin(p.z * 2)) * step(.1, .5, p.z) * step(1.95, 1.6, p.z) * (0 if p.x < -.7 else 1); c = ROCK.lerp(DARK, clamp(.18 + w * .9)); c = c.lerp(EARTH, step(.85, .15, p.z + w * .4) * .85); c = c.lerp(MOSS, step(.32, .08, p.z + w * .25) * .9); c = c.lerp(ASH, step(1.5, 1.85, p.z + w * .4) * .6)
	c = c.lerp(DARK, .75 * step(1.92, 2.1, p.z + w * .12) * step(.3, -.2, n.z)); r = math.hypot(p.x - .04, p.y)
	if p.z > MID.z - .2 and r < .60 and n.dot(V((p.x - .04, p.y, 0))) < .02: c = CRUST.lerp(LAVA, step(TOP + .02, TOP - .14, p.z) * .7)
	if n.z < -.35 and p.x < -.42 and p.z < 1.0 and abs(p.y) < 1.0: c = GUM.lerp(INK, .25)
	return c
skin = clay('skin', [cone(), *features(), *rim()], voxel=.036, fillet=5, tris=2600, soft=1, carve=[gap(), bowl()], keep=lambda p: step(-.35, -.8, p.x) * step(.6, .8, p.z) * .55 + step(1.8, 2.05, p.z) * .3)
B.add(skin, rocky, None, flesh); tree = treeof(skin)
B.add(clay('nose', [ball((-1.24, .0, 1.12), (.25, .285, .225)), ball((-1.12, .19, 1.05), (.16, .13, .13)), ball((-1.12, -.19, 1.05), (.16, .13, .13))], .03, 4, 300, soft=1), lambda p, n: ROCK.lerp(lin(0xa4554a), .55).lerp(DARK, step(.0, -.7, n.z) * .6), 'nose', flesh)

# ---- the chin: a shelf of rock with a pool in it, and a few basalt columns for teeth
def shelf(g=0.): return [tube([(-.35, 0, .32, .92 + g, .34 + g), (-.90, 0, .35, 1.00 + g, .35 + g), (-1.38, 0, .39, .86 + g, .31 + g), (-1.70, 0, .43, .55 + g, .22 + g)], seg=22, n=4, side=(0, 1, 0), power=.8), tube([(-.55, .90, .60, .10 + g, .10 + g), (-1.10, .86, .66, .13 + g, .12 + g), (-1.55, .56, .67, .15 + g, .13 + g), (-1.80, 0, .66, .17 + g, .14 + g), (-1.55, -.56, .67, .15 + g, .13 + g), (-1.10, -.86, .66, .13 + g, .12 + g), (-.55, -.90, .60, .10 + g, .10 + g)], seg=10, n=3, side=(0, 0, 1))]
def chin(p, n): w = noise.noise(p * 3) * .4; c = ROCK.lerp(DARK, clamp(.25 + w)).lerp(EARTH, step(.5, .1, p.z + w * .3) * .8).lerp(MOSS, step(.26, .06, p.z + w * .2) * .8); lip = step(.60, .70, p.z) * step(.2, .6, n.z); return GUM if n.z > .5 and p.z < .66 and p.x > -1.6 and abs(p.y) < .78 else c.lerp(lin(0x9a6a5c), lip * .8)
jaw = B.add(clay('chin', shelf(), .034, 6, 900, soft=2, carve=[ball((-.98, 0, .78), (.72, .74, .22), seg=20, rings=12)]), chin, 'jaw', flesh); jt = treeof(jaw)
B.add(turned([(0, .30), (.02, .70), (.05, .66), (.06, .02)], 16, (-.98, 0, .625), (0, 0, 1), squash=(.98, 1)), lambda p, n: LAVA.lerp(HOT, clamp(.5 + noise.noise(p * 5) * 1.6)), 'jaw', face, 'eye')
for y, h, r, t in ((.60, .30, .105, -.1), (.40, .20, .085, .05), (.12, .13, .075, 0), (-.13, .18, .08, .1), (-.40, .15, .075, -.05), (-.62, .34, .115, .12)):
	x = -1.70 + 1.0 * y * y; B.add(turned([(0, r * 1.05), (h, r * .92), (h + r * .35, r * .5)], 6, (x, y, .66), (.10, t, 1)), lambda p, n: BONE.lerp(DARK, .5 * step(.75, .62, p.z)), 'jaw', face, 'horn', hard=True)
B.add(tube([(-1.62, -.26, .755, .085, .035), (-1.90, -.255, .72, .085, .04), (-1.985, -.25, .56, .075, .04), (-1.93, -.245, .36, .085, .045), (-1.80, -.24, .20, .06, .04)], seg=6, n=2, side=(0, 1, 0)), lambda p, n: LAVA.lerp(HOT, .6 * step(.4, .8, p.z)), 'drool', face, 'eye')

# ---- what it is full of
B.add(turned([(-.02, .52), (.0, .50), (.03, .30), (.035, .02)], 14, MID, (0, 0, 1)), lambda p, n: LAVA.lerp(HOT, clamp(.4 + noise.noise(p * 6) * 1.8)), 'lake', face, 'eye')
B.add(ball(MID + V((0, 0, .20)), .235, seg=12, rings=8), lambda p, n: LAVA.lerp(HOT, step(.1, .9, n.z)), 'bubble', face, 'eye')
runs = [[(-.55, -.16, 2.1), (-.72, -.24, 1.9), (-.86, -.18, 1.76), (-.95, -.05, 1.70)], [(-.12, -.62, 2.1), (-.02, -.76, 1.78), (-.02, -.90, 1.40), (.14, -1.06, 1.0), (.10, -1.24, .62)], [(.42, -.45, 2.1), (.52, -.60, 1.80), (.66, -.70, 1.44), (.80, -.80, 1.1)], [(-.12, .62, 2.1), (-.18, .8, 1.7), (-.20, .95, 1.3)], [(.62, .1, 2.1), (.85, .1, 1.6), (1.1, .1, 1.0)]]
def streams(tr, to, thick=.022, crust=True, which=range(5), n=2, lift=.026):
	for i in which:
		r = runs[i]; w = [.17, .10, .07, .095, .055][:len(r) - 1] + [.115]
		if crust: B.add(smear(tr, r, [q * 1.45 for q in w], .03, 5, n), CRUST, None, to)
		B.add(smear(tr, r, w, thick, 5, n, lift), lambda p, n: LAVA.lerp(HOT, .55 * step(1.4, 2.1, p.z)), None, to, 'eye')
streams(tree, flesh)
arcs = [(math.tau * i / 5 + .3, .55 + .18 * (i % 2), 1.25 - .22 * (i % 3)) for i in range(5)]
for a, far, h in arcs: c, d = math.cos(a), math.sin(a); B.add(tube([(MID.x + c * r * far, MID.y + d * r * far, MID.z + z * h, w, w) for r, z, w in ((.05, .05, .10), (.25, .70, .085), (.62, .98, .075), (1.05, .72, .06), (1.22, .42, .02))], seg=5, n=1, tip=False, side=(-d, c, 0)), lambda p, n: HOT.lerp(LAVA, step(MID.z + .2, MID.z + 1.0, p.z)), 'spout', face, 'eye')
for i in range(6): a = i * 2.4 + 1; r = .28 + .12 * i; B.add(ball(MID + V((math.cos(a) * r, math.sin(a) * r, 1.05 + .14 * (i * 3 % 4))), .06 + .022 * (i % 3), (i * 30, i * 50, 0), 5, 4), LAVA.lerp(CRUST, .35 * (i % 2)), 'bombs', face, 'eye', hard=True)
for i in range(3):
	r = [.30, .36, .33][i]
	for q, k in (((0, 0, 0), 1.), ((r * .8, .14, -r * .15), .74), ((-r * .55, -r * .65, r * .15), .68)): B.add(ball(MID + V((0, 0, .1)) + V(q), r * k, seg=7, rings=5), lambda p, n: SMOKE.lerp(DARK, .4 * step(.2, -.7, n.z)), f'puff{i}', face, 'cloth')

# ---- people live here. Nobody has told them
def onto(x, y): q = tree.ray_cast(V((x, y, 3)), V((0, 0, -1))); return q[0], q[1]
for i, (x, y, a, r) in enumerate(((.52, -1.06, .3, 1.), (.80, -1.12, -.2, .8), (.66, -.90, .1, .9))):
	p, n = onto(x, y); q = Euler((0, 0, a)).to_matrix(); w, h = .085 * r, .13 * r; at = p - V((0, 0, .05)); B.add(box(-w, w, -w * .8, w * .8, 0, h + .05), BONE, None, face, 'cloth', hard=True).data.transform(M.Translation(at) @ q.to_4x4())
	o = prism([(-w * 1.05, h + .04), (0, h + .04 + w * 1.3), (w * 1.05, h + .04)], -w * 1.35, w * 1.35, 'x'); o.data.transform(M.Translation(at) @ q.to_4x4()); B.add(o, lin(0xa85a42), None, face, 'cloth', hard=True)
for x, y, h in ((.36, -1.24, .30), (.98, -1.0, .34), (1.05, -1.18, .26), (-.42, -1.32, .30), (-.62, -1.24, .24), (-.35, 1.30, .3)):
	p, n = onto(x, y); B.add(turned([(-.06, .025), (h * .25, .022), (h * .25, h * .34), (h * .62, h * .17), (h * .62, h * .24), (h * 1.1, .004)], 6, p, (0, 0, 1)), lambda q, m: LEAF.lerp(INK, .35 * step(.1, -.5, m.z)), None, face, 'cloth', hard=True)
for i, (x, y, r) in enumerate(((-1.55, -1.02, .20), (-1.25, -1.28, .14), (1.35, -1.0, .19), (-1.5, 1.05, .2), (1.6, .5, .22))): B.add(ball((x, y, r * .5), (r, r * .85, r * .75), (i * 20, 10, i * 47), 6, 4), ROCK.lerp(DARK, .3 * (i % 2)), 'root', flesh, hard=True)

cap = nightcap((.16, -.50, TOP + .06), .36, (26, 8, 0), (1.3, -.7, -.15)); ties = bow((-.98, -.10, 1.80), .46, (-1, -.3, .35))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
E.build(rig); face += E.parts; hot = [o for o in face if o.vertex_groups[0].name in ('bubble', 'spout', 'bombs') or o.vertex_groups[0].name[:4] == 'puff']; soft = [*E.parts, *cap, *ties, *hot]
shade([o for o in [*flesh, *face] if o not in soft], hide=[*cap, *ties, *hot, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))], distance=.9); shade(soft, strength=.35, ground=False)

# ---- paper, iron, ice
paper = [fold('fold', [cone(12, 0, .0, .0), *features(.01)], 300, .045, 0, carve=[gap(), bowl()], keep=lambda p: step(-.5, -.9, p.x) * step(.7, .9, p.z) * .35 + step(1.7, 2.0, p.z) * .25), fold('foldj', shelf(), 130, .045, 0)]
for o in paper: borrow(o, skin); mark(o)
rig.weigh(paper[0], soft_); rig.pin(paper[1], 'jaw'); streams(treeof(paper[0]), paper, .012, False, range(4), 1, .035); B.add(turned([(0, .26), (.30, .16)], 5, (-1.0, 0, 1.12), (-1, 0, 0)), ASH, 'nose', paper, hard=True); shade(paper, hide=[*flesh, *face], strength=.9)
a_ = [(V((.04, 0, 0)), V((math.sin(a), math.cos(a), 0)), ANY) for a in (.0, 1.05, 2.1)]
def furnace(): return clay('iron', [crag(18, [(z, r, .06, 0) for z, r in ((-.02, 1.70), (.5, 1.34), (1.0, 1.08), (1.5, .86), (1.9, .72), (TOP, .72))], 0, 1, 0), turned([(0, .74), (.02, .80), (.16, .80), (.18, .74)], 18, (.05, 0, TOP - .12), (0, 0, 1)), *features(.02)], .04, 3, 540, relax=0, carve=[gap(), bowl()], keep=lambda p: step(-.5, -.9, p.x) * step(.7, .9, p.z) * .5)
fur = furnace(); ft = treeof(fur); B.plated(fur, [*seams(zs=(.50, 1.02, 1.74)), *(((c, n, lambda q: q.x > -.55 or q.z < .5)) for c, n, _ in a_)], rocky, None, iron, gap=.27, stud=.046, thick=.024)
B.plated(clay('ichin', shelf(.02), .04, 2, 260, relax=0), seams(xs=(-1.15,), ys=(0,), where=ANY), chin, 'jaw', iron, gap=.24, stud=.044, low=.14); B.plated(ball((-1.22, 0, 1.12), (.25, .29, .23), seg=10, rings=6), seams(ys=(0,)), ROCK, 'nose', iron, gap=.13, stud=.03)
streams(ft, iron, .02, False, range(4), 1, .04); shade(iron, hide=[*flesh, *face, *paper])
lump = freeze('ice', flesh, tris=260, pad=.12, close=.16, voxel=.07, icicles=((-1.50, -.62, .30), (-1.88, -.1, .4), (-1.3, -.92, .34), (-1.22, -.2, .22), (-1.0, .5, .3), (-1.72, .4, .3), (-1.02, -.62, .3)))
paint(lump, lin(0x9fd4e6)); rig.weigh(lump, lambda p: {'jaw': k, **{b: v * (1 - k) for b, v in soft_(p).items()}} if (k := step(-.9, -1.3, p.x) * step(.95, .75, p.z)) > 0 else soft_(p))
count(flesh=flesh, face=face, paper=paper, iron=iron, eyes=E.parts, hot=hot, worn=[*cap, *ties])
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'volcano_acts.py')).read())
export('volcano')
