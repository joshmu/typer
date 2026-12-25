"""The snowman: three balls that do not agree, a saucepan, and far too much carrot. Kind, and quite worried about the weather.
Rebuild: scripts/game/models/build.sh snowman"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_d import *
fresh(); random.seed(12)
SNOW, SHADE, SLUSH, GRASS, CARROT, CARROTD, LEAF, COAL, TWIG, TWIGD, PAN, PAND, RIM, INK, GUM, WOOL, WOOLD = (lin(h) for h in (0xf6f7f4, 0xb4c6d6, 0xa9b0ad, 0x7c8248, 0xe08a35, 0xa85a20, 0x7f8f42, 0x26221f, 0x7a5a42, 0x4c372a, 0x6f8a78, 0x46594e, 0x2b2f2c, 0x1d1714, 0x4d2430, 0xc9a860, 0x94743a))
LOW, MID, TOP = V((.06, 0, .47)), V((-.03, .04, 1.18)), V((-.07, -.02, 1.75))
E = Eyes({s: V((-.365, .160 * s - .02, 1.795)) for s in S}, {s: V((-.93, .33 * s, .06)).normalized() for s in S}, .112, white=0xf7ebc8, iris=0x5b4636, lid=SHADE.lerp(SNOW, .25), under=SHADE.lerp(SNOW, .4), upper=-40, lower=46, pupil=.44, roll=14)
NOSE = [V(q) for q in ((-.38, -.02, 1.665), (-.66, -.03, 1.67), (-.94, -.01, 1.63), (-1.20, .04, 1.53))]
ARM = {s: [V((-.05, .36 * s + .04, 1.26)), V((-.14, .74 * s, 1.36)), V((-.30, .98 * s, 1.12)), V((-.42, 1.06 * s, 1.0))] for s in S}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.06, 0, .10), None), low=('body', (.06, 0, .06), None), mid=('low', (.0, .02, .86), None), chest=('mid', (-.03, .04, 1.10), None), neck=('chest', (-.05, .01, 1.45), None), head=('neck', (-.07, -.02, 1.52), None), nose=('head', NOSE[0], None), nose2=('nose', NOSE[1], None), nose3=('nose2', NOSE[2], None), mouth=('head', (-.40, -.02, 1.545), None), fangs=('mouth', (-.41, -.02, 1.57), None), pan=('head', (-.03, -.02, 1.93), None), cap=('head', (-.04, -.02, 1.98), None), bow=('chest', (-.42, .02, 1.36), None))
for s, n in zip(S, 'RL'): a = ARM[s]; bones |= {f'arm{n}': ('chest', a[0], None), f'fore{n}': (f'arm{n}', a[1], None), f'hand{n}': (f'fore{n}', a[2], None)}
rig = Rig(bones | E.bones('head'))
def lump_(v, k=.035, q=2.4): return v + v.normalized() * 0 + noise.noise_vector(v * q) * k
def balls(f=0.):
	out = []
	for c, r, sd in ((LOW, V((.63, .65, .50)), 0), (MID, V((.415, .43, .375)), 3), (TOP, V((.345, .35, .33)), 7)):
		o = ball(c, r + V((f, f, f)), seg=24, rings=16)
		for v in o.data.vertices: v.co = v.co + noise.noise_vector(v.co * 2.6 + V((sd, 0, 0))) * .035; v.co.z = max(v.co.z, .0)
		out.append(o)
	return out + [tube([(.06 + math.cos(a) * .52, math.sin(a) * .54, .055, .10 + .03 * math.sin(a * 3), .20) for a in (math.tau * i / 14 for i in range(15))], seg=8, n=2, side=(0, 0, 1), tip=False)]
def soft(p): a = step(.78, 1.0, p.z); b = step(1.40, 1.56, p.z); return {'low': 1 - a, 'mid': a * (1 - b) * .35, 'chest': a * (1 - b) * .65, 'head': b}
def horn(p): t = [step(NOSE[1].x + .10, NOSE[1].x - .10, p.x), step(NOSE[2].x + .10, NOSE[2].x - .10, p.x)]; return {'nose': 1 - t[0], 'nose2': t[0] * (1 - t[1]), 'nose3': t[1]}
def carrot(f=0., seg=10, n=3): return tube([(*q, w + f, w + f) for q, w in zip(NOSE, (.125, .105, .078, .030))], seg=seg, n=n)
def twigs(s, f=0., seg=6, n=2):
	a = ARM[s]; w = a[2]; out = [tube([(*a[0].lerp(a[1], -.25), .042 + f), (*a[1], .036 + f), (*a[2], .030 + f)], seg=seg, n=n)]
	for d, L, k in (((-.6, .15, .8), .26, .020), ((-.9, .5, .2), .30, .022), ((-.75, .4, -.55), .22, .018), ((.1, .9, .5), .16, .016)): d = V((d[0], d[1] * s, d[2])).normalized(); out.append(tube([(*w, k + f), (*(w + d * L * .55 + V((0, 0, .015))), k * .9 + f), (*(w + d * L), k * .5 + f)], seg=5, n=1))
	return out
def stick(s): n = 'R' if s > 0 else 'L'; a = ARM[s]; return lambda p: (lambda t: {f'arm{n}': 1 - step(.45, .55, t), f'fore{n}': step(.45, .55, t) * (1 - step(.95, 1.02, t)), f'hand{n}': step(.95, 1.02, t)})(((p - a[0]).length - 0) / ((a[1] - a[0]).length + (a[2] - a[1]).length) * 1.03)
PT = Euler((math.radians(-7), math.radians(11), math.radians(20))).to_matrix(); PC = V((-.02, -.02, 1.95))
def pot(f=0., seg=22): return [lathe([(0, .22), (.24 + f, .22), (.275 + f, .19), (.29 + f, .02), (.315 + f, .0), (.315 + f, -.03), (.275, -.03), (.25, .02), (0, .08)], seg, warp=lambda v: PC + PT @ v), tube([(*(PC + PT @ V((x, 0, z))), w, .022 + f) for x, z, w in ((.26, .05, .05), (.42, .07, .034), (.62, .11, .036), (.80, .13, .046))], seg=8, n=2, side=PT @ V((0, 1, 0)))]
flesh = []; face = []
def add(o, colour, how, kind='skin', to=flesh, loose=0.): paint(o, colour); mark(o, kind, loose); rig.weigh(o, how) if callable(how) else rig.pin(o, how); to.append(o); return o
def snow(p, n): w = noise.noise(p * 5); c = SNOW.lerp(SHADE, step(.15, -.75, n.z + w * .4) * .75); c = c.lerp(SLUSH, step(.24, .04, p.z + w * .10) * .55); return c.lerp(GRASS, step(.30, .5, noise.noise(p * 3.1 + V((3, 1, 0)))) * step(.9, .3, p.z) * .55)
add(clay('snow', balls(), .022, 3, 2300, 1, keep=lambda p: step(-.2, -.4, p.x) * step(1.4, 1.6, p.z) * .4), snow, soft)
rings = lambda p, n: CARROT.lerp(CARROTD, step(.55, .9, math.sin((p.x + .1 * p.z) * 42)) * .55 + step(.0, -.9, n.z) * .3)
add(carrot(seg=10, n=4), rings, horn)
for s in S:
	for i, o in enumerate(twigs(s, seg=7, n=2)): add(o, lambda p, n: TWIG.lerp(TWIGD, .5 + .6 * noise.noise(p * 14)), stick(s))
add(lock(ARM[1][1].lerp(ARM[1][2], .4), ARM[1][1].lerp(ARM[1][2], .4) + V((-.02, .14, .12)), .05, .3, (1, 0, 0), .1, 6, 3), LEAF, 'foreR', loose=.6)  # one leaf left
for o in pot(): add(o, lambda p, n: (lambda q: PAN.lerp(PAND, step(-.2, -.8, n.z) * .6).lerp(RIM, step(.018, -.002, q.z) * step(.36, .33, V((q.x, q.y)).length) * .9 + step(.70, .74, q.x) * .8).lerp(RIM, step(.42, .55, noise.noise(p * 6 + V((2, 2, 2)))) * .9))(PT.transposed() @ (p - PC)), 'pan')
for z, x, r in ((1.30, -.445, .045), (1.14, -.465, .050), (.98, -.44, .045)): add(ball((x, .035, z), (r * .7, r, r), (0, 0, random.uniform(-30, 30)), seg=7, rings=5), COAL, 'chest', 'horn')
for z, x in ((.64, -.565), (.44, -.565)): add(ball((x, .03, z), (.04, .055, .055), seg=7, rings=5), COAL, 'low', 'horn')
# half a scarf's worth of wool that somebody gave up on
ring = lambda t: (lambda a: (math.cos(a) * .315 - .055, math.sin(a) * .325 + .01, 1.475 + .025 * math.cos(a * 2), .055, .050))(math.tau * t)
add(knit(ring, [(q / 12, False) for q in range(13)], 7), lambda p, n: WOOL.lerp(WOOLD, step(.3, .7, math.sin(math.atan2(p.y, p.x) * 22)) * .5), 'neck'); add(strip([(-.30, -.20, 1.46), (-.42, -.24, 1.30), (-.47, -.25, 1.10), (-.50, -.24, .96)], (.050, .058, .062, .066), .024), lambda p, n: WOOL.lerp(WOOLD, step(.2, .6, math.sin(p.z * 60)) * .6), 'chest', loose=lambda p: step(1.4, 1.0, p.z) * .6)
def put(o, colour, bone, kind='horn'): return add(o, colour, bone, kind, face)
put(ball((-.372, -.02, 1.53), (.075, .115, .060), seg=14, rings=8), GUM.lerp(INK, .4), 'mouth', 'mouth')
for i in range(7): a = (i / 6 - .5) * 2.1; put(ball((-.07 - math.cos(a) * .345, -.02 + math.sin(a) * .29, 1.505 + .075 * (abs(a) / 1.05) ** 2), (.022, .026, .026), seg=6, rings=4), COAL, 'mouth')  # a smile in coal
for k in (-1, 1): put(slab((-.432, -.02 + .034 * k, 1.565), (.02, .055, .065), (4 * k, 0, 0), .008), SNOW, 'fangs')
E.build(rig); face += E.parts
for s, n in zip(S, 'RL'): put(tube([(-.435, .055 * s - .02, 1.925 + .02 * (s > 0), .014), (-.42, .15 * s - .02, 1.965 + .02 * (s > 0), .018), (-.35, .25 * s - .02, 1.935, .010)], seg=5, n=1), TWIGD, f'lid{n}', 'lid')
cap = nightcap((-.05, -.02, 1.90), .335, (0, 6, 0), (1.3, .9, -.05)); ties = bow((-.44, .02, 1.37), .52, (-1, 0, .2))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
name = lambda o: o.vertex_groups[0].name; free = [o for o in face if name(o).startswith(('lid', 'cheek', 'eye', 'pupil', 'cap', 'bow', 'mouth', 'fangs'))]; count(flesh, 'flesh'); shade(flesh, .8, hide=free); shade(free, .3, ground=False)
# ---- paper snowflakes, more or less
WHITE = lin(0xf6f1e4); paper = []
def leaf(o, how, colour=WHITE): paint(o, colour); mark(o); rig.weigh(o, how) if callable(how) else rig.pin(o, how); paper.append(o); return o
leaf(fold('fold', balls(), 330, .034, 2), soft); leaf(carrot(.01, 4, 1), horn, lin(0xc9b7a2)); [leaf(o, 'pan', lin(0xa9a39a)) for o in pot(.005, 8)]
for s in S: [leaf(o, stick(s), lin(0x9c9088)) for o in twigs(s, .012, 3, 1)]
leaf(strip([(-.30, -.20, 1.46), (-.46, -.24, 1.20), (-.50, -.24, .96)], .07, .012), 'chest', lin(0xbdb2a4)); shade(paper, hide=[*flesh, *face], strength=.9)
# ---- three boilers
iron = []; X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)); all_ = lambda c: True
def forge(o, cuts, how, stud=.032, gap=.18, low=.1, colour=lin(0x84888f)): r = plate(o, cuts, thick=.018, stud=stud, gap=gap, low=low); paint(r, colour); rig.weigh(r, how) if callable(how) else rig.pin(r, how); iron.append(r)
forge(clay('hull', balls(.01), .03, 4, 1000, 1, relax=1), [(V((0, 0, .50)), Z, all_), (V((0, 0, .885)), Z, all_), (V((0, 0, 1.17)), Z, all_), (V((0, 0, 1.485)), Z, all_), (V((0, .03, 0)), Y, lambda c: c.z < .885 and c.x > -.2 or c.z > 1.485), (V((0, 0, .20)), Z, all_)], soft); forge(carrot(.008, 7, 2), [(NOSE[1], X, all_), (NOSE[2], X, all_)], horn, .016, .09, colour=lin(0x9a6a48)); [forge(o, [], 'pan', .02, .2, 9, lin(0x4a4d52)) for o in pot(.006, 14)]
for s in S: [forge(o, [], stick(s), .02, .2, 9) for o in twigs(s, .008, 5, 1)]
count(iron, 'iron'); shade(iron, hide=[*flesh, *face, *paper])
lump = freeze('ice', [*balls(), *pot(), carrot()], tris=230, pad=.085, close=.14, voxel=.055, icicles=((-1.0, 0, .5), (-.75, -.02, .36), (-.42, .3, .3), (-.40, -.3, .3), (.5, 0, .5), (.35, .3, .4), (.1, -.42, .4))); paint(lump, lin(0x9fd4e6)); rig.weigh(lump, lambda p: horn(p) if p.x < -.55 and p.z > 1.3 else ({'pan': 1} if p.z > 1.98 else soft(p)))
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'snowman_acts.py')).read())
export('snowman')
