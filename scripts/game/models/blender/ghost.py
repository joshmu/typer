"""The ghost: striped wallpaper that has come off the wall, still with the door in it. Doorknob for a nose, keyhole for a mouth, and it parts down the middle if you ask.
Rebuild: scripts/game/models/build.sh ghost"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_d import *
fresh(); random.seed(8)
SHEET, FOLD, HEM, DEEP, BRASS, BRASSD, INK, GUM, BONE, THREAD, PLUM, PLUMD, WOOD, WOODD = (lin(h) for h in (0xe9dfc2, 0xb9a890, 0xd8c8a0, 0x3d2f3c, 0xd9a441, 0x8f6424, 0x1d1714, 0x54283c, 0xf3ead6, 0x8f7f96, 0x7f6489, 0x5d4768, 0xc79a62, 0x8a6238))
E = Eyes({s: V((-.335, .165 * s, 1.745 + .015 * s)) for s in S}, {s: V((-.92, .34 * s, .0)).normalized() for s in S}, .128, white=0xf6e6b4, iris=0x6f5a86, lid=PLUM.lerp(FOLD, .35), under=PLUM.lerp(FOLD, .55), upper=-38, lower=44, pupil=.40, roll=12)
KNOB = V((-.47, 0, 1.55)); KEY = V((-.40, 0, 1.32))
ARM = {s: [V((-.04, .30 * s, 1.36)), V((-.22, .58 * s, 1.30)), V((-.44, .74 * s, 1.36)), V((-.58, .78 * s, 1.12))] for s in S}
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .9), None), chest=('body', (0, 0, 1.15), None), neck=('chest', (.02, 0, 1.42), None), head=('neck', (.03, 0, 1.52), None), peak=('head', (.05, 0, 2.02), None), peak2=('peak', (.07, 0, 2.14), None), knob=('head', KNOB + V((.09, 0, 0)), None), mouth=('head', KEY + V((.04, 0, .04)), None), fangs=('mouth', KEY + V((0, 0, .06)), None), key=('chest', (-.33, .14, 1.13), None), cap=('head', (.06, 0, 1.96), None), bow=('chest', (-.36, -.06, 1.14), None))
for s, n in zip(S, 'RL'):
	a = ARM[s]; bones |= {f'half{n}': ('body', (.02, .20 * s, 1.12), None), f'skirt{n}': (f'half{n}', (.02, .42 * s, .62), None), f'arm{n}': ('chest', a[0], None), f'fore{n}': (f'arm{n}', a[1], None), f'cuff{n}': (f'fore{n}', a[2], None)}
bones |= {'train': ('body', (.36, 0, .62), None)}
rig = Rig(bones | E.bones('head'))

def ripple(v):
	"""Hung from the head, so the folds deepen as they fall, and one corner trails."""
	a = math.atan2(v.y, -v.x); k = step(1.25, .30, v.z); r = 1 + .10 * k * math.sin(a * 7 + .8 + v.z * 1.2) + .035 * k * math.sin(a * 13); return V((v.x * r + .14 * k * step(.1, .6, v.x), v.y * r, v.z + k * (.065 * math.sin(a * 5 + .4) - .10 * step(.2, .6, v.x))))
def shroud(f=0., seg=40): return [lathe([(0, 1.62), (.20 + f, 1.60), (.27 + f, 1.48), (.30 + f, 1.36), (.38 + f, 1.20), (.43 + f, 1.02), (.47 + f, .80), (.53 + f, .56), (.61 + f, .32), (.67 + f, .16), (.60, .13), (0, .20)], seg, warp=ripple), *(ball((.0, .25 * s, 1.32), (.17 + f, .16 + f, .13 + f)) for s in S)]
def inside(): return [lathe([(0, 1.20), (.22, 1.12), (.32, .95), (.38, .70), (.45, .45), (.54, .20), (.62, .0), (0, -.02)], 32, warp=ripple)]
def slit(w=.018):
	o = slab((0, 0, 0), (1, 1, 1), cuts=7)
	for v in o.data.vertices: z = mix(-.05, 1.17, v.co.z + .5); v.co = V((v.co.x * 2.4, v.co.y * 2 * (w + .06 * step(.7, .1, z)) + .020 * math.sin(z * 9), z))
	return [o]
DOME = [(0, 1.32), (.20, 1.34), (.30, 1.42), (.365, 1.52), (.40, 1.64), (.395, 1.76), (.355, 1.88), (.27, 1.98), (.15, 2.045), (.075, 2.075), (0, 2.08)]
def pate(f=0., seg=28): return [lathe([(q + (f if q else 0), z) for q, z in DOME], seg, warp=lambda v: V((v.x - .05 * step(1.75, 1.45, v.z) * step(.1, -.3, v.x), v.y * .97, v.z + .02 * math.sin(math.atan2(v.y, v.x) * 5) * step(1.6, 1.4, v.z))))]
def tuft(f=0.): return [lock((.05 + dx * .3, dy * .3, 2.02), (.05 + dx, dy, 2.34 + dz), .085 + f, .35, (1, .2, 0), .1, 6, 3) for dx, dy, dz in ((-.10, -.10, -.03), (.02, .06, .04), (.16, .10, -.06), (.10, -.12, -.08))]
def wing(s, f=0., seg=16, n=4):
	a = ARM[s]; return [tube([(*a[0], .15 + f, .13 + f), (*a[1], .115 + f, .125 + f), (*a[2], .105 + f, .105 + f), (*a[2].lerp(a[3], .55), .10 + f, .085 + f), (*a[3], .050 + f, .050 + f)], seg=seg, n=n, side=(1, 0, 0)), lathe([(0, 0), (.05, -.04), (.13 + f, -.34), (.10, -.36), (0, -.28)], 12, at=a[1] + V((-.10, .06 * s, .04)))]

side_ = lambda p: 'R' if p.y > 0 else 'L'
def hang(p):
	up = step(.98, 1.28, p.z); t = step(.92, .34, p.z); b = step(.22, .55, p.x) * step(1.0, .5, p.z) * .5; n = side_(p); m = step(.0, .10, abs(p.y)) if p.z > 1.17 else 1
	return {'chest': up, f'half{n}': (1 - up) * (1 - t) * (1 - b), f'skirt{n}': (1 - up) * t * (1 - b), 'train': (1 - up) * b} if m >= 1 else {'chest': up + (1 - up) * (1 - m), f'half{n}': (1 - up) * m}
def scalp(p): k = step(1.46, 1.38, p.z); return {'neck': k, 'head': 1 - k}
def flap(s):
	n = side_(V((0, s, 0))); a = ARM[s]
	def f(p): t = clamp((p - a[0]).dot(a[2] - a[0]) / (a[2] - a[0]).length_squared); u = step(a[2].z + .02, a[3].z + .05, p.z) * step(-.40, -.50, p.x); k = step(.35, .62, t); return {'chest': step(.18, .0, t), f'arm{n}': (1 - k) * step(0, .18, t), f'fore{n}': k * (1 - u), f'cuff{n}': k * u}
	return f
flesh = []; face = []
def add(o, colour, how, kind='skin', to=flesh, loose=0.): paint(o, colour); mark(o, kind, loose); rig.weigh(o, how) if callable(how) else rig.pin(o, how); to.append(o); return o
PROF = [(.255, 1.44), (.31, 1.34), (.375, 1.20), (.42, 1.06), (.45, .90), (.49, .70), (.545, .50), (.605, .32), (.665, .16)]; STRIPES = 9
def half(s, thick=.028, stripes=STRIPES):
	"""One leaf of the door: a sheet with an inside, in even columns, so that its stripes run true."""
	cols = [0.] + [q for i in range(stripes) for q in ([(i + .5) / stripes - .002, (i + .5) / stripes + .002] if i < stripes else [])]; cols = sorted({round(c, 4) for c in [*cols, *(i / stripes for i in range(stripes + 1))]} | {1.}); bm = bmesh.new(); out, inn = [], []
	def at(r, z, c, inset):
		w = .012 + .05 * step(.7, .1, z) if z < 1.2 else 0; a = c * math.pi; v = V((-math.cos(a) * (r - inset), math.sin(a) * (r - inset) * s, z)); v = ripple(v); lo = step(.16 + .02, .16, z) if False else 0; v.y = s * max(w if z < 1.2 else .0, abs(v.y)) if c in (0., 1.) else v.y; return v
	for r_, z in PROF: out.append([bm.verts.new(at(r_, z, c, 0)) for c in cols]); inn.append([bm.verts.new(at(r_, z, c, thick)) for c in cols])
	n = len(cols)
	for g, flip in ((out, 0), (inn, 1)):
		for a, b in zip(g, g[1:]):
			for i in range(n - 1): q = (a[i], b[i], b[i + 1], a[i + 1]); bm.faces.new(q[::-1] if flip else q)
	for a, b in ((out[0], inn[0]), (out[-1], inn[-1])):
		for i in range(n - 1): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
	for i in (0, n - 1):
		for j in range(len(PROF) - 1): bm.faces.new((out[j][i], out[j + 1][i], inn[j + 1][i], inn[j][i]))
	o = obj('half', bm); nn = n * len(PROF); tone = {}
	k = 0
	for j in range(len(PROF)):
		for g in (0, 1):
			for i in range(n): tone[k] = (g, cols[i], PROF[j][1]); k += 1
	o['tone'] = 1; return o, tone
def dye(o, tone):
	a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
	for v in o.data.vertices:
		g, c, z = tone[v.index]; stripe = int(c * STRIPES + .5) % 2; q = PLUM if stripe else SHEET; q = DEEP.lerp(PLUMD, step(.6, .1, z) * .5) if g else q.lerp(FOLD if not stripe else PLUMD, step(.45, .16, z) * .5 + .12 * (noise.noise(v.co * 4) + .4)); a.data[v.index].color = (*q, 1)
for s in S: o, tone = half(s); dye(o, tone); mark(o, 'skin', lambda p: step(.8, .15, p.z) * .6); rig.weigh(o, hang); flesh.append(o)
for s in S: add(ball((.0, .25 * s, 1.31), (.16, .16, .12), seg=12, rings=8), SHEET.lerp(FOLD, .25), 'chest')
def crown(p, n): c = (math.atan2(p.y, -p.x) / math.pi) % 1; q = SHEET.lerp(FOLD, .1 * noise.noise(p * 5) + step(1.5, 1.38, p.z) * .5); return q
add(pate(0., 32)[0], crown, scalp)
for i in range(6): # its stripes go on over the top
	a = (i - 2.5) * math.radians(36) + math.pi; pts = [V((math.cos(a) * (q + .004), math.sin(a) * (q + .004) * .97, z)) for q, z in DOME[3:-1]]; pts = [q for q in pts if q.x > -.18 or q.z > 1.93]
	if len(pts) > 2: add(strip(pts, [.052 * clamp(V((q.x, q.y)).length / .30, .25, 1) for q in pts], .008, side=(-math.sin(a), math.cos(a), 0)), PLUM, 'head')
for o in tuft(): add(o, lambda p, n: SHEET.lerp(PLUM, step(2.10, 2.30, p.z) * .8), 'peak', loose=lambda p: step(2.1, 2.3, p.z) * .4)
for k in (-1, 1): add(slab((.05 + .035 * k, 0, 2.17), (.05, .075, .36), (0, 9 * k, 0), .012), WOOD.lerp(WOODD, .3 * (k > 0)), 'peak')
add(tube([(.0, -.05, 2.14, .022, .022), (.05, -.055, 2.15, .022, .022), (.10, -.05, 2.14, .022, .022), (.10, .05, 2.14, .022, .022), (.05, .055, 2.15, .022, .022), (.0, .05, 2.14, .022, .022)], seg=5, n=1), BRASSD, 'peak', 'horn')
for s in S: add(clay('wing', wing(s), .017, 6, 430, 1), lambda p, n: SHEET.lerp(FOLD, step(.0, -.8, n.z) * .6 + .1 * noise.noise(p * 6)).lerp(PLUM, step(-.38, -.43, p.x) * .85), flap(s), loose=lambda p: step(1.2, .95, p.z) * .6)
# mended, twice
for at, r, z in (((.38, .29, .84), (20, -8, 36), .13), ((-.12, -.49, .66), (0, 0, 96), .11)): add(slab(at, (.03, z * 1.4, z * 1.5), r, .006), HEM.lerp(THREAD, .35), 'halfR' if at[1] > 0 else 'halfL')

def put(o, colour, bone, kind='horn'): return add(o, colour, bone, kind, face)
put(lathe([(0, .0), (.115, .0), (.115, .018), (.09, .03), (0, .03)], 14, warp=lambda v: KNOB + V((.105 - v.z, v.y, v.x))), BRASSD.lerp(BRASS, .5), 'knob'); put(lathe([(.0, .02), (.040, .02), (.036, .08), (.085, .105), (.112, .155), (.10, .205), (.05, .235), (0, .24)], 14, warp=lambda v: KNOB + V((.105 - v.z, v.y, v.x))), lambda p, n: BRASS.lerp(BRASSD, step(-.2, -.9, n.z) * .7), 'knob')
hole = lambda k: [lathe([(0, 0), (.10 * k, 0), (.10 * k, .05), (0, .05)], 14, warp=lambda v: KEY + V((.045 - v.z, v.y, v.x + .045))), slab(KEY + V((.02, 0, -.075)), (.05, .10 * k, .17), (0, 0, 0))]
for o in hole(1.25): put(o, BRASSD, 'mouth')
for o in hole(.92):
	o.data.transform(M.Translation((-.014, 0, 0)))
	put(o, lin(0x120a10), 'mouth', 'mouth')
for x in (-.05, 0, .05): put(lock((KEY.x - .03, x, KEY.z + .12), (KEY.x - .035, x, KEY.z + .02), .024, .8, (1, 0, 0), .05, 4, 2), BONE, 'fangs')
# a key on a string, which does not fit
K = V((-.36, .15, .88)); put(strip([(-.30, -.18, 1.30), (-.36, .02, 1.15), (-.345, .14, 1.12), (-.30, .26, 1.30)], .010, .008, side=(1, 0, 0)), THREAD, 'chest', 'cloth'); put(tube([(*(K + V((0, math.cos(t) * .055, .17 + math.sin(t) * .065))), .017, .017) for t in (math.tau * i / 8 for i in range(9))], seg=5, n=1, tip=False), BRASS, 'key'); put(tube([(*(K + V((0, 0, .11))), .018), (*(K + V((0, 0, -.10))), .018)], seg=6, n=1), BRASS, 'key')
for z in (-.085, -.045): put(slab(K + V((0, .045, z)), (.022, .07, .022)), BRASS, 'key')
put(strip([(-.352, .145, 1.125), (-.36, .15, 1.10)], .010, .008, side=(1, 0, 0)), THREAD, 'key', 'cloth')
E.build(rig); face += E.parts
cap = nightcap((.03, 0, 1.90), .375, (0, 8, 0), (1.3, .8, -.05)); ties = bow((-.40, -.06, 1.16), .50, (-1, -.1, .25))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
name = lambda o: o.vertex_groups[0].name; free = [o for o in face if name(o).startswith(('lid', 'cheek', 'eye', 'pupil', 'cap', 'bow', 'key', 'mouth', 'fangs'))]
count(flesh, 'flesh'); shade(flesh, .8, hide=free); shade([o for o in face if o not in free], .7, hide=free); shade(free, .3, ground=False)

# ---- folded out of one big page
WHITE = lin(0xf6f1e4); paper = []
def leaf(o, how, colour=WHITE): paint(o, colour); mark(o); rig.weigh(o, how) if callable(how) else rig.pin(o, how); paper.append(o); return o
leaf(clay('fold', shroud(0., 12), .03, 0, 260, 0, carve=[*inside(), *slit(.03)], relax=0), hang); leaf(lathe([DOME[i] for i in (0, 2, 4, 6, 8, 10)], 9), scalp); [leaf(o, 'peak') for o in tuft()]
for s in S: leaf(tube([(*p, w, w) for p, w in zip(ARM[s], (.16, .13, .12, .06))], seg=4, n=1, side=(1, 0, 0)), flap(s))
shade(paper, hide=[*flesh, *face], strength=.9)

# ---- a pair of iron gates, with a head on
iron = []; X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)); all_ = lambda c: True
def forge(o, cuts, how, stud=.03, gap=.17, low=.2, colour=lin(0x8b8e94)): r = plate(o, cuts, thick=.018, stud=stud, gap=gap, low=low); paint(r, colour); rig.weigh(r, how) if callable(how) else rig.pin(r, how); iron.append(r)
forge(clay('igate', shroud(.014, 28), .026, 0, 760, 1, carve=[*inside(), *slit(.024)], relax=1), [(V((0, 0, 1.17)), Z, all_), (V((0, 0, .74)), Z, all_), (V((0, 0, .36)), Z, all_), (V((.02, 0, 0)), X, lambda c: c.z < 1.17)], hang); forge(clay('ihead', pate(.012), .026, 4, 330), [(V((0, 0, 1.60)), Z, all_), (V((.05, 0, 0)), X, lambda c: c.z > 1.6)], scalp); [forge(o, [], 'peak', .02, .3) for o in tuft(.01)]
for s in S: forge(clay('iwing', wing(s, .01, 12, 3), .024, 3, 170), [(ARM[s][1], (ARM[s][2] - ARM[s][0]).normalized(), all_)], flap(s), .022, .13)
count(iron, 'iron'); shade(iron, hide=[*flesh, *face, *paper])
lump = freeze('ice', [*shroud(), *pate(), *wing(1), *wing(-1), *tuft()], tris=250, pad=.08, close=.12, voxel=.05, icicles=((-.62, .3, .16), (-.60, -.3, .16), (-.50, .80, .34), (-.50, -.80, .30), (-.25, .62, .3), (-.25, -.62, .34), (.3, .3, .1))); paint(lump, lin(0x9fd4e6))
def grip(p): return scalp(p) if p.z > 1.46 else (flap(1 if p.y > 0 else -1)(p) if p.z > .85 and (abs(p.y) > .50) else hang(p))
rig.weigh(lump, grip)
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'ghost_acts.py')).read())
export('ghost')
