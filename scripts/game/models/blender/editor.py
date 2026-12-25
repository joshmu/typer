"""The editor: a page with its corner turned down, a ruff, coat tails made of other people's chapters, and a red pencil taller than you are.
Rebuild: scripts/game/models/build.sh editor"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_d import *
fresh(); random.seed(21)
PAGE, PAGED, BUFF, INK, RED, REDD, LEAD, WOODC, PINK, TIN, GUM, BONE, SHOE, SHOEL, COAT, COATD = (lin(h) for h in (0xf3ebd6, 0xcbbd9f, 0xe2d3ad, 0x2a2426, 0xc8202c, 0x8a121c, 0x5a0e16, 0xe0b27a, 0xd98a86, 0xb9a46a, 0x6a2430, 0xf3ead6, 0x2b2528, 0x574a4c, 0x4a4450, 0x322d38))
HC = V((-.10, 0, 1.92)); LEAN = Euler((0, math.radians(-7), 0)).to_matrix()  # the head is a page: everything on it is placed across it and up it
def on(y, z, out=0.): b = .055 * (1 - (y / .36) ** 2); return HC + LEAN @ V((-.02 - b - out, y, z))
E = Eyes({s: on(.150 * s, .035 - .01 * s, -.015) for s in S}, {s: V((-.95, .22 * s, .0)).normalized() for s in S}, .112, white=0xf8efcf, iris=0x6b2a2a, lid=PAGED.lerp(BUFF, .3), under=PAGED.lerp(BUFF, .5), upper=-30, lower=42, pupil=.36, roll=4)
LEG = {s: [V((.02, .10 * s, .92)), V((-.06, .13 * s, .50)), V((.04, .15 * s, .09))] for s in S}
GRIP = V((-.46, -.52, 1.04)); TOP = 1.42; TIPZ = 1.04
ARM = {-1: [V(q) for q in ((-.02, -.185, 1.42), (.02, -.36, 1.24), (.02, -.52, 1.06), (-.20, -.53, 1.02), (-.40, -.52, 1.04))], 1: [V(q) for q in ((-.02, .185, 1.42), (.04, .33, 1.22), (.06, .45, 1.02), (-.09, .47, .86), (-.24, .46, .70))]}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .92), None), chest=('body', (0, 0, 1.08), None), neck=('chest', (-.02, 0, 1.46), None), head=('neck', (-.06, 0, 1.60), None), ear=('head', on(.24, .30), None), specs=('head', on(0, .0), None), mouth=('head', on(0, -.205), None), fangs=('mouth', on(0, -.18), None), pencil=('root', GRIP, None), cap=('head', HC + V((.02, -.02, .40)), None), bow=('chest', (-.24, 0, 1.36), None), tailB=('body', (.10, 0, 1.0), None), tailB2=('tailB', (.30, 0, .62), None))
for s, n in zip(S, 'RL'):
	a, l = ARM[s], LEG[s]; bones |= {f'arm{n}': ('chest', a[0], None), f'arn{n}': (f'arm{n}', a[1], None), f'fore{n}': (f'arn{n}', a[2], None), f'form{n}': (f'fore{n}', a[3], None), f'hand{n}': (f'form{n}', a[4], None), f'thigh{n}': ('body', l[0], None), f'shin{n}': (f'thigh{n}', l[1], None), f'foot{n}': (f'shin{n}', l[2], None), f'tail{n}': ('body', (.02, .16 * s, 1.0), None), f'tail{n}2': (f'tail{n}', (.10, .30 * s, .62), None)}
rig = Rig(bones | E.bones('head'))

# ---- pages. Thin, a little curled, always flat-shaded
def page(w, h, at, rot=(0, 0, 0), curl=.10, t=.012, cols=4, rows=3, dog=0., warp=None):
	"""A sheet hanging from the middle of its top edge, facing -x."""
	bm = bmesh.new(); g = {}
	for k in (0, 1):
		for i in range(cols + 1):
			for j in range(rows + 1): u = i / cols * 2 - 1; v = j / rows; x = -curl * (1 - u * u) + curl * .9 * v * v; p = V((x + (t if k else 0), u * w / 2, -v * h)); p = warp(p, u, v) if warp else p; g[k, i, j] = bm.verts.new(p)
	for i in range(cols):
		for j in range(rows):
			for k in (0, 1): q = (g[k, i, j], g[k, i + 1, j], g[k, i + 1, j + 1], g[k, i, j + 1]); bm.faces.new(q if k == 0 else q[::-1])
	for i in range(cols): bm.faces.new((g[0, i, 0], g[1, i, 0], g[1, i + 1, 0], g[0, i + 1, 0])); bm.faces.new((g[0, i, rows], g[0, i + 1, rows], g[1, i + 1, rows], g[1, i, rows]))
	for j in range(rows): bm.faces.new((g[0, 0, j], g[0, 0, j + 1], g[1, 0, j + 1], g[1, 0, j])); bm.faces.new((g[0, cols, j], g[1, cols, j], g[1, cols, j + 1], g[0, cols, j + 1]))
	bmesh.ops.transform(bm, matrix=M.Translation(V(at)) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4(), verts=bm.verts); return obj('page', bm)
def written(n, w, h, at, rot, curl, cross=(), first=.14, tall=.030, hold=None):
	"""Lines of writing on a page like that one, and some of them struck out in red."""
	out = []; R = Euler([math.radians(a) for a in rot]).to_matrix(); pt = lambda u, v, o: V(at) + R @ V((-curl * (1 - u * u) + curl * .9 * v * v - o, u * w / 2, -v * h))
	for i in range(n):
		v = first + (.94 - first) * i / max(1, n - 1); a, b = -.78, (.78, .55, .74, .30, .68, .76, .42)[i % 7]
		for k, (o, tt, c, sh) in enumerate(((.006, tall, INK.lerp(PAGED, .25), 0), (.012, tall * .75, RED, .018))):
			if k and i not in cross: continue
			q = [pt(mix(a - .06 * k, b + .08 * k, j / 3), v + (sh * math.sin(j * 2.1) if k else 0), o) for j in range(4)]; out.append((dash(q, tt / 2, R @ V((0, 0, 1))), c))
	return out
def dash(pts, w, side):
	"""Ink has no thickness."""
	bm = bmesh.new(); u = V(side) * w; g = [(bm.verts.new(V(p) + u), bm.verts.new(V(p) - u)) for p in pts]
	for a, b in zip(g, g[1:]): bm.faces.new((a[0], a[1], b[1], b[0]))
	return obj('dash', bm)
def flat(o):
	for q in o.data.polygons: q.use_smooth = False
	return o
flesh = []; face = []
def add(o, colour, how, kind='skin', to=flesh, loose=0., hard=True):
	if hard: flat(o)
	paint(o, colour); mark(o, kind, loose); rig.weigh(o, how) if callable(how) else rig.pin(o, how); to.append(o); return o
age = lambda k=0.: lambda p, n: PAGE.lerp(BUFF, clamp(k + .5 * noise.noise(p * 3)))
def tone(o, colour, how, **k): return add(o, colour, how, **k)
# coat tails: chapters, hung by their first pages
def tails():
	out = []
	for n, y, x, w, h, rz, rx, lay in (('B', 0, .13, .46, .86, 180, 0, 0), ('R', .17, .05, .40, .80, -112, 0, .03), ('L', -.17, .05, .40, .80, 112, 0, .03), ('B', .10, .16, .36, .72, 164, 5, .05), ('B', -.11, .17, .34, .66, 197, -4, .06)):
		out.append((n, w, h, (x + lay * .6, y * (1 + lay), 1.03 - lay * .3), (rx, -19 - 60 * lay, rz), .07))
	return out
def droop(n): return lambda p: (lambda k: {f'tail{n}': 1 - k, f'tail{n}2': k})(step(.80, .48, p.z)) 
for i, (n, w, h, at, rot, c) in enumerate(tails()):
	add(page(w, h, at, rot, c), age(.15 * (i % 3)), droop(n), loose=lambda p: step(.9, .3, p.z) * .4)
	for o, q in written(5 if i < 3 else 4, w, h, at, rot, c, ((1, 2), (0, 3), (1, 3), (2,), (0, 1))[i], .18, .036): add(o, q, droop(n), loose=lambda p: step(.9, .3, p.z) * .4)
# body: a waistcoat too good for it
def trunk(f=0., seg=8): return [tube([(.0, 0, .92, .165 + f, .13 + f), (.0, 0, 1.06, .150 + f, .12 + f), (-.01, 0, 1.24, .185 + f, .135 + f), (-.01, 0, 1.40, .195 + f, .13 + f), (-.015, 0, 1.50, .11 + f, .09 + f)], seg=seg, n=2, side=(0, 1, 0), power=.8)]
add(trunk()[0], lambda p, n: COAT.lerp(COATD, step(.0, .4, n.x) * .7 + step(.03, .015, abs(p.y)) * .5), lambda p: (lambda k: {'body': 1 - k, 'chest': k})(step(.98, 1.14, p.z)))
for z in (1.32, 1.20, 1.08): add(ball((-.150 + .02 * (z < 1.1), .035, z), (.012, .024, .024), seg=6, rings=4), RED, 'chest', 'horn')
for s in S: add(page(.17, .34, (-.115, .085 * s, 1.47), (-9 * s, -5, 16 * s), .02, cols=2, rows=2), age(.1), 'chest')
def ruff(f=0., folds=13):
	"""Pleats round the neck."""
	bm = bmesh.new(); rings = []
	for r, z in ((.075, 1.500), (.26 + f, 1.470), (.265 + f, 1.535), (.075, 1.555)): rings.append([bm.verts.new((-.02 + math.cos(a) * r, math.sin(a) * r, z + (.045 if i % 2 else -.045) * (r > .1) + .04 * math.cos(a) * (r > .1))) for i, a in enumerate(math.tau * i / (folds * 2) for i in range(folds * 2))])
	n = folds * 2
	for a, b in zip(rings, rings[1:] + rings[:1]):
		for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
	return obj('ruff', bm)
add(ruff(), lambda p, n: PAGE.lerp(PAGED, step(.20, .09, V((p.x + .02, p.y)).length) * .8), 'neck')
def crook(f=0., seg=5): return tube([(-.02, 0, 1.46, .06 + f, .06 + f), (-.0, 0, 1.56, .05 + f, .05 + f), (-.05, 0, 1.68, .05 + f, .05 + f)], seg=seg, n=2)
add(crook(seg=6), PAGED, lambda p: (lambda k: {'neck': 1 - k, 'head': k})(step(1.52, 1.62, p.z)))
# limbs: strips folded lengthways
def limb(s):
	n = 'R' if s > 0 else 'L'; J = ARM[s]; names = [f'arm{n}', f'arn{n}', f'fore{n}', f'form{n}', f'hand{n}']
	def f(p):
		best = min(range(4), key=lambda i: (p - J[i].lerp(J[i + 1], clamp((p - J[i]).dot(J[i + 1] - J[i]) / (J[i + 1] - J[i]).length_squared))).length); a, b = J[best], J[best + 1]; t = clamp((p - a).dot(b - a) / (b - a).length_squared)
		if t > .85 and best != 3: return {names[best]: .5, names[best + 1]: .5}
		if t < .15 and best: return {names[best]: .5, names[best - 1]: .5}
		return {names[best]: 1}
	return f
def reach(s, f=0., seg=4): a = ARM[s]; return tube([(*a[0], .075 + f, .080 + f), (*a[1], .062 + f, .066 + f), (*a[2], .060 + f, .062 + f), (*a[3], .055 + f, .055 + f), (*a[3].lerp(a[4], .85), .085 + f, .085 + f)], seg=seg, n=2, side=(1, 0, 0), tip=False)
def leg(s, f=0., seg=4): l = LEG[s]; return tube([(*l[0], .070 + f, .075 + f), (*l[1], .055 + f, .060 + f), (*l[2], .042 + f, .045 + f)], seg=seg, n=2, tip=False)
def shank(s): n = 'R' if s > 0 else 'L'; return lambda p: (lambda k, j: {f'thigh{n}': 1 - k, f'shin{n}': k * (1 - j), f'foot{n}': j})(step(.55, .45, p.z), step(.15, .08, p.z))
def shoe(s, f=0.): a = LEG[s][2]; return tube([(a.x + .07, a.y, .055, .055 + f, .050), (a.x - .06, a.y, .055, .070 + f, .050), (a.x - .24, a.y + .01 * s, .040, .055 + f, .034), (a.x - .40, a.y + .02 * s, .060, .016, .016)], seg=7, n=2)
def fingers(s, f=0.):
	w = ARM[s][4]; out = [ball(w + V((-.03, 0, 0)), (.060 + f, .050 + f, .070 + f), seg=7, rings=5)]
	if s < 0:
		for i in range(3): z = .045 - .045 * i; out.append(tube([(*(w + V((-.02, -.035, z))), .020 + f), (*(w + V((-.10, -.045, z))), .020 + f), (*(w + V((-.125, .02, z - .01))), .016 + f)], seg=5, n=1))
		out.append(tube([(*(w + V((-.02, .04, .03))), .022 + f), (*(w + V((-.10, .055, .05))), .016 + f)], seg=5, n=1))
	else:
		for i in range(3): y = -.045 + .045 * i; out.append(tube([(*(w + V((-.04, y, -.03))), .020 + f), (*(w + V((-.10 - .02 * (i == 1), y * 1.3, -.10))), .018 + f), (*(w + V((-.11 - .03 * (i == 1), y * 1.5, -.18))), .012 + f)], seg=5, n=1))
		out.append(tube([(*(w + V((-.05, -.05, .02))), .022 + f), (*(w + V((-.12, -.10, -.04))), .014 + f)], seg=5, n=1))
	return out
for s, n in zip(S, 'RL'):
	add(reach(s), lambda p, q, s=s: COAT.lerp(COATD, step(.0, -.7, q.z) * .6), limb(s)); c = ARM[s][3].lerp(ARM[s][4], .80); d = (ARM[s][4] - ARM[s][3]).normalized(); o = lathe([(.05, -.05), (.115, -.03), (.115, .05), (.05, .05)], 8); 
	o.data.transform(M.Translation(c) @ d.to_track_quat('Z', 'X').to_matrix().to_4x4()); add(o, PAGE, f'form{n}'); [add(o, lambda p, n: BUFF.lerp(INK, .55 * step(.0, -1, n.x) * 0 + .10), f'hand{n}', hard=False) for o in fingers(s)]
	add(leg(s), lambda p, q: COATD, shank(s)); add(shoe(s), lambda p, q: SHOE.lerp(SHOEL, step(.2, .9, q.z)), f'foot{n}', hard=False)
# ---- the head
HW, HH = .70, .84
def leafy(p, u, v): k = max(0, (u - .30) / .70) * max(0, (.34 - v) / .34); return p + V((-.0, 0, 0)) if k <= 0 else p
def sheet(t=.03, cols=6, rows=6):
	"""One page, bowed across, a corner folded over."""
	o = page(HW, HH, (0, 0, 0), curl=.0, t=t, cols=cols, rows=rows)
	for v in o.data.vertices:
		y, z = v.co.y, v.co.z + HH / 2; back = v.co.x > t / 2; c = y + z - (HW / 2 + HH / 2 - .27)  # past the crease, turn it back on itself
		if c > 0: y, z = y - c, z - c; x = -.030 - .05 * (c / .27) + (0 if back else -.014)
		else: x = t if back else 0
		v.co = HC + LEAN @ V((x - .055 * (1 - (y / .36) ** 2) + .05 * step(-.25, -.42, z), y, z))
	return o
add(sheet(cols=8, rows=10), lambda p, n: (lambda q: PAGE.lerp(BUFF, .25 + .3 * noise.noise(p * 3)).lerp(PAGED, step(.46, .50, q.y + q.z) * .9 if False else 0))(LEAN.transposed() @ (p - HC)), 'head')
def scribble(y0, y1, z, wd, c, out=.010, wob=0.): return dash([on(mix(y0, y1, j / 4), z + wob * math.sin(j * 2.3), out) for j in range(5)], wd / 2, LEAN @ V((0, 0, 1))), c
for y0, y1, z, cr in ((-.28, .02, .335, 0), (-.28, .10, .270, 1), (-.28, .20, .205, 0), (-.28, -.10, -.300, 0), (.02, .27, -.300, 0), (-.28, .24, -.360, 1)):
	o, c = scribble(y0, y1, z, .026, INK.lerp(PAGED, .2)); add(o, c, 'head')
	if cr: o, c = scribble(y0 - .03, y1 + .04, z, .022, RED, .016, .012); add(o, c, 'head')
# ---- the pencil: six sides, a brass end, a rubber it has never used
def pencil(f=0., seg=6): x, y = GRIP.x, GRIP.y; return [lathe([(0, .0), (.020 + f, .055), (.075 + f, .235), (.080 + f, .245), (.080 + f, 1.93), (.086 + f, 1.94), (.086 + f, 2.06), (.076 + f, 2.07), (.076 + f, 2.17), (.05, 2.20), (0, 2.21)], seg, (x, y, 0))]
def lacquer(p, n):
	z = p.z; return LEAD if z < .075 else WOODC if z < .238 else TIN if 1.935 < z < 2.065 else PINK if z >= 2.065 else (REDD.lerp(RED, step(-.6, .3, -n.x - n.y * .4)))
add(clay('stub', [ball((GRIP.x, GRIP.y, .02), (.03, .03, .03))], .012, 0, 30), LEAD, 'pencil'); add(lathe([(0, .0), (.022, .06), (.024, .078), (.074, .232), (.076, .240), (.082, .242), (.082, 1.0), (.082, 1.93), (.088, 1.932), (.088, 2.0), (.088, 2.066), (.077, 2.068), (.077, 2.17), (.05, 2.20), (0, 2.21)], 6, (GRIP.x, GRIP.y, 0)), lacquer, 'pencil')
# ---- face
def put(o, colour, bone, kind='horn'): return add(o, colour, bone, kind, face, hard=False)
o = ball((0, 0, 0), (.022, .155, .040), seg=14, rings=6); o.data.transform(M.Translation(on(0, -.205, .004)) @ LEAN.to_4x4()); put(o, GUM.lerp(INK, .5), 'mouth', 'mouth')
for i in range(6): y = (i - 2.5) * .045; o = slab((0, 0, 0), (.014, .034, .045 + .012 * (i % 2)), (0, 0, 0)); o.data.transform(M.Translation(on(y, -.190, .026)) @ LEAN.to_4x4()); put(o, BONE, 'fangs')
o = tube([(*on(0, .02, .03), .035, .030), (*on(-.01, -.06, .15), .036, .032), (*on(.01, -.115, .14), .040, .034), (*on(.0, -.125, .03), .030, .026)], seg=7, n=2); put(o, BUFF.lerp(PINK, .45), 'head', 'lid')
E.build(rig, lambda p: p); face += E.parts
for s, n in zip(S, 'RL'):
	c = on(.150 * s, -.045, .105); put(tube([(*(c + LEAN @ V((.0, math.cos(a) * .105, math.sin(a) * .085 * (1 if math.sin(a) < 0 else .15)))), .011, .011) for a in (math.tau * i / 12 for i in range(13))], seg=4, n=1, tip=False), TIN.lerp(INK, .15), 'specs'); put(strip([on(.045 * s, .155 - .02 * 0, .035), on(.15 * s, .185, .045), on(.265 * s, .150, .030)], .020, .016, side=LEAN @ V((0, 0, 1))), INK, f'lid{n}', 'lid')
put(tube([(*(on(-.05, -.045, .115)), .010), (*(on(0, -.028, .155)), .010), (*(on(.05, -.045, .115)), .010)], seg=4, n=1), TIN.lerp(INK, .15), 'specs')
cap = nightcap(HC + V((.0, -.02, .345)), .27, (0, 2, 0), (1.35, .8, -.3)); ties = bow((-.24, 0, 1.40), .46, (-1, 0, .15))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
name = lambda o: o.vertex_groups[0].name; free = [o for o in face if name(o).startswith(('lid', 'cheek', 'eye', 'pupil', 'cap', 'bow', 'mouth', 'fangs', 'specs'))]; print('PLATES flesh parts', len(flesh), sum(len(o.data.polygons) for o in flesh)); shade(flesh, .75, hide=free); shade([o for o in face if o not in free], .5, hide=free, ground=False); shade(free, .25, ground=False)
# ---- torn up small: the same, plainer
WHITE = lin(0xf6f1e4); paper = []
def leaf(o, how, colour=WHITE): paint(o, colour); mark(o); rig.weigh(o, how) if callable(how) else rig.pin(o, how); paper.append(o); return o
for n, w, h, at, rot, c in tails(): leaf(page(w, h, at, rot, c, cols=2, rows=2), droop(n))
leaf(trunk(0, 5)[0], lambda p: (lambda k: {'body': 1 - k, 'chest': k})(step(.98, 1.14, p.z)), lin(0xb9b0a6)); leaf(ruff(0, 7), 'neck'); leaf(sheet(cols=5, rows=6), 'head'); leaf(pencil(.004, 5)[0], 'pencil', lin(0xa88f86)); leaf(crook(0, 3), 'neck')
for s, n in zip(S, 'RL'): leaf(reach(s, .01, 3), limb(s)); leaf(leg(s, .01, 3), shank(s)); leaf(shoe(s, .005), f'foot{n}'); leaf(ball(ARM[s][4] + V((-.05, 0, -.03 * (s > 0))), (.08, .06, .08), seg=5, rings=3), f'hand{n}')
shade(paper, hide=[*flesh, *face], strength=.9)
# ---- iron: a printing press that stood up
iron = []; X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)); all_ = lambda c: True
def forge(o, cuts, how, stud=.024, gap=.15, low=.05, colour=lin(0x84888f)): r = plate(o, cuts, thick=.012, lip=.012, stud=stud, gap=gap, low=low); paint(r, colour); rig.weigh(r, how) if callable(how) else rig.pin(r, how); iron.append(r)
for i, (n, w, h, at, rot, c) in enumerate(tails()[:3]): forge(page(w, h, at, rot, c, .02, 3, 3), [(V((0, 0, .62)), Z, all_)], droop(n))
forge(trunk(.01, 8)[0], [(V((0, 0, 1.16)), Z, all_), (V((0, 0, 1.36)), Z, all_)], lambda p: (lambda k: {'body': 1 - k, 'chest': k})(step(.98, 1.14, p.z)), colour=lin(0x3e4046)); forge(ruff(.01, 9), [], 'neck', low=9); forge(sheet(.04, 6, 7), [(HC + V((0, 0, .17)), Z, all_), (HC - V((0, 0, .26)), Z, all_)], 'head', .024, .13, colour=lin(0xa9acb0)); forge(crook(.01), [], 'neck', low=9)
o = pencil(.004)[0]; paint(o, lambda p, n: lin(0xd8dade) if p.z < .24 else lin(0x7a2a2a)); mark(o); rig.pin(o, 'pencil'); iron.append(o)
for s, n in zip(S, 'RL'): forge(reach(s, .012, 6), [(ARM[s][2], (ARM[s][3] - ARM[s][1]).normalized(), all_)], limb(s), .018, .12, colour=lin(0x3e4046)); forge(leg(s, .012, 6), [(LEG[s][1], Z, all_)], shank(s), .016, .12, colour=lin(0x3e4046)); forge(shoe(s, .006), [], f'foot{n}', low=9, colour=lin(0x2c2e33)); [forge(o, [], f'hand{n}', low=9) for o in fingers(s, .005)]
print('PLATES iron', sum(len(o.data.polygons) for o in iron)); shade(iron, hide=[*flesh, *face, *paper])
lump = freeze('ice', [*trunk(), sheet(), ruff(), *(page(w, h, at, rot, c, .04) for n, w, h, at, rot, c in tails()[:3]), *(q for s in S for q in (leg(s), shoe(s)))], tris=240, pad=.075, close=.12, voxel=.05, icicles=((-.36, .2, .3), (-.36, -.22, .3), (.36, .1, .3), (.2, .4, .2), (.2, -.4, .2))); arms_ = [freeze('icearm', [reach(s), *fingers(s)], tris=60, pad=.05, close=.03, voxel=.04, icicles=((ARM[s][3].x, ARM[s][3].y, .3),)) for s in S]
def grip(p):
	if p.z > 1.60: return {'head': 1}
	if p.z > 1.46: return {'neck': 1}
	if p.x > .10 or abs(p.y) > .24 and p.z > .3: n = 'B' if p.x > .14 and abs(p.y) < .22 else 'R' if p.y > 0 else 'L'; return droop(n)(p) if p.z > .22 else shank(1 if p.y > 0 else -1)(p)
	if p.z > .92: k = step(.98, 1.14, p.z); return {'body': 1 - k, 'chest': k}
	return shank(1 if p.y > 0 else -1)(p)
rig.weigh(lump, grip); [rig.weigh(o, limb(s)) for o, s in zip(arms_, S)]; ices = [lump, *arms_]; [paint(o, lin(0x9fd4e6)) for o in ices]
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', ices)): join(n, o, rig)
exec(open(os.path.join(HERE, 'editor_acts.py')).read())
export('editor')
