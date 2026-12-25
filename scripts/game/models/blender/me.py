"""The rider: somebody small in somebody else's coat. The hat has come open at the top, and flaps.
Rebuild: scripts/game/models/build.sh me"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit_d import *
fresh(); random.seed(3); HATL = lin(0x7a5a4a)
COAT, COATD, COATL, SKIN, NOSE, HAIR, HAT, HATD, BAND, SCARF, STRIPE, BOOT, BOOTL, SOCK, BAG, BAGD, PAGE, BRASS, INK, GUM, BONE = (lin(h) for h in (0xef7b22, 0xb44d14, 0xf79a42, 0xffd8b2, 0xea9674, 0x6b3f28, 0x54413c, 0x2e2422, 0xe6d3a8, 0xf3e6c6, 0x7d4634, 0x94643a, 0xc08a50, 0x8a4a34, 0x8a5a36, 0x5a3823, 0xf4ecd6, 0xd9a441, 0x1d1714, 0x7c3430, 0xf3ead6))

# ---- where everything is
E = Eyes({s: V((-.262, .130 * s, 1.480)) for s in S}, {s: V((-.93, .36 * s, .02)).normalized() for s in S}, .098, iris=0x7a5230, lid=SKIN.lerp(NOSE, .45), under=SKIN.lerp(NOSE, .3), upper=-44, lower=48, pupil=.42, roll=8)
LEG = {s: [V((0, .125 * s, .72)), V((-.045, .135 * s, .44)), V((.02, .145 * s, .15)), V((-.17, .15 * s, .07))] for s in S}
ARM = {s: [V((.01, .20 * s, 1.09)), V((.05, .345 * s, .86)), V((-.02, .385 * s, .64)), V((-.05, .39 * s, .52))] for s in S}
TAIL = [V(p) for p in ((.16, .05, 1.20), (.36, .06, 1.185), (.58, .07, 1.165), (.81, .06, 1.15), (1.04, .05, 1.14), (1.28, .05, 1.13))]
HT = Euler((0, math.radians(17), 0)).to_matrix(); HO = V((.04, 0, 1.60))  # the hat sits back, so that the face shows
hat = lambda x, y, z: HO + HT @ V((x, y, z))
def dent(p):
	"""Sat on, more than once."""
	q = HT.transposed() @ (V(p) - HO); a = math.atan2(q.y, q.x); r = math.hypot(q.x, q.y); b = step(.30, .55, r) * step(.16, .05, q.z)
	q.z += b * (.050 * math.sin(a * 3 + .9) - .055 * math.cos(a * 2) * (r / .55)); h = step(.10, .66, q.z); k = 1 - .13 * math.sin(clamp((q.z - .05) / .5) * math.pi) + .045 * math.sin(q.z * 34) * step(.12, .24, q.z) * step(.60, .5, q.z); q.x *= k; q.y *= k * (1 + .06 * h); q.x += h * .20 - .055 * math.sin(clamp((q.z - .08) / .4) * math.pi); q.y += .07 * h; q.z += -q.x * .16 * h
	return HO + HT @ q
LIDP = dent(hat(.29, 0, .62))
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .74), None), hips=('body', (0, 0, .76), None), chest=('hips', (.01, 0, .92), None), neck=('chest', (0, 0, 1.17), None), head=('neck', (0, 0, 1.27), None), mouth=('head', (-.275, 0, 1.295), None), fangs=('head', (-.285, 0, 1.325), None), hat=('head', HO, None), lid=('hat', LIDP, None), quill=('hat', dent(hat(.10, .30, .10)), None), bag=('hips', (.10, .22, .98), None), cap=('head', (.03, 0, 1.63), None), tuft=('head', (.03, 0, 1.68), None), bow=('hat', dent(hat(-.10, .30, .10)), None), scarf=('chest', (0, 0, 1.19), None))
for s, n in zip(S, 'RL'):
	l, a = LEG[s], ARM[s]; bones |= {f'thigh{n}': ('body', l[0], None), f'shin{n}': (f'thigh{n}', l[1], None), f'foot{n}': (f'shin{n}', l[2], None), f'arm{n}': ('chest', a[0], None), f'fore{n}': (f'arm{n}', a[1], None), f'hand{n}': (f'fore{n}', a[2], None)}
HEM = dict(hemF=V((-.28, 0, .82)), hemB=V((.28, 0, .84)), hemR=V((.02, .27, .83)), hemL=V((.02, -.27, .83)))
bones |= {k: ('hips', p, None) for k, p in HEM.items()} | {f'tail{i}': (f'tail{i - 1}' if i else 'scarf', TAIL[i], None) for i in range(5)} | E.bones('head')
rig = Rig(bones)

# ---- how each part moves with them. The same rules serve all four skins
def cloak(p):
	"""The coat: chest above, and below the belt four flaps that legs and wind can push."""
	up = step(.78, .98, p.z); t = step(.84, .58, p.z); a = math.atan2(p.y, -p.x); w = {'hemF': max(0, math.cos(a)) ** 1.6, 'hemB': max(0, -math.cos(a)) ** 1.6, 'hemR': max(0, math.sin(a)) ** 1.6, 'hemL': max(0, -math.sin(a)) ** 1.6}; m = sum(w.values()); return {'chest': up, 'hips': (1 - up) * (1 - t), **{k: (1 - up) * t * x / m for k, x in w.items()}}
def sleeve(s):
	n = 'R' if s > 0 else 'L'; return lambda p: (lambda k, j: {'chest': j, f'arm{n}': (1 - k) * (1 - j), f'fore{n}': k * (1 - j)})(step(.92, .80, p.z), step(.17, .10, abs(p.y)) * .8)
def shank(s):
	n = 'R' if s > 0 else 'L'; return lambda p: (lambda k, j: {f'thigh{n}': 1 - k, f'shin{n}': k * (1 - j), f'foot{n}': j})(step(.50, .38, p.z), step(.20, .13, p.z))
def drape(p):
	"""Along the scarf's tail."""
	x = clamp((p.x - .16) / 1.12 * 5, 0, 4.999); i = int(x); k = x - i; out = {f'tail{i}': 1.}; k = step(.55, 1., k) * .5; j = step(.45, 0., x - i) * .5
	if i < 4: out[f'tail{i + 1}'] = k
	if i > 0: out[f'tail{i - 1}'] = j
	return out
def wrap(p): k = step(1.20, 1.26, p.z) * .4; return {'chest': 1 - k, 'neck': k}

# ---- the shapes
def gown(f=0., hollow=True):
	"""A coat for somebody larger: narrow shoulders, wide skirts, longer behind."""
	folds = lambda v: (lambda a, k: V((v.x * (1 + .075 * k * math.sin(a * 6 + .5)) + .055 * k * step(-.1, .4, v.x), v.y * (1 + .075 * k * math.sin(a * 6 + .5)), v.z + (-.05 * step(0, .4, v.x) + .03 * math.cos(a * 3)) * k)))(math.atan2(v.y, v.x), step(.86, .57, v.z))
	return [lathe([(0, 1.25), (.10, 1.245), (.185 + f, 1.19), (.245 + f, 1.08), (.262 + f, .97), (.274 + f, .89), (.325 + f, .79), (.395 + f, .68), (.462 + f, .57), (.485 + f, .515), (.455, .490), (.34, .52), (0, .57)], 30, warp=folds, squash=1.06), *(ball((.0, .17 * s, 1.10), (.12 + f, .11 + f, .10 + f)) for s in S)]
hollow = lambda: [ball((.02, 0, .45), (.40, .41, .27), seg=24)]
def arms(s, f=0., flare=1.): a = ARM[s]; return [tube([(*a[0], .088 + f, .10 + f), (*(a[0].lerp(a[1], .5) + V((0, .015 * s, .01))), .094 + f, .105 + f), (*a[1], .102 + f, .11 + f), (*a[2], (.128 + f) * flare, (.135 + f) * flare), (*a[2].lerp(a[3], .32), (.140 + f) * flare, (.146 + f) * flare)], seg=14, n=4, side=(1, 0, 0), tip=False)]
def mitt(s, f=0.): a = ARM[s]; c = a[3]; return [ball(c, (.086 + f, .066 + f, .092 + f)), ball(c + V((-.075, -.012 * s, .025)), (.045 + f, .030 + f, .036 + f), (0, 30, 0)), ball(a[2].lerp(c, .5), (.06 + f, .06 + f, .08))]
def shanks(s, f=0.): l = LEG[s]; return [tube([(*l[0], .088 + f, .10 + f), (*l[1], .078 + f, .084 + f), (*l[2], .066 + f, .070 + f)], seg=10, n=3, side=(0, 1, 0))]
def boots(s, f=0.):
	a = LEG[s][2]; y = a.y; return [tube([(a.x + .015, y, .26, .092 + f, .098 + f), (a.x + .01, y, .15, .092 + f, .10 + f), (a.x + .005, y, .10, .092 + f, .10 + f)], seg=12, n=3, side=(0, 1, 0), tip=False), tube([(a.x + .055, y, .085, .088 + f, .080), (-.09, y + .005 * s, .080, .105 + f, .078), (-.235, y + .012 * s, .095, .118 + f, .092)], seg=14, n=4)]
def pate(f=0.): return [ball((-.005, 0, 1.455), (.285 + f, .29 + f, .275 + f)), ball((-.13, 0, 1.36), (.185 + f, .22 + f, .15 + f)), *(ball((-.19, .13 * s, 1.355), (.10 + f, .10 + f, .085 + f)) for s in S)]
def conk(f=0.): return [ball((-.375, 0, 1.40), (.125 + f, .092 + f, .088 + f), (0, 14, 0))]
def lugs(f=0.): return [ball((.03, .305 * s, 1.415), (.06 + f, .06 + f, .095 + f), (0, 0, 24 * s)) for s in S]
def topper(f=0., seg=28): return [lathe([(0, .02), (.22, .015), (.34, .0), (.48, .012), (.61 + f, .036), (.63 + f, .060), (.60 + f, .080), (.45, .058), (.345 + f, .055), (.308 + f, .085), (.292 + f, .17), (.288 + f, .235), (.288 + f, .30), (.288 + f, .355), (.288 + f, .41), (.292 + f, .47), (.300 + f, .54), (.316 + f, .605), (.300 + f, .625), (.255, .605), (.24, .50), (0, .48)], seg, HO, lambda v: dent(HO + HT @ (v - HO)))]
def flap(f=0.):
	"""The lid: what was the top of the hat."""
	return [lathe([(0, .665), (.20, .660), (.300 + f, .642), (.318 + f, .622), (.300 + f, .606), (0, .604)], 22, HO, lambda v: dent(HO + HT @ (v - HO)))]
def roll(f=0.): return [tube([(math.cos(a) * .205 - .015, math.sin(a) * .215, 1.205 + .028 * math.cos(a) + .012 * math.sin(a * 2), .085 + f, .072 + f) for a in (math.tau * i / 12 for i in range(13))], seg=10, n=2, side=(0, 0, 1), tip=False), tube([(math.cos(a) * .175 - .02, math.sin(a) * .185, 1.275 - .035 * math.cos(a), .060 + f, .056 + f) for a in (math.tau * i / 12 for i in range(13))], seg=8, n=2, side=(0, 0, 1), tip=False)]
def trail(f=0., seg=10, n=4): return [tube([(*p, w, .030 + f) for p, w in zip(TAIL, (.055, .092, .108, .115, .122, .130))], seg=seg, n=n, side=(0, .30, 1), power=.7)]
def pouch(f=0.): return [slab((.13, .425, .70), (.34 + f, .13 + f, .27 + f), (12, 8, 0), .03)]

flesh = []; face = []
def add(o, colour, how, kind='skin', to=flesh, loose=0.):
	paint(o, colour); mark(o, kind, loose); rig.weigh(o, how) if callable(how) else rig.pin(o, how); to.append(o); return o
hem = lambda p: step(.72, .54, p.z)
def coat(p, n):
	w = noise.noise(p * 5); c = COAT.lerp(COATL, step(.2, .9, n.z) * .35 + .12 * w).lerp(COATD, step(.62, .52, p.z + w * .05) * .75); d = V((p.x - .02, p.y, 0)).length
	if n.z < -.35 and p.z < .70: c = lin(0x4a1f12)
	return c.lerp(COATD, step(.02, .008, abs(p.y)) * step(.1, .2, p.x) * step(.95, .85, p.z) * .8)  # the vent behind
add(clay('coat', gown(), .016, 4, 950, 1, carve=hollow(), keep=lambda p: step(.72, .56, p.z) * .7), coat, cloak, loose=lambda p: hem(p) * .25)
for s, n in zip(S, 'RL'):
	add(clay('sleeve', arms(s), .014, 3, 170, 1), lambda p, q: COAT.lerp(COATL, step(.1, .9, q.z) * .4).lerp(COATD, step(.645, .60, p.z) * .8), sleeve(s)); add(clay('mitt', mitt(s), .011, 5, 120, 1), lambda p, q: SKIN.lerp(NOSE, step(.55, .45, p.z) * .6), f'hand{n}')
	add(tube([(*LEG[s][0].lerp(LEG[s][1], t), .088 - .01 * t, .10 - .016 * t) for t in (0, .5, .75, .95)] + [(*LEG[s][1].lerp(LEG[s][2], t), .078 - .012 * t, .084 - .014 * t) for t in (.12, .3, .5, .7, .9)], seg=8, n=1), lambda p, q: COATD if p.z > .44 else SCARF.lerp(STRIPE, .8 * step(.2, .5, math.sin(p.z * 52))), shank(s)); add(clay('boot', boots(s), .013, 6, 220, 1, keep=lambda p: step(.09, .03, p.z) * .5), lambda p, q: BOOT.lerp(BOOTL, step(-.1, .9, q.z) * .8 + step(-.2, -.3, p.x) * .3).lerp(INK, step(.050, .035, p.z) * .85), f'foot{n}')
	# a cuff turned back, and a patch that somebody sewed on in a hurry
	a = ARM[s]; add(strip([V((math.cos(t) * .145, math.sin(t) * .150, 0)) + a[2].lerp(a[3], .1) for t in (math.tau * i / 9 for i in range(10))], .042, .016, side=(0, 0, 1)), COATD.lerp(COAT, .35), f'fore{n}')
add(slab(ARM[1][1] + V((.105, .02, .02)), (.03, .10, .12), (0, -8, 12), .008), BAND, 'foreR'); add(strip([V((math.cos(t) * .285, math.sin(t) * .305, .845 + .012 * math.sin(t * 3))) for t in (math.pi * (-.42 + .84 * i / 6) for i in range(7))], .034, .016, side=(0, 0, 1)), COATD, 'hips')  # half a belt
for y in (-.10, .10): add(ball((.302, y, .848), (.02, .03, .03), seg=6, rings=4), BRASS, 'hips', 'horn')
for z in (1.03, .92, .81): add(ball((-.262 - (1.03 - z) * .10, .055, z), (.022, .034, .034), seg=6, rings=4), BRASS, 'chest' if z > .95 else 'hips', 'horn')
for s in S: add(lock((-.05, .15 * s, 1.24), (-.27, .20 * s, .99), .13, .22, (-.7, .6 * s, .4), .05, 6, 3), COAT.lerp(COATL, .5), 'chest')  # collar
add(clay('head', [*pate(), *lugs()], .015, 6, 440, 1, keep=lambda p: step(-.05, -.2, p.x) * .6), lambda p, n: SKIN.lerp(NOSE, step(.13, .04, (p - V((-.24, .15 * (1 if p.y > 0 else -1), 1.355))).length) * .55 + step(.30, .34, abs(p.y)) * .6), 'head')
add(clay('nose', conk(), .012, 0, 110), lambda p, n: NOSE.lerp(SKIN, step(-.33, -.27, p.x)), 'head')
for i, (y, z, tx, ty, tz, w) in enumerate(((.24, 1.60, .30, .42, 1.33, .13), (-.24, 1.60, .30, -.42, 1.33, .13), (.10, 1.58, .36, .22, 1.30, .14), (-.10, 1.58, .36, -.22, 1.32, .14), (.0, 1.55, .37, .02, 1.24, .13))): add(lock((.14 if i < 2 else .17 if i < 5 else -.10, y, z), (tx, ty, tz), w, .45, (.4, y * 2, .6), .12, 6, 4), lambda p, n, tz=tz: HAIR.lerp(BAG, step(1.55, 1.3, p.z) * .5), 'head')
add(clay('mop', [ball((.035, 0, 1.52), (.265, .295, .245))], .02, 0, 150), lambda p, n: HAIR.lerp(BAG, step(-.1, .6, noise.noise(p * 7)) * .4), 'head')
for x, y, tx, ty, tz in ((-.02, .03, -.16, .10, 1.98), (.06, -.06, .10, -.12, 1.94), (.02, .10, .16, .24, 1.90)): add(lock((x, y, 1.68), (tx, ty, tz), .075, .5, (1, 0, 0), .16, 5, 3), HAIR, 'tuft')
hz = lambda p: (HT.transposed() @ (V(p) - HO)).z
def felt(p, n):
	z = hz(p); r = (HT.transposed() @ (V(p) - HO)).to_2d().length; c = HAT.lerp(HATD, step(-.2, -.8, n.z) * .7).lerp(HATL, step(.3, 1, n.z) * .5 + .2 * noise.noise(p * 4))
	return lin(0x1b1311) if z > .3 and r < .28 and n.z > -.2 else c
add(clay('hat', topper(), .015, 0, 620, 1, even=False), felt, 'hat'); add(clay('lid', flap(), .012, 0, 170), lambda p, n: HAT.lerp(HATL, .6) if n.z > 0 else lin(0x1b1311), 'lid')
add(strip([dent(hat(math.cos(t) * .315, math.sin(t) * .315, .135 + .012 * math.sin(t * 2))) for t in (math.tau * i / 14 for i in range(15))], .050, .016, side=HT @ V((0, 0, 1))), BAND, 'hat')
for a, b, z in ((.12, -.05, .70), (-.06, .06, .66)): add(slab(dent(hat(a, b, z - .13)), (.012, .17, .24), (14 * (1 if b > 0 else -1), 16, 40 * b * 10), 0), PAGE, 'hat', 'cloth')  # what is kept under the hat
q0 = dent(hat(.12, .30, .10)); q1 = q0 + V((.42, .30, .30)); add(lock(q0, q1, .060, .22, (.1, 1, 0), -.10, 6, 5), lambda p, n: PAGE.lerp(BAND, .4).lerp(HAIR, step(.44, .52, (p - q0).length) * .8), 'quill', loose=.3)
def neck1(t): a = math.tau * t; return (math.cos(a) * .215 - .015, math.sin(a) * .225, 1.200 + .028 * math.cos(a) + .012 * math.sin(a * 2), .088, .078)
def neck2(t): a = math.tau * t; return (math.cos(a) * .175 - .02, math.sin(a) * .185, 1.278 - .035 * math.cos(a), .056, .056)
LAY = [(V((*p, 0)).to_3d(), w) for p, w in zip(TAIL, (.060, .095, .112, .120, .128, .136))]
def tail(t): x = clamp(t) * 5; i = min(4, int(x)); k = x - i; p = spline([(*q, w) for q, w in LAY], 1); a, b = p[i], p[i + 1]; c = V(a).lerp(V(b), k); return (c[0], c[1], c[2], c[3], .034)
rows = lambda n, gap: [q for i in range(n) for q in ((i / n, True), ((i + .5) / n, True))]; band = lambda t, n: int(clamp(t, 0, .9999) * n * 2 + 1e-6) % 2
for f, seg, n in ((neck1, 8, 5), (neck2, 7, 4)):
	o = knit(f, [(.002, False)] + [q for i in range(n) for q in (((i + .25) / n, False), ((i + .5) / n, True), ((i + .75) / n, False), ((i + 1) / n, True))][:-1] + [(.998, False), (1.002, False)], seg); add(o, lambda p, q, f=f, n=n: STRIPE if band((math.atan2(p.y / 1.05, p.x + .015) / math.tau) % 1, n) else SCARF, wrap)
add(knit(tail, [(0, False)] + [q for i in range(5) for q in (((i + .33) / 5, True), ((i + .66) / 5, True), ((i + .98) / 5, False))], 8, side=(0, .30, 1), tip=True), lambda p, n: STRIPE if .33 < (clamp((p.x - .16) / 1.12, 0, .999) * 5) % 1 < .66 else SCARF, drape, loose=lambda p: step(.4, 1.3, p.x) * .5)
for i in range(4): z = 1.13 + (i - 1.5) * .062; add(lock((1.27, .05 + (z - 1.13) * .3, z), (1.42 + .02 * (i % 2), .05, z - .01), .030, .5, (0, 1, 0), 0, 4, 2), STRIPE, 'tail4', loose=.6)
# ---- a satchel on a long strap, full of the wrong pages
add(clay('bag', pouch(), .014, 3, 110), lambda p, n: BAG.lerp(BAGD, step(.62, .57, p.z)), 'bag'); T = Euler([math.radians(a) for a in (12, 8, 0)]).to_matrix(); at = lambda x, y, z: V((.13, .425, .70)) + T @ V((x, y, z))
add(slab(at(0, .066, .045), (.36, .03, .20), (12, 8, 0), .01), BAGD.lerp(BAG, .35), 'bag'); add(slab(at(0, .088, -.04), (.05, .02, .06), (12, 8, 0)), BRASS, 'bag', 'horn')
for i, (x, r, h) in enumerate(((-.07, -10, .15), (.06, 14, .19), (.0, 3, .12))): add(slab(at(x, .0 + .018 * i, .15), (.17, .008, h), (12, 8 + r, 0)), PAGE, 'bag', 'cloth')
add(strip([(.03, .37, .84), (-.10, .27, .98), (-.20, .10, 1.10), (-.17, -.08, 1.19)], .026, .012, side=(0, 0, 1)), BAGD, 'chest'); add(strip([(.20, .36, .84), (.235, .20, 1.02), (.18, .02, 1.13), (.08, -.10, 1.21)], .026, .012, side=(0, 0, 1)), BAGD, 'chest')

# ---- face
def put(o, colour, bone, kind): return add(o, colour, bone, kind, face)
put(ball((-.262, 0, 1.292), (.075, .100, .078), seg=14, rings=8), GUM.lerp(INK, .45), 'mouth', 'mouth'); put(ball((-.285, 0, 1.262), (.055, .062, .030), seg=10, rings=6), lin(0xc9655c), 'mouth', 'mouth')
for s in S: put(lock((-.325, .035 * s, 1.352), (-.335, .037 * s, 1.262), .030, .8, (1, 0, 0), .05, 5, 2), BONE, 'fangs', 'horn')
E.build(rig); face += E.parts
for s, n in zip(S, 'RL'): put(lock((-.325, .055 * s, 1.60), (-.245, .225 * s, 1.60), .040, .55, (-.3, 0, 1), .12, 6, 3), HAIR, f'lid{n}', 'lid')
cap = nightcap((.03, 0, 1.60), .315, (0, 12, 0), (1.25, .9, -.10)); ties = bow(dent(hat(-.12, .335, .15)), .40, (-.35, 1, .25))
for o in cap: rig.pin(o, 'cap'); face.append(o)
for o in ties: rig.pin(o, 'bow'); face.append(o)
wear = ('lid', 'cheek', 'cap', 'bow', 'mouth', 'fangs'); name = lambda o: o.vertex_groups[0].name; loose = [o for o in face if name(o).startswith((*wear, 'eye', 'pupil'))]
count(flesh, 'flesh'); count(face, 'face'); dim = [o for o in flesh if o.vertex_groups[0].name == 'head' or 'thighR' in o.vertex_groups or 'thighL' in o.vertex_groups]; shade([o for o in flesh if o not in dim], .8, distance=.55); shade(dim, .4, hide=[o for o in face if name(o).startswith(wear) and name(o) != 'lid'], distance=.55); shade(loose, strength=.3, ground=False)

# ---- paper: a pattern for a coat, cut out and folded up. The scarf stays orange, so there is always one orange thing to look for
WHITE = lin(0xf6f1e4); ORANGE = lin(0xf0842c); paper = []
def leaf(o, how, colour=WHITE, kind='skin'): paint(o, colour); mark(o, kind); rig.weigh(o, how) if callable(how) else rig.pin(o, how); paper.append(o); return o
leaf(lathe([(0, 1.24), (.17, 1.21), (.255, 1.02), (.27, .88), (.50, .51), (.34, .54), (0, .70)], 10, warp=lambda v: V((v.x * (1.10 if v.x > 0 and v.z < .7 else 1), v.y * 1.04, v.z - (.06 if v.x > .1 and v.z < .62 else 0)))), cloak)
for s, n in zip(S, 'RL'):
	a = ARM[s]; leaf(tube([(*a[0], .10, .11), (*a[1], .11, .12), (*a[2].lerp(a[3], .3), .16, .16)], seg=5, n=1, side=(1, 0, 0), tip=False), sleeve(s)); leaf(lock(a[2], a[3] + V((-.02, 0, -.09)), .085, .5, (0, s, 0), 0, 5, 2), f'hand{n}'); l = LEG[s]
	leaf(tube([(*l[0], .08, .09), (*l[1], .075, .08), (*l[2], .06, .06)], seg=4, n=1, tip=False), shank(s)); y = l[2].y; leaf(fold('shoe', boots(s, .004), 44, .02, 0, even=False), f'foot{n}')
leaf(fold('mug', [*pate(.01), *lugs(.01)], 90, .02, 2), 'head', lin(0xe9d6bd)); leaf(fold('beak', conk(.005), 26, .014, 0), 'head', lin(0xd8b09a))
for i, (y, z, tx, ty, tz, w) in enumerate(((.20, 1.62, .06, .42, 1.36, .13), (-.20, 1.62, .06, -.42, 1.36, .13), (.0, 1.55, .42, .02, 1.22, .20))): leaf(lock((.06 if i < 2 else .17, y, z), (tx, ty, tz), w, .3, (.4, y * 2, .6), .12, 4, 2), 'head', lin(0xcdbba6))
leaf(lathe([(0, .02), (.60, .03), (.60, .055), (.31, .075), (.30, .60), (.24, .60), (0, .42)], 9, HO, lambda v: dent(HO + HT @ (v - HO))), 'hat', lin(0x9a8f86)); leaf(lathe([(0, .66), (.33, .63), (0, .61)], 9, HO, lambda v: dent(HO + HT @ (v - HO))), 'lid', lin(0x9a8f86)); leaf(lock(q0, q1, .07, .15, (.1, 1, 0), -.10, 4, 3), 'quill')
leaf(tube([(math.cos(a) * .20 - .015, math.sin(a) * .21, 1.22 + .03 * math.cos(a), .12, .06) for a in (math.tau * i / 8 for i in range(9))], seg=4, n=1, side=(0, 0, 1), tip=False), wrap, ORANGE, 'eye')
leaf(tube([(*p, w, .012) for p, w in zip(TAIL, (.06, .10, .12, .12, .13, .15))], seg=4, n=2, side=(0, .3, 1), tip=False), drape, ORANGE, 'eye'); leaf(slab((.13, .425, .70), (.34, .11, .27), (12, 8, 0)), 'bag', lin(0xb9a58c)); leaf(slab(at(0, .01, .15), (.2, .008, .18), (12, 0, 0)), 'bag')
shade(paper, hide=[*flesh, *face], strength=.9, distance=.5)

# ---- iron: a stove with a hat on. Hoops where the belt is, a seam down each side, and rivets round the brim
iron = []
def forge(o, cuts, how, stud=.022, gap=.12, low=.05, thick=.014, colour=lin(0x6b6e74)): r = plate(o, cuts, thick=thick, lip=.012, stud=stud, gap=gap, low=low); paint(r, colour); rig.weigh(r, how) if callable(how) else rig.pin(r, how); iron.append(r); return r
all_ = lambda c: True; X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
forge(clay('icoat', gown(.02), .02, 3, 460, 1, carve=hollow(), relax=1), [(V((0, 0, .86)), Z, all_), (V((0, 0, .66)), Z, all_), (V((0, 0, 1.09)), Z, all_), (V((.02, 0, 0)), X, lambda c: c.z < 1.09)], cloak, .026, .17, .3)
for s, n in zip(S, 'RL'):
	a = ARM[s]; forge(clay('isleeve', arms(s, .012, 1.0), .018, 2, 110), [(a[1], (a[2] - a[0]).normalized(), all_)], sleeve(s), .018, .10); forge(clay('imitt', mitt(s, .012), .014, 3, 110), [], f'hand{n}')
	forge(clay('ileg', shanks(s, .012), .016, 0, 70), [(LEG[s][1], Z, all_)], shank(s), .014, .1); forge(clay('iboot', boots(s, .010), .015, 3, 130), [(V((-.10, 0, 0)), X, all_)], f'foot{n}', .018, .10, .06)
forge(clay('ihead', [*pate(.012), *lugs(.01)], .018, 3, 210), [(V((.02, 0, 0)), X, all_), (V((0, 0, 1.34)), Z, all_)], 'head', .020, .17, colour=lin(0x9a9da2)); forge(clay('inose', conk(.01), .014, 0, 90), [(V((-.33, 0, 0)), X, all_)], 'head', .014, .07, colour=lin(0xa06a4c))
forge(clay('ihat', topper(.012, 22), .02, 0, 330, 1), [(HO + HT @ V((0, 0, .11)), HT @ Z, all_), (HO + HT @ V((0, 0, .40)), HT @ Z, all_)], 'hat', .026, .17, colour=lin(0x3c3e44)); forge(clay('ilid', flap(.01), .016, 0, 110), [], 'lid', .02, .12, colour=lin(0x3c3e44))
forge(clay('iroll', roll(.01), .02, 3, 160), [], wrap, .02, .1, colour=lin(0x9a9da2))
def scrap(o, how, colour, kind='cloth'): paint(o, colour); mark(o, kind); rig.weigh(o, how) if callable(how) else rig.pin(o, how); iron.append(o)
scrap(tube([(*p, w, .020) for p, w in zip(TAIL, (.055, .092, .108, .115, .122, .130))], seg=6, n=2, side=(0, .3, 1), power=.7), drape, ORANGE); scrap(slab((.13, .425, .70), (.35, .14, .28), (12, 8, 0), .02), 'bag', lin(0x55585e), 'skin'); scrap(slab(at(0, .0, .15), (.17, .01, .16), (12, 0, 0)), 'bag', PAGE)
count(iron, 'iron'); shade(iron, hide=[*flesh, *face, *paper], distance=.5)

# ---- ice
lump = freeze('ice', [o for o in flesh if o.name[:5] not in ('trail',)], tris=250, pad=.055, close=.12, voxel=.035, icicles=((-.50, .06, .20), (-.38, -.22, .16), (.40, .30, .22), (.0, .56, .22), (.05, -.55, .2), (.52, .05, .18), (.34, -.2, .2), (-.3, .24, .18)))
paint(lump, lin(0x9fd4e6))
def grip(p):
	"""The lump rides on whatever is inside it."""
	if p.z > 1.62: return {'hat': 1}
	if p.z > 1.28: k = step(1.60, 1.64, p.z); return {'head': 1 - k, 'hat': k}
	if p.z < .40: n = 'R' if p.y > 0 else 'L'; k = step(.34, .24, p.z); j = step(.10, .0, abs(p.y)) * .5; o = 'L' if n == 'R' else 'R'; return {f'foot{n}': k * (1 - j), f'shin{n}': (1 - k) * (1 - j), f'foot{o}': k * j, f'shin{o}': (1 - k) * j}
	if abs(p.y) > .33 and .5 < p.z < 1.1: return {f"fore{'R' if p.y > 0 else 'L'}": 1}
	return cloak(p)
rig.weigh(lump, grip)
for n, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(n, o, rig)
exec(open(os.path.join(HERE, 'me_acts.py')).read())
export('me')
