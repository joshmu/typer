"""The tree: a kind old pear with a nose that grew when it was not looking, and a haircut somebody gave it with a bowl.
The road goes over the top, so the haircut is flat.
Rebuild: scripts/game/models/build.sh tree"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; from kit_e import *
fresh(); random.seed(9)
BARK, DARK, PALE, LEAF, SHADY, TIP, MOSS, PEAR, INK, GUM, WOOD = lin(0x8a6546), lin(0x4a3228), lin(0xb79068), lin(0x86993a), lin(0x4c6130), lin(0xb9b850), lin(0x7d8a3e), lin(0xd9b24a), lin(0x171210), lin(0x5a221f), lin(0xe0c08e)
F = V((-.86, -.51, 0)).normalized(); SIDE = V((.51, -.86, 0)).normalized()                             # it looks at the reader out of the corner of its face
TRUNK = [(.10, .0, .02, .60, .54), (.06, .0, .26, .47, .43), (.0, .0, .62, .49, .45), (-.05, .0, 1.0, .47, .43), (-.02, .0, 1.34, .36, .33), (.08, .0, 1.70, .30, .28)]
stem = Line(TRUNK); mid = lambda z: next((a.lerp(b, (z - a.z) / (b.z - a.z)) for a, b in zip(stem.p, stem.p[1:]) if a.z <= z <= b.z), stem.p[-1])
EYE = {s: mid(1.13) + F * .37 + SIDE * (-.215 * s) + V((0, 0, .02 * s)) for s in S}
E = Eyes(EYE, {s: (F + SIDE * (-.30 * s) + V((0, 0, .03))).normalized() for s in S}, .165, white=0xf5ecd4, iris=0x6f8a35, lid=BARK.lerp(DARK, .25), under=BARK, upper=-24, lower=48, pupil=.47, slit=1.15, roll=12)
N0 = mid(.93) + F * .40; NOSE = [(*N0, .125, .13), (*(N0 + F * .24 + V((0, 0, .03))), .10, .10), (*(N0 + F * .52 + V((0, 0, -.02))), .082, .085), (*(N0 + F * .78 + SIDE * -.04 + V((0, 0, .06))), .072, .072), (*(N0 + F * 1.02 + SIDE * -.02 + V((0, 0, .20))), .05, .05)]
snout = Line(NOSE); MOUTH = mid(.62) + F * .445
HAIR = V((.06, 0, 1.99))                                                                                 # middle of the crown
ARM = {s: [mid(1.26) - SIDE * (.34 * s), mid(1.26) - SIDE * (.78 * s) + V((0, 0, .02)), mid(1.0) - SIDE * (1.04 * s) + F * .16 + V((0, 0, -.16)), mid(1.0) - SIDE * (1.08 * s) + F * .28 + V((0, 0, -.32))] for s in S}  # R is the far one, L the near
bones = dict(root=(None, (0, 0, 0), None), body=('root', (.05, 0, .02), None), waist=('body', mid(.30), None), head=('waist', mid(.72), None), crown=('head', mid(1.52), None), front=('crown', HAIR + V((-.45, 0, -.12)), None), back=('crown', HAIR + V((.45, 0, -.12)), None), near=('crown', HAIR + V((0, -.40, -.14)), None), far=('crown', HAIR + V((0, .40, -.14)), None),
	nose0=('head', N0, None), nose1=('nose0', snout.at(snout.L * .5), None), sprig=('nose1', snout.at(snout.L * .80) + V((0, 0, .05)), None), mouth=('head', MOUTH, None), jaw=('head', MOUTH, None), teeth=('head', MOUTH + V((0, 0, .08)), None), tongue=('jaw', MOUTH - F * .08, None), cap=('crown', HAIR + F * .30 + SIDE * .30 + V((0, 0, .30)), None), bow=('head', mid(.46) + F * .60, None))
for s, n in zip(S, 'RL'): a = ARM[s]; bones |= {f'arm{n}': ('head', a[0], a[1]), f'fore{n}': (f'arm{n}', a[1], a[2]), f'hand{n}': (f'fore{n}', a[2], None)}
bones['gift'] = ('handL', ARM[-1][3] + V((-.04, 0, -.06)), None)
TOES = {'A': (-.62, -.40), 'B': (-.66, .30), 'C': (.62, -.46), 'D': (.72, .34)}
for k, (x, y) in TOES.items(): bones[f'toe{k}'] = ('body', (x * .55, y * .55, .12), None)
rig = Rig(bones | E.bones('head')); flesh = []; face = []

# ---- the trunk: a sack of bark on four toes
def trunk(f=0., seg=22, n=5): return tube([(x, y, z, a + f, b + f) for x, y, z, a, b in TRUNK], seg=seg, n=n, side=(0, 1, 0))
def toes(f=0., seg=10, n=3): return [tube([(x * .25, y * .25, .30, .20 + f, .20 + f), (x * .72, y * .72, .17, .17 + f, .15 + f), (x * 1.12, y * 1.12 + .03, .07, .115 + f, .085 + f), (x * 1.42, y * 1.36 + .05, .035, .035 + f, .035 + f)], seg=seg, n=n, side=(-y, x, 0)) for x, y in TOES.values()]
def nose(f=0., seg=12, n=4): return tube([(*p[:3], p[3] + f, p[4] + f) for p in NOSE], seg=seg, n=n, side=SIDE)
def arm(s, f=0., seg=9, n=3): a = ARM[s]; return tube([(*(a[0] + SIDE * (.20 * s)), .14 + f), (*a[0], .11 + f), (*a[1], .078 + f), (*a[2], .058 + f), (*a[3], .04 + f)], seg=seg, n=n, side=(1, 0, 0))
def fingers(s, f=0., seg=6, n=2): a = ARM[s]; return [tube([(*(a[2] - V((0, 0, -.03))), .045 + f), (*(a[2] + F * (x * .5) - SIDE * (y * .5 * s) + V((0, 0, z * .55))), .042 + f), (*(a[2] + F * x - SIDE * (y * s) + V((0, 0, z))), .016 + f)], seg=seg, n=n, side=SIDE) for x, y, z in ((.32, .06, -.12), (.18, .16, -.30), (.02, .04, -.34))]
brow = lambda f=0.: [tube([(*(EYE[s] + SIDE * (.15 * s) + F * .07 + V((0, 0, .19))), .065 + f), (*(EYE[s] + F * .10 + V((0, 0, .215))), .085 + f), (*(EYE[s] + SIDE * (-.19 * s) + F * -.02 + V((0, 0, .09))), .05 + f)], seg=8, n=3, side=(0, 0, 1)) for s in S]
sockets = lambda r=.205: [ball(EYE[s] - F * .05, r) for s in S]
gob = tube([(*(MOUTH + SIDE * a + V((0, 0, .02 - .35 * a * a))), .10, .055) for a in (-.27, -.14, 0, .14, .27)], seg=8, n=2, side=F)
skin = clay('skin', [trunk(), *toes(), nose(), *brow(), *sockets(), ball(mid(.70) + V((.30, .30, 0)), (.20, .16, .16)), ball(mid(.62) + F * .42 + V((0, 0, -.17)), (.10, .22, .06), (0, 0, 30))], voxel=.026, fillet=6, tris=2100, soft=1, carve=[gob, ball(mid(.68) + V((.38, .46, 0)), (.10, .10, .11))], keep=lambda p: step(-.1, -.4, p.x) * step(.3, .6, p.z) * .5)
def bark(p, n):
	a = math.atan2(p.y, p.x - mid(clamp(p.z, .1, 1.6)).x); w = noise.noise(p * 2.4); g = noise.noise(V((a * 3.4, p.z * .9 + w * .5, 7))); c = BARK.lerp(DARK, step(.10, .34, g) * .75).lerp(PALE, step(-.12, -.36, g) * .55); c = c.lerp(DARK, step(1.42, 1.62, p.z) * .7)
	out = step(.38, .75, snout.near(p)[0]) * step(.2, .1, snout.near(p)[1]); c = c.lerp(BARK.lerp(PALE, .45), out).lerp(WOOD, step(snout.L - .06, snout.L - .02, snout.near(p)[0]) * out)
	if abs((p - MOUTH).dot(F)) < .20 and (p - MOUTH).length < .30 and n.dot(F) < .3: c = c.lerp(GUM, .8)
	return c.lerp(MOSS, step(.30, .75, n.z) * step(.30, .10, p.z) * .75 + step(.1, .4, w) * step(.2, .9, n.x) * step(1.2, .5, p.z) * .7)
stand(skin); paint(skin, bark); mark(skin)
def limbs(p):
	z = p.z; w = {'body': step(.55, .15, z), 'waist': step(.15, .55, z) * step(.95, .60, z), 'head': step(.60, .95, z) * step(1.68, 1.44, z), 'crown': step(1.44, 1.68, z)}
	for k, (x, y) in TOES.items():
		d = V((x, y)).normalized(); t = V((p.x - .06, p.y)).dot(d); k2 = step(.40, .66, t) * step(.42, .24, z); w = {a: b * (1 - k2) for a, b in w.items()} | {f'toe{k}': k2}
	t, off = snout.near(p); k2 = step(.02, .16, t) * step(.26, .15, off) * step(.35, .50, (p - mid(clamp(p.z, .1, 1.6))).dot(F)); u = step(snout.L * .35, snout.L * .62, t); w = {a: b * (1 - k2) for a, b in w.items()}; w |= {'nose0': k2 * (1 - u), 'nose1': k2 * u}
	return w
def reach(s, n):
	L = Line([(*q, 0) for q in ARM[s]], 4); d1 = (ARM[s][1] - ARM[s][0]).length; d2 = d1 + (ARM[s][2] - ARM[s][1]).length; return along(L, [(f'arm{n}', 0), (f'fore{n}', d1), (f'hand{n}', d2)], .09)
rig.weigh(skin, limbs); flesh.append(skin)
for s, n in zip(S, 'RL'): o = clay(f'arm{n}', [arm(s), *fingers(s)], voxel=.018, fillet=4, tris=330, relax=1); paint(o, lambda p, q: BARK.lerp(DARK, step(.0, .4, noise.noise(p * 5)) * .6).lerp(PALE, step(0, -.4, noise.noise(p * 5)) * .5)); mark(o); rig.weigh(o, reach(s, n)); flesh.append(o)
def add(o, colour, bone, kind='skin', to=face, loose=0.): paint(o, colour); mark(o, kind, loose); rig.pin(o, bone) if isinstance(bone, str) else rig.weigh(o, bone); to.append(o); return o

# ---- the haircut: a flat heap, with four rows of leaves combed down and outwards, the fringe longest
RX, RY = 1.10, .84
def heap(f=0., seg=16): return [ball(HAIR + V((x, y, z)), (a + f, b + f, c + f), seg=seg, rings=9) for x, y, z, a, b, c in ((-.02, 0, .0, .98, .76, .29), (-.52, -.18, .03, .50, .48, .29), (.56, .16, .06, .50, .50, .27), (.42, -.40, -.01, .44, .36, .25), (-.38, .42, .0, .46, .34, .26), (.0, .0, -.18, .70, .56, .22))]
def lobes(p):
	d = p - HAIR; x, y = d.x / RX, d.y / RY; r = math.hypot(x, y); k = step(.25, .85, r) * .85; f, b, n, a = (max(0, q) ** 2 for q in (-x, x, -y, y)); t = f + b + n + a + 1e-6; return dict(crown=1 - k, front=k * f / t, back=k * b / t, near=k * n / t, far=k * a / t)
def green(p, n):
	d = p - HAIR; w = noise.noise(p * 2.8); return SHADY.lerp(LEAF, step(-.30, .06, d.z + w * .10)).lerp(TIP, step(.10, .33, d.z + w * .10) * step(.2, .8, n.z) * .75)
hair = clay('hair', heap(), voxel=.04, fillet=8, tris=720, soft=1); add(hair, green, lobes, 'skin', flesh, lambda p: .25)
rows = ((-.17, .84, 17, .40, .165, -.78), (-.02, .96, 19, .37, .165, -.50), (.13, .88, 15, .36, .165, -.22), (.23, .60, 11, .34, .155, .02), (.285, .28, 6, .30, .15, .10))
def comb(rows, make):
	out = []
	for j, (z, r, k, L, w, fall) in enumerate(rows):
		for i in range(k):
			a = math.tau * (i + .5 * (j % 2)) / k + random.uniform(-.06, .06); d = V((math.cos(a), math.sin(a), 0)); b = HAIR + V((d.x * RX * r * .84, d.y * RY * r * .84, z + random.uniform(-.02, .02))); fr = max(0, d.dot(F)); l = L * random.uniform(.85, 1.15) * (1 + .12 * fr ** 3 * (j < 2)); tip = b + (V((d.x, d.y, fall)).normalized() + V((-d.y, d.x, 0)) * random.uniform(-.25, .25)) * l
			if j == 0 and fr > .85: tip.z += .20                                                        # parted over the eyes, or it could not see
			out.append(make(b, tip, w * random.uniform(.9, 1.1), j, d))
	return out
def leafy(b, tip, w, j, d):
	o = lock(b, tip, w, .42, V((d.x, d.y, 1.2)), .16, 5, 3); s = random.uniform(-.12, .2); return add(o, lambda p, n: SHADY.lerp(LEAF, .35 + j * .17 + s).lerp(TIP, clamp((p - b).length / (tip - b).length) ** 2 * (.40 + .15 * j)), lambda p, w0=lobes(b.lerp(tip, .4)): w0, 'skin', flesh, lambda p: .15 + .75 * clamp((p - b).length / (tip - b).length))
comb(rows, leafy)
def pear(c, r, bone, tilt=0.):
	c = V(c); add(tube([(*(c + V((0, 0, r * 1.5))), r * .30), (*(c + V((tilt * r, 0, r * .75))), r * .52), (*c, r * .95), (*(c - V((0, 0, r * .55))), r * .72)], seg=9, n=2, side=(1, 0, 0)), lambda p, n: PEAR.lerp(lin(0xb8862f), step(.3, -.6, n.z)).lerp(LEAF, step(.4, 1, n.z) * .5), bone, 'cloth'); add(tube([(*(c + V((0, 0, r * 1.6))), r * .14), (*(c + V((r * .2, 0, r * 2.5))), r * .10)], seg=4, n=1, tip=False), DARK, bone, 'cloth')
for x, y, z, r, b in ((-.60, -.78, -.40, .098, 'near'), (.50, -.92, -.38, .115, 'near'), (.98, -.36, -.30, .09, 'back'), (-1.06, .20, -.30, .085, 'front')): pear(HAIR + V((x, y, z)), r, b, .3)
pear(ARM[-1][3] + V((-.05, 0, -.26)), .115, 'gift')

# ---- the nose keeps one leaf, for best
q = snout.at(snout.L * .80) + V((0, 0, .045)); add(tube([(*q, .016), (*(q + V((.03, -.02, .13))), .011)], seg=4, n=1, tip=False), DARK, 'sprig', 'cloth')
for d, L in ((V((-.55, -.35, .55)), .26), (V((.65, -.1, .5)), .19)): t = q + V((.03, -.02, .12)); add(leaf(t, t + d.normalized() * L, L * .33, (0, 0, 1), 3, .16, .18, .3, .02), lambda p, n: LEAF.lerp(TIP, .5), 'sprig', 'cloth')
# ---- a mouth that is only a crack until it is hungry
dm = lambda o: (o.data.transform(M.Translation(MOUTH) @ F.to_track_quat('X', 'Z').to_matrix().to_4x4()), o)[1]
add(dm(ball((-.02, 0, 0), (.07, .25, .19), seg=14, rings=7)), GUM.lerp(INK, .4), 'mouth', 'mouth')
add(dm(tube([(.00, -.29, .03, .05), (.045, -.15, -.055, .062), (.055, 0, -.075, .066), (.045, .15, -.055, .062), (.00, .29, .03, .05)], seg=7, n=2, side=(1, 0, 0))), lambda p, n: BARK.lerp(PALE, .3 + .4 * noise.noise(p * 7)), 'jaw', 'lid')
for i, y in enumerate((-.17, -.055, .06, .17)): add(dm(lock((.03, y, .10), (.06, y * .9, -.06 - .04 * (i % 2)), .042, .8, (1, 0, 0), 0, 5, 2)), WOOD, 'teeth', 'horn')
add(dm(tube([(-.02, 0, -.06, .11, .035), (.12, 0, -.08, .11, .04), (.27, .02, -.17, .085, .035), (.33, .03, -.31, .05, .028)], seg=7, n=2, side=(0, 1, 0))), lin(0x7d9440), 'tongue', 'mouth')  # its tongue is a leaf too
E.build(rig); face += E.parts
cap = nightcap(HAIR + F * .30 + SIDE * .30 + V((0, 0, .27)), .36, (10, -14, 0), (1.2, -1.0, -.05)); ties = bow(mid(.46) + F * .60, .40, F)
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
soft = [*E.parts, *cap, *ties]; shy = [o for o in face if o.vertex_groups[0].name in ('mouth', 'teeth', 'tongue', 'jaw', 'gift')]
census(flesh=flesh, face=face, hair=flesh[1:])
shade([o for o in [*flesh, *face] if o not in soft and o not in shy], hide=[*shy, *cap, *ties, *(o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek'))], distance=.8); shade([*soft, *shy], strength=.3, ground=False)

# ---- paper: a square trunk, a crown of flat folds and a fringe cut with scissors
def slip(b, tip, w, j, d):
	s = V((-d.y, d.x, 0)); m = b.lerp(tip, .45) + d * .03 + V((0, 0, .03)); bm = bmesh.new(); q = [bm.verts.new(p) for p in (b - s * w * .55, m - s * w, tip, m + s * w, b + s * w * .55)]; bm.faces.new((q[0], q[1], q[3], q[4])); bm.faces.new((q[1], q[2], q[3])); o = hard(obj('slip', bm)); paint(o, LEAF); mark(o); rig.weigh(o, lambda p, w0=lobes(b.lerp(tip, .4)): w0); return o
pt = fold('fold', [trunk(.0, 7, 1), *toes(.01, 5, 1), *brow(.02)], 190, .04, 1, even=False); stand(pt); ph = fold('foldh', heap(-.02, 9), 110, .05, 1, even=False); random.seed(4)
fringe = comb(((-.10, .92, 13, .50, .23, -.80), (.10, .86, 11, .46, .23, -.34)), slip); limb = [nose(0, 4, 1), *(arm(s, .01, 4, 1) for s in S), *(x for s in S for x in fingers(s, .006, 3, 1))]
owner = [limbs, *(reach(s, n) for s, n in zip(S, 'RL')), *(reach(s, n) for s, n in zip(S, 'RL') for _ in range(3))]
for o, w in ((pt, limbs), *zip(limb, owner)): borrow(o, skin); mark(o); rig.weigh(o, w)
borrow(ph, hair); mark(ph); rig.weigh(ph, lobes); paper = [pt, ph, *fringe, *limb]; shade(paper, hide=[*flesh, *face], strength=.9)

# ---- iron: a water tower on a drainpipe
any_ = lambda c: True; Z = lambda z, w=any_: (V((0, 0, z)), V((0, 0, 1)), w)
it = clay('it', [trunk(.0, 14, 3), *toes(.0, 8, 2), *brow(.01), *sockets(.185)], voxel=.04, fillet=2, tris=430, relax=1, carve=[tube([(*(MOUTH + SIDE * a + V((0, 0, .02 - .35 * a * a))), .10, .055) for a in (-.27, -.14, 0, .14, .27)], seg=8, n=2, side=F)])
stand(it)
def dome(k=12):
	prof = [(-.36, .60), (-.24, 1.02), (.0, 1.08), (.17, .82), (.29, .44), (.33, .0)]; bm = bmesh.new(); L = [[bm.verts.new(HAIR + V((math.cos(a) * r * RX * .98, math.sin(a) * r * RY * .98, z))) for a in (math.tau * i / k for i in range(k))] for z, r in prof[:-1]]; t = bm.verts.new(HAIR + V((0, 0, .33))); u = bm.verts.new(HAIR + V((0, 0, -.28)))
	for a, b in zip(L, L[1:]): [bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i])) for i in range(k)]
	for i in range(k): bm.faces.new((L[-1][i], L[-1][(i + 1) % k], t)); bm.faces.new((L[0][(i + 1) % k], L[0][i], u))
	bmesh.ops.triangulate(bm, faces=bm.faces); return obj('dome', bm)
iron = [plate(it, [Z(.34), Z(.84), Z(1.30), (V((0, 0, 0)), SIDE, lambda c: .34 < c.z < .84)], stud=.042, gap=.24, thick=.022, low=.10), plate(dome(), [Z(HAIR.z - .02), Z(HAIR.z + .22), *((HAIR, V((math.sin(a), -math.cos(a), 0)), lambda c: c.z > HAIR.z - .02) for a in (.4, .4 + math.pi / 3, .4 + math.pi * 2 / 3))], stud=.044, gap=.25, thick=.022)]
collar = lambda c, d, r: tube([(*(V(c) - V(d) * .035), r), (*(V(c) + V(d) * .035), r)], seg=8, n=1, tip=False, side=V((0, 0, 1)).cross(V(d)) if abs(V(d).z) < .9 else (1, 0, 0))
pipes = [nose(.004, 7, 2), *(arm(s, .006, 6, 2) for s in S), *(x for s in S for x in fingers(s, .004, 4, 1)), collar(snout.at(.10), snout.way(.10), .19), collar(snout.at(snout.L * .55), snout.way(snout.L * .55), .125), *(collar(ARM[s][1], (ARM[s][2] - ARM[s][0]).normalized(), .115) for s in S)]
for o in pipes: mark(o)
iron += pipes; [borrow(o, hair if i == 1 else skin) for i, o in enumerate(iron)]; [rig.weigh(o, w) for o, w in zip(iron, [limbs, lobes, *owner, limbs, limbs, *(reach(s, n) for s, n in zip(S, 'RL'))])]; shade(iron, hide=[*flesh, *face, *paper])

lump = freeze('ice', [*flesh[:3], hair, *heap(.10)], tris=260, pad=.10, close=.16, voxel=.065, icicles=[(HAIR.x + math.cos(a) * RX * .92, HAIR.y + math.sin(a) * RY * .92, L) for a, L in ((3.5, .42), (3.9, .62), (4.4, .40), (4.8, .66), (5.3, .46), (5.8, .60), (3.0, .5), (.3, .4))])
for o in list(bpy.data.objects):
	if o.name.startswith('ball') and o not in face and o not in flesh and o not in paper and o not in iron and o is not lump: bpy.data.objects.remove(o)
paint(lump, lin(0x9fd4e6)); hw = lambda p: step(1.42, 1.62, p.z); rig.follow(lump, skin, 2, only=lambda v, b: b[:3] != 'toe'); keepw = {v.index: {lump.vertex_groups[g.group].name: g.weight for g in v.groups} for v in lump.data.vertices}; idx = iter(range(len(keepw))); rig.weigh(lump, blend((lobes, hw), (lambda p: keepw[next(idx)], lambda p: 1 - hw(p))))
census(flesh=flesh, face=face, paper=paper, iron=iron)
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'tree_acts.py')).read())
export('tree')
