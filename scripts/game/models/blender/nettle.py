"""The nettle: a thin nasty neck and a head like a crocodile made of two saw-edged leaves. The edges of its leaves are its teeth.
Rebuild: scripts/game/models/build.sh nettle"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; from kit_e import *
fresh(); random.seed(21)
GREEN, DEEP, VEIN, STEM, STEM2, BRISTLE, GUM, INK, CAT, TONGUE, EARTH = lin(0x65883d), lin(0x36532d), lin(0xb4c46a), lin(0x7d5262), lin(0x553645), lin(0xf3ecd8), lin(0x74304a), lin(0x171210), lin(0xd3cf90), lin(0xc0566a), lin(0x6b4c35)
STALK = [(.30, 0, .00, .125), (.16, 0, .32, .10), (.22, 0, .70, .088), (.40, 0, 1.06, .082), (.40, 0, 1.40, .085), (.20, 0, 1.66, .10)]
stem = Line(STALK); J = [0, .42, .86, 1.24]; HD = V((.10, 0, 1.78)); HINGE = V((.10, 0, 1.70))
E = Eyes({s: V((-.13, .165 * s, 1.985)) for s in S}, {s: V((-.72, .60 * s, .06)).normalized() for s in S}, .150, white=0xf3e9b8, iris=0xc79a2a, lid=DEEP.lerp(GREEN, .55), under=GREEN, upper=-20, lower=50, pupil=.40, slit=1.35, roll=4)
SH = {s: stem.at(1.02) + V((-.02, .06 * s, 0)) for s in S}; HAND = {s: SH[s] + V((-.10, .30 * s, -.10)) for s in S}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.24, 0, .02), None), s0=('body', stem.at(.02), None), s1=('s0', stem.at(J[1]), None), s2=('s1', stem.at(J[2]), None), s3=('s2', stem.at(J[3]), None), head=('s3', HINGE + V((.10, 0, -.02)), None), snout=('head', V((-.24, 0, 1.80)), None), jaw=('head', HINGE, None), tongue=('jaw', HINGE + V((-.20, 0, -.02)), None), cap=('head', (.12, -.06, 2.07), None), bow=('s3', stem.at(1.44) + V((-.12, -.04, 0)), None))
for s, n in zip(S, 'RL'): bones |= {f'arm{n}': ('s2', SH[s], None), f'hand{n}': (f'arm{n}', HAND[s], None), f'low{n}': ('s0', stem.at(.30) + V((0, .05 * s, 0)), None), f'mid{n}': ('s1', stem.at(.62) + V((0, .05 * s, 0)), None)}
CATS = [(.26, -.13, 2.02, .42), (.33, .10, 1.98, .50), (.36, -.05, 1.90, .60), (.24, .20, 1.98, .38)]
for i, (x, y, z, L) in enumerate(CATS): bones[f'cat{i}'] = ('head', (x, y, z), None)
rig = Rig(bones | E.bones('head')); flesh = []; face = []
def add(o, colour, bone, kind='skin', to=flesh, loose=0.): paint(o, colour); mark(o, kind, loose); rig.pin(o, bone) if isinstance(bone, str) else rig.weigh(o, bone); to.append(o); return o
chain = along(stem, [('s0', 0), ('s1', J[1]), ('s2', J[2]), ('s3', J[3]), ('head', stem.L - .06)], .13)

# ---- the stalk: four-cornered, as a nettle's is
def stalk(f=0., seg=8, n=4): return tube([(*p[:3], p[3] + f, p[3] + f) for p in STALK], seg=seg, n=n, side=(0, 1, 0), power=.55)
st = stand(stalk(seg=12, n=5)); add(st, lambda p, n: STEM.lerp(STEM2, step(.0, .5, noise.noise(p * 5))).lerp(GREEN, step(1.1, 1.6, p.z)), chain)
# ---- the head: one leaf for a skull and snout, one for a jaw
def skull(f=0., seg=16, n=5): return [tube([(.30, 0, 1.76, .10 + f, .10 + f), (.12, 0, 1.83, .25 + f, .185 + f), (-.12, 0, 1.85, .27 + f, .16 + f), (-.40, 0, 1.81, .235 + f, .10 + f), (-.70, 0, 1.80, .155 + f, .075 + f), (-.96, 0, 1.84, .07 + f, .05 + f), (-1.12, 0, 1.92, .02 + f, .02 + f)], seg=seg, n=n, side=(0, 1, 0), power=.85)]
rib = lambda: tube([(.05, 0, 2.0, .035), (-.35, 0, 1.915, .030), (-.70, 0, 1.875, .026), (-.98, 0, 1.885, .018)], seg=6, n=3)
def jawed(f=0., seg=14, n=4): return tube([(.20, 0, 1.64, .12 + f, .07 + f), (.00, 0, 1.635, .21 + f, .075 + f), (-.30, 0, 1.63, .205 + f, .06 + f), (-.60, 0, 1.63, .14 + f, .05 + f), (-.84, 0, 1.65, .06 + f, .035 + f), (-.96, 0, 1.69, .02 + f, .02 + f)], seg=seg, n=n, side=(0, 1, 0), power=.85)
brows = lambda: [tube([(-.05, .06 * s, 2.045, .03), (-.17, .17 * s, 2.135, .045), (-.07, .30 * s, 2.10, .025)], seg=8, n=3) for s in S]
hd = clay('hd', [*skull(), rib(), *(ball(E.at[s] + V((.075, -.05 * s, -.045)), .165) for s in S), *brows(), *(ball((-.90, .045 * s, 1.885), .035) for s in S)], voxel=.022, fillet=7, tris=1150, soft=1, keep=lambda p: step(.1, -.2, p.x) * .3)
def leafskin(p, n):
	u = abs(p.y) / .26; v = abs(math.sin((p.x * 1.0 + u * .30) * 17)); c = GREEN.lerp(DEEP, step(.4, -.3, n.z) * .7 + .15 * noise.noise(p * 4)); c = c.lerp(VEIN, step(.24, .03, v) * step(.2, .7, n.z) * .55 * step(-1.05, -.8, p.x)); return c.lerp(VEIN, step(.035, .012, abs(p.y)) * step(.6, .9, n.z) * step(.0, -.15, p.x) * .8).lerp(GUM, step(-.75, -.95, n.z) * step(.05, -.1, p.x) * step(1.80, 1.74, p.z))
hw = lambda p: {'head': step(-.55, -.15, p.x), 'snout': step(-.15, -.55, p.x)}; add(hd, leafskin, hw)
jw = add(jawed(), lambda p, n: GUM if n.z > .6 else GREEN.lerp(DEEP, step(.2, -.8, n.z) * .6).lerp(VEIN, .15 + .2 * noise.noise(p * 6)), 'jaw')
# the teeth are the leaf's own edge, and they are what you see first
def saw(rows, down, bone, w=.062):
	for x, y, z, L in rows:
		for s in S: add(lock((x + .01, y * s, z), (x - L * .42, (y + L * .34) * s, z + (-L if down else L)), w, .55, (0, 1, 0), 0, 4, 2), lambda p, n, z=z, L=L: GREEN.lerp(BRISTLE, step(.05, .45, abs(p.z - z) / L)), bone, 'horn', face)
saw([(.02, .235, 1.80, .13), (-.14, .255, 1.795, .17), (-.30, .240, 1.785, .15), (-.46, .205, 1.775, .19), (-.62, .165, 1.775, .15), (-.77, .115, 1.785, .17), (-.92, .06, 1.80, .13)], True, 'snout'); saw([(-.08, .195, 1.65, .11), (-.24, .195, 1.645, .14), (-.40, .175, 1.64, .12), (-.56, .135, 1.64, .14), (-.72, .09, 1.65, .11)], False, 'jaw', .045)
add(tube([(.0, 0, 1.70, .10, .03), (-.28, 0, 1.70, .095, .032), (-.52, .0, 1.70, .07, .028), (-.72, .01, 1.70, .035, .02)], seg=8, n=2, side=(0, 1, 0)), TONGUE, 'tongue', 'mouth', face)

# ---- leaves: two for arms, held like a boxer's, and three pairs for a skirt
def blade(o, base, tip, bone, dark=0., to=flesh, hang=.35, teeth=5):
	"""Every tooth of a leaf has a pale vein running out to it."""
	base, tip = V(base), V(tip); L = (tip - base).length; d = (tip - base).normalized(); vein = lambda p: math.floor((p - base).dot(d) / L * teeth * 2 + .2) % 2
	return add(o, lambda p, n: (VEIN.lerp(GREEN, .25) if vein(p) else DEEP.lerp(GREEN, .45 - dark)), bone, 'skin', to, lambda p: hang * clamp((p - base).length / L) ** 1.5)
LEAVES = []
for s, n in zip(S, 'RL'):
	a = SH[s]; h = HAND[s]; LEAVES.append(((h + V((.03, -.04 * s, .0)), h + V((-.52, .30 * s, .50)), .27, (-.55, .75 * s, .0), 6, .30, -.20, .22), f'hand{n}', 0.)); add(tube([(*a, .042), (*a.lerp(h, .6), .036), (*(h + V((-.03, .01 * s, .03))), .03)], seg=6, n=2), STEM.lerp(GREEN, .3), f'arm{n}')
	b = stem.at(.30) + V((0, .05 * s, 0)); LEAVES.append(((b, b + V((-.34 if s < 0 else .30, .72 * s, -.06)), .25, (0, 0, 1), 5, .28, .22, .22), f'low{n}', .15))
	c = stem.at(.62) + V((0, .04 * s, 0)); LEAVES.append(((c, c + V((.44 if s < 0 else -.40, .50 * s, .10)), .20, (0, 0, 1), 5, .28, .24, .22), f'mid{n}', .05))
LEAVES += [((V((.36, 0, .20)), V((.92, -.10, .14)), .20, (0, 0, 1), 4, .28, .25, .22), 's0', .2), ((V((.22, 0, .12)), V((-.36, .20, .05)), .17, (0, 0, 1), 4, .28, .22, .22), 'body', .25)]
for (b, t, w, up, k, bite, bend, fd), bone, dk in LEAVES: blade(leaf(b, t, w, up, k, bite, bend, fd), b, t, bone, dk, teeth=k)
for k in range(3): a = -1.2 + k * 1.2; b = stem.at(1.40) + V((.02, 0, 0)); t = b + V((math.cos(a) * .34, math.sin(a) * .34, .16)); blade(leaf(b, t, .11, (0, 0, 1), 3, .25, .15, .2), b, t, 's3', .1, hang=.2, teeth=3)
# its head is plainly a leaf: this is the leaf, laid over it like a saddle
b, t = V((.34, 0, 1.915)), V((-1.20, 0, 1.94)); hood = leaf(b, t, .345, (0, 0, 1), 8, .30, .03, -.42, .022, .30); blade(hood, b, t, hw, 0., hang=0., teeth=8)
# ---- catkins for hair, and the hairs that sting
for i, (x, y, z, L) in enumerate(CATS): add(tube([(x, y, z - .02, .02), (x + .10, y * 1.25, z + .04, .038), (x + .20, y * 1.6, z - L * .35, .048), (x + .23, y * 1.75, z - L * .75, .042), (x + .22, y * 1.8, z - L, .016)], seg=6, n=3), lambda p, n: CAT.lerp(VEIN, step(-.1, .4, math.sin(p.z * 55 + p.y * 30))), f'cat{i}', 'cloth', face, lambda p, z=z, L=L: .6 * clamp((z - p.z) / L))
def bristle(at, n, L, bone, r=.013): at, n = V(at), V(n).normalized(); add(lock(at - n * .01, at + n * L, r, 1, (1, .1, .2), .04, 3, 1), BRISTLE, bone, 'horn', face)
for i in range(24): d = .10 + i * .058; a = i * 2.4; w = stem.way(d); o = (w.cross(V((0, 1, 0))) * math.cos(a) + V((0, 1, 0)) * math.sin(a)); p = stem.at(d) + o * .08; k = [b for b, j in zip(('s0', 's1', 's2', 's3'), J) if d >= j][-1]; bristle(p, o + V((0, 0, .15)), .085, k)
for x, y, z, nx, ny, nz in ((.10, .0, 2.02, .3, 0, 1), (.20, .12, 1.97, .5, .5, 1), (.20, -.12, 1.97, .5, -.5, 1), (-.45, .10, 1.90, 0, .4, 1), (-.45, -.10, 1.90, 0, -.4, 1), (-.62, .0, 1.89, 0, 0, 1), (.0, .0, 2.02, .0, 0, 1)): bristle((x, y, z), (nx, ny, nz), .11, 'head' if x > -.4 else 'snout', .015)
clod = add(ball((.24, 0, .0), (.30, .26, .10), seg=10, rings=6), EARTH, 'body')
E.build(rig); face += E.parts
cap = nightcap((.12, -.04, 2.06), .27, (0, 16, 0), (1.35, -.6, -.1)); ties = bow(stem.at(1.44) + V((-.13, -.05, 0)), .36, (-.7, -.7, 0))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
soft = [*E.parts, *cap, *ties]; shy = [o for o in face if o.vertex_groups[0].name in ('tongue',)]
census(flesh=flesh, face=face)
shade([o for o in [*flesh, *face] if o not in soft and o not in shy], hide=[*shy, *cap, *ties, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))], distance=.6); shade([*soft, *shy], strength=.3, ground=False)

# ---- paper: each leaf one fold down the middle, cut with scissors
paper = []
def lay(to, o, src, bone): borrow(o, src); mark(o); rig.pin(o, bone) if isinstance(bone, str) else rig.weigh(o, bone); to.append(o)
lay(paper, fold('ph', [*skull(.02, 8, 2), *(ball(E.at[s] + V((.08, -.06 * s, -.06)), .15) for s in S)], 110, .03, 1), hd, hw); lay(paper, jawed(.01, 6, 1), jw, 'jaw'); lay(paper, stalk(.015, 4, 1), st, chain); lay(paper, hard(leaf(V((.34, 0, 1.93)), V((-1.22, 0, 1.95)), .36, (0, 0, 1), 5, .34, .03, -.42, .006, .30)), hood, hw)
for (b, t, w, up, k, bite, bend, fd), bone, dk in LEAVES: lay(paper, hard(leaf(b, t, w * 1.05, up, max(3, k - 2), bite, bend, fd * 1.5, .006)), st, bone); paint(paper[-1], GREEN)
for s, n in zip(S, 'RL'): lay(paper, tube([(*SH[s], .045), (*(HAND[s] + V((-.03, .01 * s, .03))), .035)], seg=4, n=1), st, f'arm{n}')
shade(paper, hide=[*flesh, *face], strength=.9, distance=.6)
# ---- iron: saw blades on a pipe
iron = []; any_ = lambda c: True
ih = clay('ih', [*skull(.012, 12, 3), *(ball(E.at[s] + V((.08, -.06 * s, -.05)), .15) for s in S), *brows()], voxel=.032, fillet=2, tris=330, relax=1); borrow(ih, hd)
def smith(o, src, bone, cuts, **k): borrow(o, src); r = plate(o, cuts, **k); borrow(r, src); rig.pin(r, bone) if isinstance(bone, str) else rig.weigh(r, bone); iron.append(r)
smith(ih, hd, hw, [(V((-.22, 0, 0)), V((1, 0, 0)), any_), (V((-.62, 0, 0)), V((1, 0, 0)), any_)], stud=.030, gap=.16, thick=.016, lip=.012); o = hard(leaf(V((.34, 0, 1.93)), V((-1.22, 0, 1.95)), .36, (0, 0, 1), 7, .36, .03, -.42, .03, .30)); paint(o, VEIN); mark(o); rig.weigh(o, hw); iron.append(o); smith(clay('ij', [jawed(.012, 10, 2)], .03, 0, 120, relax=0), jw, 'jaw', [(V((-.36, 0, 0)), V((1, 0, 0)), any_)], stud=.026, gap=.15, thick=.012, lip=.01)
smith(stalk(.012, 8, 2), st, chain, [(stem.at(d), stem.way(d), any_) for d in (J[1], J[2], J[3])], stud=.022, gap=.10, thick=.018, lip=.008, low=.08)
for (b, t, w, up, k, bite, bend, fd), bone, dk in LEAVES: o = hard(leaf(b, t, w, up, k, bite * 1.15, bend, fd, .035)); paint(o, VEIN); mark(o); rig.pin(o, bone); iron.append(o)
for s, n in zip(S, 'RL'): lay(iron, tube([(*SH[s], .05), (*HAND[s], .042)], seg=6, n=1), st, f'arm{n}')
shade(iron, hide=[*flesh, *face, *paper], distance=.6)
lump = freeze('ice', flesh, tris=250, pad=.085, close=.13, voxel=.05, icicles=((-.80, 0, .40), (-.55, -.12, .55), (-.30, .10, .45), (.10, -.35, .3), (.55, -.10, .35), (.6, .1, .5)))
paint(lump, lin(0x9fd4e6)); rig.follow(lump, flesh[0], 1); rig.weigh(lump, lambda p: hw(p) if p.z > 1.58 and p.x < .25 else chain(p))
census(flesh=flesh, face=face, paper=paper, iron=iron)
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'nettle_acts.py')).read())
export('nettle')
