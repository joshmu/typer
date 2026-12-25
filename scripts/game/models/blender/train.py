"""The train: all chin and hat. It has a schedule and you are not on it.
Rebuild: scripts/game/models/build.sh train"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_c import *
fresh(); random.seed(8)
GREEN, DARK, SOOT, BRASS, CREAM, ROOF, RUST, TYRE, GUM, FIRE, COAL, SMOKE, WOOD, INK = lin(0x55705a), lin(0x2f4238), lin(0x4b4346), lin(0xd29a42), lin(0xeadcba), lin(0x6b4552), lin(0x8f4a38), lin(0x2b2728), lin(0x8a3a34), lin(0xffa436), lin(0x231f21), lin(0xdccfb8), lin(0x84603f), lin(0x1d1714)
AX, BR, SR = 1.10, .53, .61                                                 # height of the boiler's middle, its radius, the smokebox's
FUN = V((-1.04, 0, AX + .50)); PIN = V((-.62, 0, AX))
E = Eyes({s: V((-1.36, .37 * s, 1.60)) for s in S}, {s: V((-.92, .36 * s, .06)).normalized() for s in S}, .185, white=0xf7e8bc, iris=0xb8752a, lid=lin(0x4b5f50), under=lin(0x4b5f50), upper=-30, lower=52, pupil=.42, slit=1.1, roll=-9)
PUFF = FUN + V((.02, 0, 1.02)); WH = V((.10, 0, AX + BR + .10))
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.1, 0, .30), None), chest=('body', (.35, 0, AX), None), head=('chest', PIN, None), jaw=('head', (-.98, 0, .74), None), funnel=('head', FUN, None), stack=('funnel', FUN + V((0, 0, .42)), None), cab=('body', (.95, 0, .60), None), roof=('cab', (.95, 0, 1.78), None), whistle=('chest', WH, None), jet=('whistle', WH + V((0, 0, .30)), None), glow=('head', (-1.15, 0, .92), None), cap=('stack', FUN + V((-.05, 0, .96)), None), bow=('funnel', FUN + V((-.20, 0, .16)), None), axA=('body', (-.80, 0, .30), None), axB=('body', (.06, 0, .47), None), axC=('body', (.92, 0, .47), None), rod=('body', (.49, 0, .47), None))
for i in range(3): bones[f'puff{i}'] = ('stack', PUFF, None)
rig = Rig(bones | E.bones('head'))
neck = lambda p: (lambda h: dict(head=h, chest=1 - h))(step(-.25, -.74, p.x))
B = Bench(rig, neck); flesh, face, paper, iron = [], [], [], []
def worn(c, d=None, amount=.55):
	"""Paint gone patchy, and darker towards the rails."""
	d = d or c.lerp(INK, .6); return lambda p, n: c.lerp(d, clamp((noise.noise(p * 3.1) * .55 + .12) * amount * 1.6)).lerp(SOOT, .55 * step(.75, .15, p.z + noise.noise(p * 5) * .12))

# ---- the head: a drum with two lamp sockets, and a mouth cut into it
def drum(g=0.): return turned([(0, .20), (.012, SR - .10 + g), (.06, SR + g), (.70, SR + g), (.76, SR - .05 + g)], 26, (-1.42, 0, AX))
def socket(s, g=0.): return turned([(-.03, .235 + g), (.0, .25 + g), (.34, .235 + g), (.52, .16 + g)], 16, E.at[s] + V((.04, 0, 0)), (1, 0, .0))
def maw(g=0.): return tube([(-1.75, 0, .80, .46 - g, .19 - g), (-1.3, 0, .80, .46 - g, .20 - g), (-1.02, 0, .82, .36 - g, .13 - g)], seg=18, n=3, side=(0, 1, 0), power=.7)
def sooty(p, n):
	inside = p.x > -1.385 and p.x < -.9 and abs(p.y) < .47 and .58 < p.z < 1.03 and (n.x < .5) and math.hypot(p.y, p.z - AX) < SR - .06
	return GUM.lerp(INK, .45) if inside else worn(SOOT, INK, .4)(p, n)
head = B.add(clay('head', [drum(), socket(1), socket(-1), turned([(0, .24), (.14, .22)], 16, FUN + V((0, 0, -.03)), (0, 0, 1))], voxel=.026, fillet=4, tris=760, soft=1, carve=[maw()], keep=lambda p: step(-1.2, -1.36, p.x) * .5), sooty, 'head', flesh)
for s in S: B.add(turned([(-.055, .205), (-.065, .25), (.03, .262), (.045, .24)], 14, E.at[s] + V((.03, 0, 0)), (1, 0, 0)), BRASS, 'head', face, 'horn')
for i in range(9): a = math.radians(-6 + i * 24); B.add(rivet((-1.425, math.cos(a) * (SR - .11), AX + math.sin(a) * (SR - .11)), (-1, 0, 0), .036), SOOT.lerp(CREAM, .35), 'head', flesh)
for i in range(5): y = -.30 + i * .15; B.add(lock((-1.385, y, 1.0), (-1.40, y, 1.0 - .16 - .03 * (i % 2)), .062, .8, (1, 0, 0), 0, 5, 2), CREAM, 'head', face, 'horn')
B.add(ball((-1.20, 0, .86), (.14, .36, .15), seg=10, rings=6), FIRE, 'glow', face, 'lamp')

# ---- the chin: a cowcatcher that thinks it is a jaw
UP = [(-1.16, .60, .70), (-1.44, .47, .725), (-1.66, .25, .745), (-1.72, 0, .75), (-1.66, -.25, .745), (-1.44, -.47, .725), (-1.16, -.60, .70)]; LOW = [(-1.22, .76, .20), (-1.62, .58, .17), (-1.94, .30, .15), (-2.05, 0, .14), (-1.94, -.30, .15), (-1.62, -.58, .17), (-1.22, -.76, .20)]
B.add(tube([(*p, .072, .062) for p in UP], seg=7, n=1, side=(0, 0, 1)), worn(RUST), 'jaw', flesh); B.add(tube([(*p, .050, .045) for p in LOW], seg=5, n=1, side=(0, 0, 1)), worn(RUST), 'jaw', flesh)
uq, lq = spline(UP, 6), spline(LOW, 6); N = 11
def along(q, t): i = t * (len(q) - 1); k = min(int(i), len(q) - 2); return q[k].lerp(q[k + 1], i - k)
for i in range(N):
	t = (i + .5) / N; a, b = along(uq, t), along(lq, t); o = tube([(*a, .064, .035), (*(a.lerp(b, .5) + V((-.05, 0, 0))), .062, .036), (*b, .042, .03)], seg=5, n=1, tip=False, side=(0, 1, 0) if .2 < t < .8 else (1, 0, 0)); B.add(o, lambda p, n: CREAM.lerp(WOOD, .5 * step(.45, .16, p.z)), 'jaw', face, 'horn')
B.add(prism([(-.92, -.42), (-1.18, -.55), (-1.46, -.44), (-1.68, -.22), (-1.72, 0), (-1.68, .22), (-1.46, .44), (-1.18, .55), (-.92, .42)], .66, .705, 'z'), GUM, 'jaw', face, 'mouth', hard=True)

# ---- the hat: a chimney far too big for it
STACK = [(0, .215), (.07, .175), (.22, .160), (.40, .175), (.47, .225), (.74, .425), (.82, .445), (.90, .425), (1.05, .255), (1.09, .245), (1.09, .195), (.98, .17)]
def hat(k, g=0., rows=None, open_=False):
	o = turned([(p, r + g) for p, r in (rows or STACK)], k, FUN, (0, 0, 1), open_=open_)
	for v in o.data.vertices: h = v.co.z - FUN.z; v.co.x += .16 * h * h - .05 * h; v.co.y += .05 * math.sin(h * 2.6)  # it has been under low bridges
	return o
sway = lambda p: (lambda k: dict(funnel=1 - k, stack=k))(step(FUN.z + .30, FUN.z + .52, p.z))
def hatpaint(p, n): h = p.z - FUN.z; return INK if h > 1.0 and n.z > .3 and math.hypot(p.x - FUN.x, p.y) < .27 or (h > .9 and n.dot(V((p.x - FUN.x - .14, p.y, 0))) < 0) else BRASS.lerp(INK, .1) if .72 < h < .92 else worn(SOOT, INK, .5)(p, n)
B.add(hat(20), hatpaint, sway, flesh); B.add(hat(16, .015, [(.13, .165), (.155, .185), (.20, .185), (.225, .165)], True), BRASS, sway, flesh)
for i in range(3):
	r = [.26, .32, .28, .34][i]
	for q, k in (((0, 0, 0), 1.), ((r * .75, .12, -r * .1), .72), ((-r * .5, -r * .6, r * .15), .66)): B.add(ball(PUFF + V(q), r * k, seg=7, rings=5), lambda p, n: SMOKE.lerp(SOOT, .30 * step(.2, -.7, n.z)), f'puff{i}', face, 'cloth')

# ---- the boiler: a barrel with hoops, soft enough to breathe
X = [-.74, -.60, -.44, -.24, .0, .30, .60]
def barrel(k=18, g=0., xs=X): return turned([(x, BR + g + .035 * math.sin((x + .74) / 1.34 * math.pi)) for x in xs], k, (0, 0, AX))
def belly(p, n): return worn(GREEN, DARK)(p, n)
B.add(barrel(), belly, None, flesh)
for x in (-.60, -.10, .40): r = BR + .035 * math.sin((x + .74) / 1.34 * math.pi); B.add(turned([(-.045, r), (-.035, r + .022), (.035, r + .022), (.045, r)], 18, (x, 0, AX), open_=True), BRASS, None, flesh)
for x in (-.36, .15):
	for i in range(7): a = math.radians(-30 + i * 240 / 6); d = V((0, math.cos(a), math.sin(a))); B.add(rivet(V((x, 0, AX)) + d * (BR + .034), d, .032), GREEN.lerp(CREAM, .25), None, flesh)
B.add(turned([(0, .23), (.05, .19), (.14, .19), (.24, .15), (.30, .06)], 14, (-.32, 0, AX + BR - .02), (0, 0, 1)), BRASS, 'chest', flesh)
B.add(turned([(0, .055), (.10, .055), (.11, .09), (.25, .085), (.31, .03)], 10, WH + V((0, 0, -.08)), (0, 0, 1)), BRASS, 'whistle', flesh)
for s in S:
	B.add(tube([(-1.30, s * (SR + .035), AX + .10, .022), (-.75, s * (SR + .035), AX + .14, .022), (.48, s * (BR + .10), AX + .14, .022)], seg=5, n=2, side=(0, 1, 0)), BRASS, None, flesh)
	for x in (-.62, .10): B.add(bar((x, s * (BR - .02), AX + .13), (x, s * (BR + .10), AX + .13), .022, k=5), BRASS, None, flesh)
jets = [B.add(tube([(*(WH + V((0, 0, .30))), .03), (*(WH + V((dx * .45, dy * .45, .72))), .085), (*(WH + V((dx, dy, 1.05))), .03)], seg=5, n=2, side=(1, 0, 0), tip=False), lin(0xf1e8d6), 'jet', face, 'cloth') for dx, dy in ((.02, -.02), (.36, .22), (-.30, -.26), (.30, -.30))]

# ---- frame, wheels and rods
B.add(box(-1.18, 1.76, -.37, .37, .40, .60, n=(3, 1, 1)), SOOT, 'body', flesh, bevel=.02); B.add(box(-1.24, -1.06, -.66, .66, .44, .68), worn(RUST), 'body', flesh, bevel=.025); B.add(box(-.92, 1.34, -.62, .62, .60, .67, n=(3, 1, 1)), worn(RUST), 'body', flesh, bevel=.018)
WH_ = [('axA', (-.80, .30), .235, 5, 10), ('axB', (.06, .47), .405, 6, 15), ('axC', (.92, .47), .405, 6, 15)]
for s in S:
	for bone, (x, z), r, sp, k in WH_:
		ob = wheel((x, .55 * s, z), r, .13, sp, k); B.add(ob[0], TYRE.lerp(CREAM, .16), bone, flesh, 'horn'); B.many(ob[1:], RUST.lerp(CREAM, .06), bone, flesh, 'horn')
	B.add(turned([(-.30, .165), (-.27, .185), (.24, .185), (.27, .165)], 12, (-.80, .70 * s, .50)), worn(GREEN, DARK), 'body', flesh); B.add(bar((-.53, .72 * s, .47), (.0, .72 * s, .47), .030, k=6), CREAM.lerp(SOOT, .4), 'body', flesh)
	y0, y1 = sorted((s * .665, s * .715)); B.add(box(.06 - .20, .92 - .12, y0, y1, .47 - .045 - .19, .47 + .045 - .19), CREAM.lerp(SOOT, .3), 'rod', face, 'horn', bevel=.012)
	for x in (.06 - .16, .92 - .16): B.add(turned([(0, .07), (.05 * s, .06)], 8, (x, s * .70, .47 - .19), (0, s, 0)), BRASS, 'rod', face, 'horn')

# ---- the cab, its lit window, a roof that does not quite fit, and coal
def cabin(g=0., floor=.62):
	out = [box(.56 - g, .62 + g, -.60 - g, .60 + g, floor, 1.80, n=(1, 2, 2)), box(1.30 - g, 1.36 + g, -.60 - g, .60 + g, floor, 1.80, n=(1, 2, 2))]
	for s in S:
		y0, y1 = sorted((s * (.54 - g), s * (.60 + g))); out += [box(.56, 1.36, y0, y1, floor, 1.16, n=(2, 1, 1)), box(.56, 1.36, y0, y1, 1.62, 1.80), box(.56, .70, y0, y1, 1.14, 1.64), box(1.20, 1.36, y0, y1, 1.14, 1.64)]
	return out
def leanc(o):
	for v in o.data.vertices: k = clamp((v.co.z - .6) / 1.3); v.co.x += .10 * k * k; v.co.y += .03 * math.sin(v.co.z * 3) * k
	return o
for o in cabin(): B.add(leanc(o), worn(GREEN, DARK), 'cab', flesh, bevel=.014)
def roof(k=8, g=0., x0=.38, x1=1.60): pts = [((.74 + g) * math.cos(a), 1.78 + (.26 + g) * math.sin(a)) for a in (math.pi * i / k for i in range(k + 1))]; return leanc(prism([(.74 + g, 1.74), *pts, (-.74 - g, 1.74)], x0 - g, x1 + g, 'x'))
B.add(roof(), worn(ROOF), 'roof', flesh, bevel=.02)
for x in (.62, 1.36): B.add(leanc(prism([(.755 * math.cos(a), 1.78 + .282 * math.sin(a)) for a in (math.pi * i / 8 for i in range(9))], x, x + .05, 'x')), ROOF.lerp(CREAM, .2), 'roof', flesh)
B.add(leanc(box(.66, 1.28, -.50, .50, 1.14, 1.63)), lin(0xf3c667), 'cab', face, 'lamp')
for s in S:
	y0, y1 = sorted((s * .59, s * .645)); B.add(leanc(box(.64, 1.26, y0, y1, 1.10, 1.165)), CREAM, 'cab', flesh, bevel=.012)
	for z0, z1 in ((.74, .765), (1.02, 1.045)): B.add(leanc(box(.64, 1.28, *sorted((s * .60, s * .612)), z0, z1)), BRASS, 'cab', flesh)
	for x in (.64, 1.255): B.add(leanc(box(x, x + .025, *sorted((s * .60, s * .612)), .74, 1.045)), BRASS, 'cab', flesh)
	B.add(turned([(0, .125), (.03, .125), (.04, .09)], 12, (-.045 + 1.0, .60 * s, .895), (0, s, 0)), BRASS, 'cab', flesh)
B.add(box(1.36, 1.84, -.56, .56, .60, 1.16, n=(1, 1, 1), top=(1.10, 1.06)), worn(GREEN, DARK), 'body', flesh, bevel=.02)
for i in range(6): x, y = 1.48 + .24 * (i % 2), -.36 + .36 * (i // 2); B.add(ball((x, y, 1.17 + .07 * math.sin(i * 2.3)), (.20, .22, .18), (i * 40, i * 31, 0), 6, 4), COAL.lerp(SMOKE, .10 * (i % 2)), 'body', flesh, hard=True)
# ---- a few yards of its own railway, laid in a hurry
for i in range(7): x = -1.75 + i * .60; B.add(box(x - .10, x + .10, -.84 + .05 * math.sin(i * 2.1), .84 + .05 * math.cos(i * 1.7), .0, .05, turn=Euler((0, 0, .09 * math.sin(i * 2.7))).to_matrix()), worn(WOOD), 'root', flesh, hard=True)
for s in S: B.add(tube([(x, s * .55 + .025 * math.sin(x * 2), .066, .042, .030) for x in (-2.1, -1.0, .2, 1.3, 2.15)], seg=4, n=2, side=(0, 1, 0)), CREAM.lerp(SOOT, .55), 'root', flesh)

cp = V((FUN.x + .10, 0, FUN.z + 1.06)); cap = nightcap(cp, .34, (0, -10, 0), (1.4, -.9, -.2)); ties = bow(FUN + V((-.21, -.06, .17)), .40, V((-1, -.35, .1)))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
wispy = [o for o in face if o.vertex_groups[0].name[:4] in ('puff', 'jet')]; E.build(rig); face += E.parts
soft = [*E.parts, *cap, *ties, *wispy]
shade([o for o in [*flesh, *face] if o not in soft], hide=[*cap, *ties, *wispy, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))], distance=.7); shade(soft, strength=.35, ground=False)

# ---- paper: the sort you cut out of the back of a cereal box
CARD, TINT = lin(0xf2ead8), lin(0xb0a99a)
def card(o, c=CARD, bone=None): return B.add(o, c, bone, paper, hard=True)
card(barrel(8, .0, [-.74, .60]), CARD); card(clay('phead', [turned([(0, SR + .02), (.74, SR + .02)], 8, (-1.42, 0, AX))], .03, 0, 110, carve=[box(-1.9, -1.0, -.46, .46, .60, 1.0)], relax=0), TINT, 'head')
for s in S: card(turned([(-.02, .26), (.40, .22)], 6, E.at[s] + V((.03, 0, 0)), (1, 0, 0)), CARD, 'head')
card(hat(6, .02, [(0, .2), (.42, .18), (.80, .47), (1.08, .24)]), TINT, sway); card(turned([(0, .22), (.26, .17)], 6, (-.32, 0, AX + BR - .02), (0, 0, 1)), CARD, 'chest')
card(box(-1.24, 1.80, -.37, .37, .40, .62), CARD, 'body'); card(box(-1.24, -1.04, -.68, .68, .44, .70), TINT, 'body'); card(box(-.92, 1.34, -.62, .62, .60, .66), CARD, 'body')
for o in cabin(): card(leanc(o), CARD, 'cab')
card(roof(4), TINT, 'roof'); card(box(1.36, 1.84, -.56, .56, .60, 1.22, top=(1.10, 1.06)), CARD, 'body')
for bone, (x, z), rr, *_ in WH_:
	for s in S: card(turned([(-.04, rr), (.04, rr)], 8, (x, .55 * s, z), (0, 1, 0)), TINT, bone); card(turned([(0, rr * .3), (.05, rr * .3)], 6, (x, .585 * s, z), (0, s, 0)), CARD, bone)
def skirt(bm):
	U = [bm.verts.new(V(p) + V((.05, 0, 0))) for p in UP]; L = [bm.verts.new(V(p) + V((.05, 0, -.04))) for p in LOW]; M_ = [bm.verts.new(V((-1.05, y, .24))) for y in (.5, -.5)]
	for i in range(6): bm.faces.new((U[i], U[i + 1], L[i + 1])); bm.faces.new((U[i], L[i + 1], L[i]))
card(solid(skirt), CARD, 'jaw')
shade(paper, hide=[*flesh, *face], strength=.9, distance=.7)

# ---- iron: an armoured train, with everything soft about it bolted over
B.plated(barrel(14, .035, [-.74, -.3, .14, .60]), seams((-.30, .14), (), (AX,)), GREEN, None, iron, gap=.20, stud=.040)
B.plated(clay('ihead', [turned([(0, SR - .04), (.05, SR + .03), (.74, SR + .03)], 16, (-1.42, 0, AX)), socket(1, .03), socket(-1, .03)], .03, 2, 420, carve=[maw()], relax=0), seams((-1.05,), (), (1.12,)), SOOT, 'head', iron, gap=.21, stud=.040, low=.9)
B.plated(hat(10, .02, [(0, .22), (.42, .19), (.78, .44), (.88, .45), (1.09, .26), (1.09, .2), (.95, .18)]), seams((), (), (FUN.z + .45, FUN.z + .83)), SOOT, sway, iron, gap=.17, stud=.036, low=FUN.z + .1)
for s in S:
	y0, y1 = sorted((s * .66, s * .74)); B.plated(box(-1.10, 1.78, y0, y1, .16, .80, n=(4, 1, 1), top=(.98, 1)), seams((-.38, .34, 1.06)), RUST, 'body', iron, gap=.20, stud=.038, low=.1)
B.plated(box(.54, 1.38, -.62, .62, .62, 1.80, n=(1, 1, 1)), seams((), (0,), (1.20,)), GREEN, 'cab', iron, gap=.22, stud=.038)
for o in [box(.66, 1.26, *sorted((s * .60, s * .655)), 1.38, 1.46) for s in S]: B.add(o, CREAM, 'cab', iron)
B.plated(roof(5, .02), seams((.98,)), ROOF, 'roof', iron, gap=.24, stud=.038); B.plated(box(1.36, 1.84, -.58, .58, .60, 1.24), [], GREEN, 'body', iron, low=9)
B.add(box(-1.24, 1.80, -.37, .37, .40, .62), SOOT, 'body', iron); B.plated(box(-1.26, -1.05, -.70, .70, .42, .70), seams((), (0,)), RUST, 'body', iron, gap=.2, stud=.038)
B.add(turned([(0, .24), (.18, .2), (.28, .08)], 9, (-.32, 0, AX + BR - .02), (0, 0, 1)), BRASS, 'chest', iron)
def ram(bm):
	U = [bm.verts.new(V(p) + V((.06, 0, .0))) for p in UP]; L = [bm.verts.new(V(p) + V((.06, 0, -.03))) for p in LOW]
	for i in range(6): bm.faces.new((U[i], U[i + 1], L[i + 1], L[i]))
	bm.faces.new(U); bm.faces.new(L[::-1])
B.plated(solid(ram), seams((), (0,)), RUST, 'jaw', iron, gap=.18, stud=.036)
shade(iron, hide=[*flesh, *face, *paper], distance=.7)

over = [box(.30, 1.76, -.86, .86, 1.66, 2.16), *(box(-1.10, 1.80, *sorted((s * .58, s * .72)), .06, .78) for s in S)]; lump = freeze('ice', over + [o for o in flesh if o.vertex_groups[0].name != 'root' and max(o.dimensions) > .3] , tris=300, pad=.135, close=.16, voxel=.07, icicles=((-1.5, -.55, .30), (-1.75, .1, .3), (-1.2, -.68, .34), (-.55, -.62, .36), (-.2, -.64, .42), (.3, -.62, .34), (.75, -.70, .5), (1.2, -.70, .44), (1.6, -.58, .4), (1.7, .4, .4)))
[bpy.data.objects.remove(o) for o in over]; paint(lump, lin(0x9fd4e6)); rig.weigh(lump, lambda p: dict(cab=step(.20, .36, p.x)) | ({k: v * (1 - step(.20, .36, p.x)) * (1 - step(FUN.z + .05, FUN.z + .25, p.z)) for k, v in neck(p).items()}) | dict(funnel=(1 - step(.20, .36, p.x)) * step(FUN.z + .05, FUN.z + .25, p.z)))
count(flesh=flesh, face=face, paper=paper, iron=iron, eyes=E.parts, wheels=[o for o in flesh if o.vertex_groups[0].name[:2] == 'ax'], smoke=wispy, worn=[*cap, *ties])
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'train_acts.py')).read())
export('train')
