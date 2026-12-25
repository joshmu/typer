"""The toast: one slice, one bite gone. Eyelids of butter, a tongue of jam, and it stands on its own crust.
Rebuild: scripts/game/models/build.sh toast"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_b import *
fresh(); random.seed(4)
CRUMB, GOLD, TOASTED, BURNT, CRUST, CRUSTD, CRUSTL, BUTTER, BUTTERD, JAM, WISP = lin(0xf3dfae), lin(0xd9a55a), lin(0xa8683a), lin(0x4a2a1f), lin(0x7a4527), lin(0x3f231a), lin(0xa86b3d), lin(0xf6d877), lin(0xd9a83e), lin(0x6f2b3e), lin(0xfaf4e4)
H = .17                                                                    # half as thick as a real slice would dare
HALF = [(.0, .24), (.42, .22), (.64, .27), (.72, .46), (.735, .80), (.72, 1.14), (.80, 1.27), (.925, 1.46), (.90, 1.74), (.70, 1.93), (.36, 1.985), (.0, 1.93)]
OUT = [(p.x, p.y) for p in spline([(*q, 0) for q in HALF], 3)]; OUT = OUT + [(-y, z) for y, z in OUT[1:-1]][::-1]
BITE = [(-1.05, 1.56, .22), (-.74, 1.50, .215), (-.53, 1.70, .20), (-.46, 1.98, .19), (-.90, 1.80, .30), (-.72, 2.0, .26)]   # on the near side, where everybody can see it
def edge(p):
	"""How far in from the crust."""
	q = V((p.y, p.z, 0)); return min((q - a.lerp(b, clamp((q - a).dot(b - a) / max(1e-9, (b - a).length_squared)))).length for a, b in RIMS)
RIMS = [(V((*a, 0)), V((*b, 0))) for a, b in zip(OUT, OUT[1:] + OUT[:1])]
bitten = lambda p: min(math.hypot(p.y - y, p.z - z) - r for y, z, r in BITE)
def lean(p):
	"""Dried out on one side first, so it has begun to curl."""
	x, y, z = p; w = noise.noise_vector(V((x * 1.2, y * 1.2, z * 1.2)) + V((5, 5, 1))) * .045 * min(1, z / .4); k = z - .9; return V((x + w.x + .11 * y * y * step(.3, 1.6, z) - .04 * k * k, y + w.y + .05 * k, z + w.z))
EC = {1: V((-H - .035, .315, 1.42)), -1: V((-H - .035, -.255, 1.36))}
E = Eyes(EC, {s: V((-.95, .22 * s, -.02)).normalized() for s in S}, .190, white=0xfbf0cf, iris=0xa8642a, lid=BUTTER, under=GOLD.lerp(TOASTED, .4), upper=-34, lower=52, pupil=.40, roll=9)
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .24), None), b1=('body', (0, 0, .72), None), head=('b1', (0, 0, 1.18), None), lobeR=('head', (0, .50, 1.55), None), lobeL=('head', (0, -.42, 1.50), None), butter=('head', (-.05, .22, 1.95), None), maw=('b1', (-H, .02, .92), None), jaw=('b1', (-H, .02, .82), None), teeth=('b1', (-H - .03, .02, 1.0), None), tongue=('jaw', (-H - .02, .02, .84), None), cap=('head', (0, .40, 1.97), None), bow=('body', (-H - .06, .0, .56), None), footR=('root', (0, .40, .26), None), footL=('root', (0, -.40, .26), None))
for i in range(3): bones[f'wisp{i}'] = ('head', (.10, (-.05, .34, .66)[i], 2.06), None)
bones |= E.bones('head'); rig = Rig({k: (p, lean(V(h)), None) for k, (p, h, t) in bones.items()})
def spine(p):
	a, b = step(.42, .84, p.z), step(.92, 1.36, p.z); c = step(.42, .74, p.y) * step(1.25, 1.55, p.z); d = step(-.32, -.56, p.y) * step(1.15, 1.42, p.z); w = dict(body=1 - a, b1=a * (1 - b), head=b * (1 - max(c, d)), lobeR=b * c, lobeL=b * d); return w
T = Making(rig, spine, lean); add = T.add; face = T.face

# ---- the parts
def slab(poly, x0, x1): o = prism(poly, x0, x1); o.data.transform(M(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); return o
def shrink(g):
	"""The outline, drawn in by g."""
	n = len(OUT); r = []
	for i in range(n): a, b = V((*OUT[i - 1], 0)), V((*OUT[(i + 1) % n], 0)); d = (b - a).normalized(); r.append((OUT[i][0] - d.y * g, OUT[i][1] + d.x * g))
	return r
nibble = lambda seg=16: [tube([(-.8, y, z, r), (.8, y, z, r)], seg=seg, n=1, tip=False) for y, z, r in BITE]
def crumb(p, n):
	e = edge(p); b = bitten(p); w = noise.noise(p * 4.5 + V((3, 1, 7))) + .5 * noise.noise(p * 12); flatly = abs(n.x)
	c = CRUMB.lerp(GOLD, step(-.35, .25, w + .55 * step(.05, .55, e))); c = c.lerp(TOASTED, step(.12, .62, w + .25 * step(.2, .6, e)) * .9)
	c = c.lerp(BURNT, step(.62, .28, math.hypot(p.y - .62, p.z - .34) + .12 * w) * .9)                                                # one corner caught
	crust = max(step(.105, .075, e), step(.55, .2, flatly)); k = CRUST.lerp(CRUSTD, step(-.1, .5, w + .4 * step(.9, .3, p.z))).lerp(CRUSTL, .7 * step(.3, .9, n.z)); c = c.lerp(k, crust)
	return c.lerp(CRUMB.lerp(GOLD, clamp(.3 * w)), step(.045, .02, b)) if e > .035 or b < .01 else c                                # and inside the bite it is still white
skin = clay('slice', [slab(OUT, -H, H)], .02, 6, 3000, 1, carve=[slab(shrink(.095), -.5, -H + .035), slab(shrink(.095), H - .035, .5), *nibble()], keep=lambda p: .4 * step(-.05, -.15, p.x)); add(skin, crumb)
def foot(s, f=0., seg=10): y = .40 * s; return tube([(.02, y, .36, .085 + f), (.0, y * 1.05, .19, .075 + f), (-.03, y * 1.12, .085, .10 + f, .08 + f), (-.17, y * 1.2, .075, .105 + f, .07 + f)], seg=seg, n=2)
for s, n in zip(S, 'RL'): add(foot(s), lambda p, m: CRUST.lerp(CRUSTD, .6 * step(.3, .05, p.z)), f'foot{n}')
# the pat of butter, half way through leaving
pat = lambda f=0.: [tube([(.06, .02, 1.985, .20 + f, .075 + f), (.04, .30, 2.03, .23 + f, .085 + f), (.05, .54, 1.99, .19 + f, .07 + f)], side=(1, 0, 0), power=.6, seg=16, n=3)]
def drip(y, z0, z1, w): return tube([(-.10, y, z0, w * 1.2), (-.205, y, z0 - .07, w), (-.215, y + .012, mix(z0, z1, .6), w * .72), (-.225, y + .005, z1, w * 1.15)], seg=9, n=2)
butter = clay('butter', [*pat(), drip(.04, 2.0, 1.60, .062), drip(.22, 2.02, 1.74, .055), drip(.55, 1.99, 1.44, .06), drip(.40, 2.02, 1.78, .05)], .018, 7, 760, 1)
add(butter, lambda p, n: BUTTER.lerp(BUTTERD, .8 * step(.15, -.7, n.z)).lerp(lin(0xfdf0b4), .7 * step(.5, .95, n.z)), 'butter')
for y, z, r in ((.52, .74, .05), (.44, .98, .035), (-.50, .92, .045), (-.42, .58, .035), (.10, .50, .035), (-.56, 1.16, .035), (.60, 1.24, .04), (.05, 1.70, .03)): add(ball((-H + .038, y, z), (.012, r, r * .8), seg=7, rings=4), lambda p, n: TOASTED.lerp(BURNT, .5))
# ---- a mouth torn, not cut
add(ball((-H + .035, .02, .92), (.055, .27, .075), seg=16, rings=8), lin(0x5a2024), 'maw', 'mouth', face)
add(tube([(-H + .02, -.26, .885, .035), (-H - .035, -.13, .845, .055), (-H - .045, .02, .835, .058), (-H - .035, .17, .845, .055), (-H + .02, .30, .885, .035)], seg=8, n=2), lambda p, n: GOLD.lerp(TOASTED, .45 + .5 * noise.noise(p * 9)), 'jaw')
add(tube([(-H, .04, .88, .10, .03), (-H - .07, .05, .86, .105, .032), (-H - .115, .06, .77, .095, .03), (-H - .11, .065, .66, .06, .025)], seg=8, n=2), JAM, 'tongue', 'mouth', face)
for i in range(7): y = -.20 + i * .073; add(lock((-H - .012 + .3 * y * y, y, 1.005), (-H - .03 + .3 * y * y, y + .01 * (-1) ** i, 1.005 - (.10, .065, .085, .06, .095, .06, .08)[i]), .037, .7, (1, 0, 0), 0, 4, 2), CRUMB.lerp(CRUSTL, .15 * (i % 3)), 'teeth', 'horn', face)
for i in range(3): y = (-.05, .34, .66)[i]; h = (.56, .72, .52)[i]; add(tube([(.10, y, 2.10, .02), (.10, y + .055, 2.10 + h * .28, .05), (.10, y - .045, 2.10 + h * .58, .055), (.10, y + .03, 2.10 + h * .84, .035), (.10, y, 2.10 + h, .012)], seg=4, n=4, side=(1, 0, 0)), WISP, f'wisp{i}', 'eye', face)
T.settle([*T.flesh, *face], .004); E.build(rig, lean); face += E.parts
soft = [*E.parts, *(o for o in face if o.vertex_groups[0].name[:4] == 'wisp'), *T.wear(nightcap(lean(V((.0, .44, 1.99))), .27, (-14, 4, 0), (1.3, .95, .0)), bow(lean(V((-H - .09, .0, .50))), .40))]
T.bake(soft, distance=.55)

# ---- paper
CARD = lin(0xf2ead8)
card = lambda o, bone=None, c=CARD: add(o, c, bone, to=T.paper, hard=True)
FLAT = [(.64, .24), (.74, .72), (.73, 1.18), (.95, 1.48), (.80, 1.90), (.28, 1.99), (-.26, 1.95), (-.34, 1.66), (-.56, 1.74), (-.60, 1.48), (-.86, 1.50), (-.90, 1.36), (-.73, 1.18), (-.74, .72), (-.64, .24)]
sheet = slab(FLAT, -.09, .09); bm = bmesh.new(); bm.from_mesh(sheet.data); bmesh.ops.dissolve_limit(bm, angle_limit=.02, verts=bm.verts, edges=bm.edges); [cut(bm, a, k) for a, k in ((2, .72), (2, 1.18), (1, .02))]
for v in bm.verts: v.co.x += .11 * (abs(v.co.y - .02) < .02) - .06                                       # one crease down the middle, two across
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(sheet.data); bm.free(); card(sheet)
for s, n in zip(S, 'RL'): card(lock((.04, .40 * s, .34), (-.26, .50 * s, .02), .14, .5, (0, 0, 1), 0, 4, 2), f'foot{n}')
card(tube([(.0, -.06, 2.03, .22, .05), (.0, .60, 2.03, .20, .05)], side=(1, 0, 0), seg=4, n=1, tip=False), 'butter')
for y, z in ((.04, 1.62), (.52, 1.52)): card(lock((-.19, y, 2.02), (-.23, y, z), .10, .3, (-1, 0, 0), .0, 4, 2), 'butter')
card(tube([(-H + .06, -.27, .885, .035), (-H - .03, .02, .835, .055), (-H + .06, .31, .885, .035)], seg=4, n=1), 'jaw')
T.settle(T.paper, .003); shade(T.paper, hide=[*T.flesh, *face], strength=.9, distance=.55)

# ---- iron: a griddle, with the bite taken out by somebody very determined
T.plates(clay('islice', [slab(OUT, -H - .01, H + .01)], .03, 3, 900, relax=1, carve=nibble(12)), seams((), (.0,), (.70, 1.18)), GOLD, gap=.17, stud=.036, thick=.014, low=.2)
T.plates(clay('ipat', [*pat(.01), drip(.04, 2.0, 1.60, .07), drip(.55, 1.99, 1.44, .07)], .028, 3, 260, relax=1), seams((), (.28,)), BUTTER, 'butter', gap=.16, stud=.030)
for s, n in zip(S, 'RL'): add(foot(s, .015, 7), CRUST, f'foot{n}', to=T.iron)
add(tube([(-H + .02, -.26, .885, .04), (-H - .035, -.13, .845, .06), (-H - .045, .02, .835, .063), (-H - .035, .17, .845, .06), (-H + .02, .30, .885, .04)], seg=7, n=1), CRUST, 'jaw', to=T.iron)
T.settle(T.iron, .004); shade(T.iron, hide=[*T.flesh, *face, *T.paper], distance=.55)

lump = freeze('ice', T.flesh, tris=240, pad=.10, close=.14, voxel=.05, icicles=((-.24, -.55, .20), (-.26, .12, .18), (-.24, .58, .22), (.10, -.86, .40), (-.02, -.80, .34), (.0, .88, .42), (.12, .80, .3), (.0, .1, .2), (-.02, -.15, .2)))
paint(lump, lin(0x9fd4e6)); T.weigh(lump, spine)
T.finish('toast', lump)
exec(open(os.path.join(HERE, 'toast_acts.py')).read())
export('toast')
