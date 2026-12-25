"""The candle: a tall man of wax, bent under his own drips. Two of them are his arms. His nightcap is the snuffer.
Rebuild: scripts/game/models/build.sh candle"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_b import *
fresh(); random.seed(12)
WAX, WARM, SHADE, TALLOW, TIN, TIND, RIM, FIRE, CORE, TIP = lin(0xead9b4), lin(0xf0b36e), lin(0xb58f62), lin(0xf6ecd2), lin(0x6d5160), lin(0x33272e), lin(0xa98a90), lin(0xf59a22), lin(0xffe08a), lin(0xe2521a)
SPINE = [(0, 0, .30, .285), (.03, 0, .70, .25), (.07, 0, 1.10, .245), (.05, 0, 1.45, .27), (-.02, 0, 1.78, .305), (-.09, 0, 2.08, .30), (-.13, 0, 2.27, .285)]
AX = [V(p[:3]) for p in spline(SPINE, 6)]; WR = [p[3] for p in spline(SPINE, 6)]
def mid(z): i = min(range(len(AX)), key=lambda i: abs(AX[i].z - z)); return AX[i], WR[i]
def lean(p): x, y, z = p; w = noise.noise_vector(V((x * 1.5, y * 1.5, z * 1.2)) + V((2, 2, 5))) * .04 * min(1, z / .4); return V((x + w.x, y + w.y + .05 * math.sin(z * 1.5) * step(.3, 1, z), z + w.z * .5))
def on(z, a, out=0.):
	"""A place on the wax: height, degrees round from the front towards the far side."""
	c, r = mid(z); a = math.radians(a); return V((c.x - math.cos(a) * (r + out), math.sin(a) * (r + out), z))
EC = {s: V((-.235, .155 * s, 1.80)) for s in S}
E = Eyes(EC, {s: V((-.93, .34 * s, -.02)).normalized() for s in S}, .150, white=0xf7edcf, iris=0xb8752a, lid=WAX.lerp(SHADE, .45), under=WAX.lerp(SHADE, .3), upper=-34, lower=50, pupil=.40, roll=12)
TOP = V((-.14, 0, 2.30)); ARM = {s: [V((.02, .27 * s, 1.36)), V((-.03, .43 * s, 1.06)), V((-.12, .44 * s, .74))] for s in S}
bones = dict(root=(None, (0, 0, 0), None), dish=('root', (0, 0, .02), None), body=('dish', (0, 0, .32), None), w0=('body', (.02, 0, .56), None), w1=('w0', (.07, 0, 1.06), None), head=('w1', (.05, 0, 1.50), None), flame=('head', TOP + V((-.01, 0, .13)), None), maw=('head', (-.20, 0, 1.44), None), jaw=('head', (-.20, 0, 1.40), None), teeth=('head', (-.26, 0, 1.475), None), tash=('head', (-.33, 0, 1.60), None), cap=('head', (-.02, -.10, 2.32), None), bow=('w1', (-.25, 0, 1.18), None))
for s, n in zip(S, 'RL'): bones[f'arm{n}'] = ('w1', ARM[s][0], None); bones[f'hand{n}'] = (f'arm{n}', ARM[s][1], None)
bones |= E.bones('head'); rig = Rig({k: (p, lean(V(h)), None) for k, (p, h, t) in bones.items()})
def spine(p):
	a, b, c = step(.46, .74, p.z), step(.92, 1.20, p.z), step(1.38, 1.62, p.z); return dict(body=1 - a, w0=a * (1 - b), w1=b * (1 - c), head=c)
T = Making(rig, spine, lean); add = T.add; face = T.face

# ---- the parts
def stem(f=0.): return [tube([(x, y, z, r + f) for x, y, z, r in SPINE], seg=20, n=4), *(ball(EC[s] + V((.055, 0, .0)), (.15 + f, .175 + f, .17 + f)) for s in S), ball((TOP.x, 0, 2.27), (.33 + f, .33 + f, .12 + f))]
def run(z0, z1, a, w=.055, wander=6):
	"""A drip that has run down the outside and set, with a fat end."""
	n = 4; return tube([(*on(mix(z0, z1, i / n), a + wander * math.sin(i * 1.7), .035), w * (1.1, .85, .75, .95, 1.5)[i]) for i in range(n + 1)], seg=9, n=2)
DRIPS = [(2.26, 1.52, 62, .075), (2.26, 1.30, 100, .07), (2.26, 1.75, 128, .06), (2.26, 1.10, 165, .08), (2.26, 1.60, -168, .06), (2.26, .92, -132, .075), (2.26, 1.66, -100, .07), (2.26, 1.42, -64, .08), (1.2, .62, 40, .06), (1.25, .56, -36, .065), (1.05, .60, -95, .06), (1.0, .55, 95, .06)]
skirt = lambda f=0.: [ball((.0, 0, .40), (.40 + f, .40 + f, .10 + f)), *(tube([(*(V((math.cos(a), math.sin(a), 0)) * .32 + V((0, 0, .42))), .10), (*(V((math.cos(a), math.sin(a), 0)) * (.46 + .05 * math.sin(a * 5)) + V((0, 0, .24 + .05 * math.cos(a * 3)))), .085)], seg=8, n=1) for a in (.4, 1.3, 2.3, 3.0, 3.9, 4.8, 5.7))]
def limb(s, f=0., seg=10): a, b, c = ARM[s]; return [tube([(*(a + V((.02, -.06 * s, .05))), .085 + f), (*a, .085 + f), (*b, .058 + f), (*b.lerp(c, .6), .055 + f), (*c, .095 + f), (*(c + V((-.02, 0, -.07))), .08 + f)], seg=seg, n=2), *(lock(c + V((-.04, .045 * k * 1.0, -.05)), c + V((-.14, .085 * k, -.25)), .042 + f, .9, (-1, 0, 0), .1, 6, 3) for k in (-1, 0, 1))]
DISH = [(.0, .02), (.40, .02), (.46, .05), (.70, .09), (.79, .17), (.80, .22), (.755, .225), (.72, .16), (.45, .12), (.36, .14), (.345, .34), (.0, .34)]
def waxy(p, n):
	c, r = mid(p.z); d = math.hypot(p.x - c.x, p.y - c.y); out = step(r - .01, r + .06, d)      # what stands out has caught the light
	k = WAX.lerp(SHADE, .75 * (1 - out) * step(.35, -.4, n.z + .4 * noise.noise(p * 4)) + .2).lerp(TALLOW, .7 * out * step(-.2, .6, n.z + .4)); k = k.lerp(WARM, .85 * step(1.90, 2.32, p.z)); return k.lerp(SHADE, .5 * step(.62, .34, p.z))
def tin(p, n): w = noise.noise(p * 5) + .5 * noise.noise(p * 12); r = math.hypot(p.x, p.y); c = TIN.lerp(TIND, .6 * step(.2, -.8, n.z) + .3 * step(.5, .3, r)); return TIND if w > .55 else c.lerp(RIM, .85 * step(.73, .77, r) * (p.z > .14))

skin = clay('wax', [*stem(), *(run(*d) for d in DRIPS), *skirt()], .02, 9, 2900, 1, keep=lambda p: .5 * step(1.4, 1.6, p.z)); add(skin, waxy)
add(lathe(DISH, 30), tin, 'dish'); add(ringof((.98, 0, .30), .19, .045, 14, 7, (0, 1, 0)), tin, 'dish'); add(tube([(.74, 0, .20, .06, .03), (.98, 0, .50, .11, .03), (1.10, 0, .53, .06, .025)], seg=8, n=2), tin, 'dish')
hold = lambda s, n: (lambda p: {f'hand{n}': step(ARM[s][1].z + .08, ARM[s][1].z - .08, p.z), f'arm{n}': 1 - step(ARM[s][1].z + .08, ARM[s][1].z - .08, p.z)})
for s, n in zip(S, 'RL'): add(clay(f'arm{n}', limb(s), .016, 4, 330), lambda p, m: waxy(p, m).lerp(SHADE, .35 * step(1.0, .55, p.z)), hold(s, n))
# a moustache that is only two more drips, and a lower lip
for s in S: add(tube([(-.325, .02 * s, 1.615, .055), (-.355, .12 * s, 1.60, .06), (-.335, .20 * s, 1.50, .045), (-.315, .215 * s, 1.40, .055)], seg=8, n=2), lambda p, m: TALLOW.lerp(SHADE, .45 * step(.2, -.7, m.z)), 'tash')
add(ball((-.325, 0, 1.655), (.075, .062, .095), seg=10, rings=7), lambda p, m: WAX.lerp(WARM, .5), 'head')
add(tube([(-.23, -.17, 1.415, .04), (-.30, -.08, 1.375, .058), (-.315, .0, 1.365, .062), (-.30, .08, 1.375, .058), (-.23, .17, 1.415, .04)], seg=8, n=1), lambda p, m: WAX.lerp(SHADE, .3), 'jaw')
add(ball((-.185, 0, 1.44), (.125, .165, .075), seg=14, rings=8), GUM, 'maw', 'mouth', face)
for i in range(5): y = -.12 + i * .06; add(lock((-.29 + .25 * y * y, y, 1.50), (-.305 + .25 * y * y, y, 1.50 - (.11 if i % 2 else .075)), .030, .9, (1, 0, 0), 0, 5, 2), TALLOW, 'teeth', 'horn', face)

# ---- fire
add(tube([(*(TOP + V((.02, 0, -.06))), .03), (*(TOP + V((-.01, 0, .10))), .026), (*(TOP + V((-.05, 0, .20))), .024)], seg=6, n=2), INK, 'head', 'horn', face)
blaze = lambda k, w, h, seg: lathe([(.0, 0), (.13 * w, .05 * h), (.21 * w, .17 * h), (.205 * w, .30 * h), (.13 * w, .52 * h), (.05 * w, .76 * h), (.0, .98 * h)], seg, TOP + V((-.03, 0, .11)), lambda z: (.05 * math.sin(z * 5), .03 * math.sin(z * 7), 0))
add(blaze(0, 1., .92, 10), lambda p, n: CORE.lerp(FIRE, step(2.50, 2.75, p.z)).lerp(TIP, step(2.80, 3.25, p.z)), 'flame', 'lamp', face)
T.settle([*T.flesh, *face], .004); E.build(rig, lean); face += E.parts
# ---- the snuffer, pushed back on his head
cone = lathe([(.0, .0), (.25, .0), (.275, -.02), (.285, .02), (.17, .30), (.075, .50), (.05, .53), (.075, .58), (.06, .64), (.0, .66)], 14); R = Euler((math.radians(-32), math.radians(30), 0)).to_matrix().to_4x4(); cone.data.transform(M.Translation(lean(V((.13, -.10, 2.30)))) @ R); paint(cone, lambda p, n: tin(p * 2.2, n).lerp(RIM, .5)); mark(cone, 'cloth')
soft = [*E.parts, *(o for o in face if o.vertex_groups[0].name == 'flame'), *T.wear([cone], bow(lean(V((-.245, 0, 1.14))), .36))]
T.bake(soft, distance=.6)

# ---- paper
CARD = lin(0xf2ead8)
card = lambda o, bone=None, c=CARD: add(o, c, bone, to=T.paper, hard=True)
card(tube([(0, 0, .22, .33), (.05, 0, .70, .27), (.08, 0, 1.12, .25), (.04, 0, 1.50, .29), (-.05, 0, 1.9, .34), (-.13, 0, 2.32, .32)], seg=6, n=1, tip=False)); card(lathe([(.0, .02), (.44, .02), (.84, .22), (.40, .13), (.0, .13)], 8), 'dish')
card(stick((.76, 0, .18), (1.16, 0, .46), .20, .03, (0, 0, 1), .7), 'dish')
for i, (z0, z1, a) in enumerate(((2.30, 1.45, 70), (2.30, 1.15, -72), (2.30, 1.25, 170), (2.30, 1.55, 118), (2.30, 1.6, -118))): card(lock(on(z0, a, -.02), on(z1, a, .03), .15, .35, V((-math.cos(math.radians(a)), math.sin(math.radians(a)), 0)), .02, 4, 3))
for s, n in zip(S, 'RL'): a, b, c = ARM[s]; card(stick(a + V((.0, -.05 * s, .04)), b, .11, .07, (1, 0, 0)), hold(s, n)); card(lock(b + V((0, 0, .05)), c + V((-.12, 0, -.24)), .13, .4, (-1, 0, 0), .05, 4, 3), hold(s, n))
for s in S: card(lock((-.33, .02 * s, 1.62), (-.32, .24 * s, 1.38), .085, .5, (-1, 0, 0), .1, 4, 2), 'tash')
card(tube([(-.20, -.18, 1.40, .035), (-.32, 0, 1.36, .055), (-.20, .18, 1.40, .035)], seg=4, n=1), 'jaw')
T.settle(T.paper, .003); shade(T.paper, hide=[*T.flesh, *face], strength=.9, distance=.7)

# ---- iron: a lamp post, in lengths, bolted at the collars
post = clay('ipost', [*stem(.012), *(lathe([(.0, z - .035), (r, z - .035), (r + .015, z), (r, z + .035), (.0, z + .035)], 16, (mid(z)[0].x, 0, 0)) for z, r in ((.52, .33), (1.10, .31), (2.24, .36)))], .028, 2, 620, relax=1)
T.plates(post, [(V((mid(z)[0].x, 0, z)), V((0, 0, 1)), lambda c: True) for z in (.80, 1.40)] + [(V((0, 0, 0)), V((0, 1, 0)), lambda c: c.z < 1.4 or c.x > .05)], WAX, gap=.15, stud=.030, thick=.012, low=.35)
T.plates(lathe([(r + .01 * (r > .5), z) for r, z in DISH], 20), seams((), (0,)), TIN, 'dish', gap=.24, stud=.034, thick=.008, low=.1); add(ringof((.98, 0, .30), .19, .055, 10, 6, (0, 1, 0)), TIN, 'dish', to=T.iron); add(tube([(.74, 0, .20, .06, .04), (.98, 0, .50, .12, .04), (1.10, 0, .53, .06, .035)], seg=6, n=1), TIN, 'dish', to=T.iron)
for s, n in zip(S, 'RL'): T.plates(clay(f'iarm{n}', limb(s, .012, 8), .022, 0, 170, relax=0), seams((), (), (ARM[s][1].z,)), WAX, hold(s, n), gap=.12, stud=.026, thick=.01)
for s in S: add(tube([(-.325, .02 * s, 1.615, .06), (-.355, .12 * s, 1.60, .068), (-.335, .20 * s, 1.50, .05), (-.315, .215 * s, 1.40, .06)], seg=6, n=1), WAX, 'tash', to=T.iron)
add(ball((-.325, 0, 1.655), (.08, .066, .10), seg=8, rings=5), TIN, 'head', to=T.iron); add(tube([(-.23, -.17, 1.415, .045), (-.315, .0, 1.365, .068), (-.23, .17, 1.415, .045)], seg=7, n=2), TIN, 'jaw', to=T.iron)
T.settle(T.iron, .004); shade(T.iron, hide=[*T.flesh, *face, *T.paper], distance=.6)

lump = freeze('ice', T.flesh, tris=260, pad=.09, close=.12, voxel=.05, icicles=((-.40, .06, .34), (-.38, -.12, .44), (-.26, -.30, .30), (-.24, .30, .30), (-.16, -.50, .30), (.12, -.34, .5), (.40, -.10, .5)))
paint(lump, lin(0x9fd4e6)); T.weigh(lump, spine)
T.finish('candle', lump)
exec(open(os.path.join(HERE, 'candle_acts.py')).read())
export('candle')
