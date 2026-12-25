"""The hill: somebody built a cottage on it, and keeps sheep. It has been asleep for longer than there has been a cottage.
Seen from above it is a hill until you notice the shape of it. It is made long and low, so that a road can live on its back for a whole page.
Rebuild: scripts/game/models/build.sh hill"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; from kit_e import *
fresh(); random.seed(30)
SEA, DEEP, BELLY, TURF, SHADY, TIP, SAND, GUM, INK, SHELL, SPRAY, STONE, BARK, WALL, THATCH, GLOW, WOOL, WOOD = lin(0x587c8b), lin(0x2b4653), lin(0xefe2c8), lin(0x7f8c3c), lin(0x55692f), lin(0xb2b34f), lin(0xcdb078), lin(0x7c3436), lin(0x171210), lin(0xdccbab), lin(0xd3e6e6), lin(0xa89a84), lin(0x5b4131), lin(0xeadcc0), lin(0xc79a4c), lin(0xf3c667), lin(0xf1e8d4), lin(0x7c5a3c)
def table(rows):
	xs = [r[0] for r in rows]
	def fn(x, k):
		x = clamp(x, xs[0], xs[-1]); i = max(0, min(len(xs) - 2, next((j for j in range(len(xs) - 1) if xs[j + 1] >= x), len(xs) - 2))); p = [rows[max(0, i - 1)][k], rows[i][k], rows[i + 1][k], rows[min(len(rows) - 1, i + 2)][k]]; t = (x - xs[i]) / (xs[i + 1] - xs[i]); return .5 * (2 * p[1] + (p[2] - p[0]) * t + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * t * t + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * t ** 3)
	return fn
SHAPE = table([(-3.62, .02, .50), (-3.52, .62, .72), (-3.25, 1.06, .93), (-2.8, 1.36, 1.13), (-2.2, 1.52, 1.27), (-1.3, 1.57, 1.36), (-.4, 1.48, 1.33), (.5, 1.24, 1.13), (1.3, .90, .84), (2.0, .60, .57), (2.7, .39, .36), (3.4, .30, .23), (3.7, .26, .17)])
W = lambda x: SHAPE(x, 1); H = lambda x: SHAPE(x, 2)
LIP = lambda x: mix(.40, .30, step(-3.4, -2.3, x)) + .10 * step(-2.3, -1.75, x) * step(-1.45, -1.75, x)  # it turns up at the corner
def hull(x, a, grow=0.):
	"""Point on the back at angle a: 0 is the far foot, pi the near one, flat enough on top for a road."""
	c, s = math.cos(a), math.sin(a); base = LIP(x) * step(-1.40, -1.62, x); top = H(x) + grow; return V((x, (W(x) + grow) * math.copysign(abs(c) ** .74, c), base + (top - base) * s ** .80))
def up(x, y):
	"""The point of the back above (x, y), and which way it faces."""
	lo, hi = 0., math.pi / 2; q = min(.999, abs(y) / W(x))
	a = math.acos(q ** (1 / .74)); a = a if y >= 0 else math.pi - a; p = hull(x, a); u = (hull(x + .05, a) - hull(x - .05, a)).cross(hull(x, a + .05) - hull(x, a - .05)).normalized(); return p, u if u.z > 0 else -u
LOOK = {s: V((-.34, .76 * s, .52)).normalized() for s in S}; EYE = {}
for s in S: p, n = up(-2.42, 1.20 * s); EYE[s] = p - n * .07
E = Eyes(EYE, LOOK, .27, white=0xf5ecd4, iris=0x8a5a26, lid=SHADY.lerp(TURF, .5), under=TURF.lerp(SHADY, .5), upper=-16, lower=46, pupil=.44, slit=1.15, roll=12)
BLOW = up(-1.72, .50)[0]; TREES = [(-.30, .66, .40, .21), (.02, .84, .27, .15), (.98, -.44, .30, .16), (-1.05, -.92, .24, .14)]; FLOCK = [(.10, -.62, .4), (.52, -.42, 2.6), (-.62, -.52, 1.2), (.66, .46, .2)]; HOUSE = (-3.02, -.50)
bones = dict(root=(None, (0, 0, 0), None), body=('root', (0, 0, .01), None), chest=('body', (-1.1, 0, .02), None), head=('chest', (-1.62, 0, .34), None), jaw=('chest', (-1.55, 0, .20), None), back=('body', (.4, 0, .02), None), tail0=('back', (1.35, 0, .20), None), tail1=('tail0', (2.25, 0, .16), None), tail2=('tail1', (3.15, 0, .12), None), spout=('head', BLOW, None), drops=('head', BLOW, None), bank=('body', (0, 0, .02), None), house=('head', up(*HOUSE)[0], None), bow=('tail1', (2.6, -.18, .42), None))
XB = [('head', -9.), ('chest', -1.62), ('back', -.15), ('tail0', 1.35), ('tail1', 2.25), ('tail2', 3.15)]
def ride(p, soft=.34):
	w = {}; left = 1.
	for b, x in XB[:0:-1]: k = step(x - soft, x + soft, p.x); w[b] = left * k; left *= 1 - k
	w['head'] = left; return w
def main_bone(x): w = ride(V((x, 0, 0))); return max(w, key=w.get)
for i, (x, y, h, r) in enumerate(TREES): bones[f'tree{i}'] = (main_bone(x), up(x, y)[0] + V((0, 0, h)), None)
for i, (x, y, a) in enumerate(FLOCK): bones[f'sheep{i}'] = (main_bone(x), up(x, y)[0], None)
for s, n in zip(S, 'RL'): bones |= {f'fin{n}': ('chest', (-1.15, 1.42 * s, .18), None), f'fluke{n}': ('tail2', (3.55, .12 * s, .12), None)}
rig = Rig(bones | E.bones('head')); flesh = []; face = []; green = []
def add(o, colour, w, kind='skin', to=flesh, loose=0.):
	paint(o, colour); mark(o, kind, loose); rig.pin(o, w) if isinstance(w, str) else rig.weigh(o, w) if callable(w) else rig.weigh(o, lambda p, q=ride(V(w)): q); to.append(o); return o

# ---- what it is: a long whale, lying flat, with the sea still on its sides
XS = [mix(-3.62, 3.7, i / 32) for i in range(33)]; XS[1:1] = [-3.59, -3.53]; XS = sorted({round(x, 3) for x in XS}); N = 14
def back(xs, n, grow=0., a0=0., a1=math.pi, lump=0.): return [[hull(x, mix(a0, a1, j / n), grow) + V((0, 0, lump * noise.noise(V((x * 1.6, j * .45, 4))))) for j in range(n + 1)] for x in xs]
def hide(p, n):
	w = noise.noise(p * 2.6); under_ = p.z < LIP(p.x) + .015 and p.x < -1.7 and abs(p.y) < W(p.x) * .97; c = SEA.lerp(DEEP, step(.1, .8, n.z) * .3 + step(2.2, 3.4, p.x) * .4 + .25 * w); c = c.lerp(BELLY, step(.16, .06, p.z + w * .06) * step(3.2, 2.4, p.x)); spot = step(.30, .36, noise.noise(p * 6.5)) * step(.62, .40, p.z); return c.lerp(BELLY, spot * .7)
skin = sweep(back(XS, N), closed=True); add(skin, hide, ride)
for v, d in zip(skin.data.vertices, skin.data.color_attributes['Col'].data):
	if v.normal.z < -.5 and v.co.x < -1.5: d.color = (*GUM, 1)
# ---- the turf: a blanket with a torn hem, thick enough to cast a shadow on the whale
def turf(xs, n, grow=.055):
	rows = []
	for i, x in enumerate(xs):
		hem = [.62 + .16 * noise.noise(V((x * 1.9, s * 7., 1))) + .10 * (i % 2) - .25 * step(-2.9, -3.45, x) + .15 * step(1.5, 3, x) for s in (1, -1)]; k = grow * (1 - step(-3.30, -3.5, x)); r = [hull(x, hem[0] - .03, 0.) - V((0, 0, .02))]
		r += [hull(x, mix(hem[0], math.pi - hem[1], j / n), k * (1 if 0 < j < n else .8)) + V((0, 0, .035 * noise.noise(V((x * 1.9, j * .55, 2))) * (0 < j < n) * step(.10, .3, abs(hull(x, mix(hem[0], math.pi - hem[1], j / n)).y)))) for j in range(n + 1)]; rows.append(r + [hull(x, math.pi - hem[1] + .03, 0.) - V((0, 0, .02))])
	return sweep(rows)
TX_ = [mix(-3.48, 3.45, i / 33) for i in range(34)]
def meadow(p, n):
	w = noise.noise(p * 2.1); m = noise.noise(p * 5.); c = TURF.lerp(SHADY, step(.0, .5, w) * .55).lerp(TIP, step(.05, .4, m) * .45 + step(.9, 1.4, p.z) * .20); field = step(.45, .55, noise.noise(V((p.x * .9 + 3, p.y * .9, 0))) + .5) * step(.2, .8, p.x + 1.2); c = c.lerp(lin(0xb79c45), field * .5 * (.5 + .5 * math.sin(p.y * 38)))
	c = c.lerp(SHADY, step(.75, .45, n.z) * .55); trail = step(.21, .10, abs(p.y + .035 * math.sin(p.x * 2.4))) * step(-3.3, -3.0, p.x); return c.lerp(SAND, trail * (.75 + .2 * m))
sod = turf(TX_, 12); add(sod, meadow, ride, 'skin', flesh, .1)
# ---- the banks: asleep, the grass runs down to the ground on every side and it is a hill and nothing else. They drop when it wakes (see cast.ts)
def banks(n=27, front=9):
	ring = []; f = lambda x, s: hull(x, .70 if s > 0 else math.pi - .70, .045)
	for i in range(n + 1): x = mix(3.35, -3.35, i / n); q = f(x, -1); ring.append((q, V((.10 * (x - .5) / 3, -1, 0)).normalized(), x))
	for j in range(1, front): a = math.pi * j / front; q = V((-3.30 - .20 * math.sin(a), f(-3.30, 1).y * -math.cos(a), mix(f(-3.35, 1).z, .66, math.sin(a)))); ring.append((q, V((-math.sin(a), -math.cos(a), 0)), -3.4))
	for i in range(n + 1): x = mix(-3.35, 3.35, i / n); q = f(x, 1); ring.append((q, V((.10 * (x - .5) / 3, 1, 0)).normalized(), x))
	rows = []
	for i, (q, o, x) in enumerate(ring):
		far = (.66 + .55 * noise.noise(V((q.x * .9, q.y * .5, 8))) + .12 * noise.noise(V((q.x * 2.6, q.y, 3)))) * mix(1, .55, step(1.5, 3.3, x)); inn = q - o * .16 + V((0, 0, -.02)); w = abs(W(max(x, -3.6))); foot = q + o * (max(0., w - abs(q.y)) + far) if x > -3.39 else q + o * (.55 + far * .5); foot.z = -.02; rows.append([inn, q + o * .03 + V((0, 0, .015)), q.lerp(foot, .42) + V((0, 0, q.z * .10)), q.lerp(foot, .75) + V((0, 0, -q.z * .06)), foot])
	return sweep(rows)
bank = add(banks(), lambda p, n: meadow(p, V((0, 0, .8))).lerp(SHADY, step(.35, .0, p.z) * .35), 'bank')
# ---- a pleated lower jaw, half sunk in the ground
def chin(n=20, xs=None, folds=True, grow=.075):
	rows = []; xs = xs or [mix(-3.70, -1.30, i / 13) for i in range(14)]
	for x in xs:
		w = max(.03, W(max(-3.60, x + .02)) + grow - .25 * step(-1.75, -1.3, x)); w *= math.sqrt(clamp((x + 3.74) / .16)) if x < -3.58 else 1; l = LIP(max(-3.6, x)) - .012; r = []
		for j in range(n + 1): a = math.pi * j / n; k = 1 - (.030 if folds and j % 2 else 0); c = math.cos(a); r.append(V((x - (.05 * math.sin(a) if x < -3.5 else 0), w * k * math.copysign(abs(c) ** .5, c), 0 if 0 < j < n else l * .55)))
		r = [V((x, w, l)), V((x, w * 1.03, l * .5)), V((x, w * .97, .0)), V((x, -w * .97, .0)), V((x, -w * 1.03, l * .5)), V((x, -w, l)), V((x, -w * .86, l - .05)), V((x, 0, l - .10)), V((x, w * .86, l - .05))]; rows.append(r)
	return sweep(rows, closed=True)
jaw = add(chin(xs=[-3.70, -3.66, -3.58, -3.45, *[mix(-3.3, -1.35, i / 22) for i in range(23)]]), lambda p, n: GUM if n.z > .6 and abs(p.y) < (W(max(-3.6, p.x)) + .07) * .92 else BELLY, 'jaw')
for v, d in zip(jaw.data.vertices, jaw.data.color_attributes['Col'].data):
	a = math.atan2(v.co.y, v.co.x + 2.2)
	if v.normal.z < .55: d.color = (*BELLY.lerp(lin(0x8d6a52), .75 * (int(math.floor(v.co.x * 11.3)) % 2)).lerp(SHADY, step(.10, .02, v.co.z) * .5), 1)
# ---- flippers and flukes, flat on the ground, gone to grass
def flat(pts, thick=.10, n=5): return tube([(*p[:3], p[3], thick * (1 - .5 * i / (len(pts) - 1))) for i, p in enumerate(pts)], seg=12, n=n, side=(0, 0, 1) if False else (1, .3, 0))
def fin(s, f=0., n=2, seg=9): return tube([(-1.15, 1.30 * s, .20, .34, .13 + f), (-1.00, 1.72 * s, .15, .37, .10 + f), (-.72, 2.12 * s, .10, .30, .07 + f), (-.36, 2.42 * s, .07, .14, .045 + f)], seg=seg, n=n, side=(1, -.35 * s, 0))
def fluke(s, f=0., n=2, seg=9): return tube([(3.42, .02 * s, .14, .22, .11 + f), (3.70, .34 * s, .13, .33, .09 + f), (4.04, .84 * s, .10, .30, .07 + f), (4.42, 1.34 * s, .08, .10, .04 + f)], seg=seg, n=n, side=(1, -.62 * s, 0))
def mossy(p, n): return SEA.lerp(DEEP, .45).lerp(TURF.lerp(SHADY, .4 * abs(noise.noise(p * 4))), step(-.12, .12, noise.noise(p * 2.2) + n.z * .35 - .06) * step(.2, .6, n.z))
for s, n in zip(S, 'RL'): add(fin(s), mossy, f'fin{n}'); add(fluke(s), mossy, f'fluke{n}')

# ---- what has been put on it since. The road's width along the middle is kept clear
def set_on(o, x, y): p, n = up(x, y); o.data.transform(M.Translation(p + n * .05)); return o
for i in range(7): a = i * 2.4; x, y = -3.0 + math.cos(a) * .10 * math.sqrt(i) , .62 + math.sin(a) * .11 * math.sqrt(i); r = .085 - i * .007; p, n = up(x, y); o = tube([(0, 0, -r * .5, r * 1.15), (0, 0, r * .5, r * .85), (0, 0, r * 1.1, r * .55)], seg=7, n=1, side=(1, 0, 0), tip=False); o.data.transform(M.Translation(p + n * .05) @ n.to_track_quat('Z', 'X').to_matrix().to_4x4()); add(o, lambda q, m, c=p: INK.lerp(SHELL, .4) if (q - c).length > r * 1.2 and m.z > .8 else SHELL, (x, y, 0))
for i in range(8): a = math.tau * i / 8; c = BLOW + V((math.cos(a) * .165, math.sin(a) * .165, .05)); add(ball(c, (.066, .055, .06), (0, 0, math.degrees(a)), 6, 4), STONE.lerp(SHELL, .3 * (i % 2)), 'head')
add(tube([(BLOW.x, BLOW.y, BLOW.z + .035, .14), (BLOW.x, BLOW.y, BLOW.z + .055, .13)], seg=10, n=1, side=(1, 0, 0), tip=False), DEEP.lerp(INK, .5), 'head', 'cloth', face)
def grass(x, y, h, k=2):
	p, n = up(x, y)
	for i in range(k): a = i * 1.4 - .7; b = p + n * .03 + V((a * .03, 0, 0)); green.append(add(lock(b, b + V((.05 + .06 * a, .03 * a, h * (1 - .2 * abs(a)))), .034, .5, (0, 1, 0), .1 * a, 4, 2), lambda q, m: SHADY.lerp(TIP, clamp((q.z - p.z) / h)), (x, y, 0), 'cloth', face))
for x, y, h in ((-2.1, -.55, .16), (-1.5, -.34, .13), (-1.9, -1.0, .15), (-.1, -.95, .16), (1.5, .26, .14), (1.8, -.26, .14), (2.35, .14, .13), (-2.6, .3, .13), (-1.2, .95, .16), (.55, .75, .15), (-3.25, .2, .12)): grass(x, y, h)
for i, (x, y, h, r) in enumerate(TREES):
	p, n = up(x, y); add(tube([(*(p - V((0, 0, .02))), .040), (*(p + V((-.02, 0, h * .55))), .028), (*(p + V((.01, 0, h * 1.1))), .022)], seg=6, n=1, side=(1, 0, 0)), BARK, (x, y, 0), 'cloth', face); t = p + V((.02, 0, h))
	crown = clay('crown', [ball(t + V((0, 0, r * .55)), (r, r * .9, r * .9)), ball(t + V((r * .62, -.01, r * .15)), r * .66), ball(t + V((-r * .6, .02, r * .18)), r * .64), ball(t + V((0, -r * .55, 0)), r * .5)], .03, 3, 110); green.append(add(crown, lambda q, m, t=t, r=r: SHADY.lerp(TURF, step(-.3, .3, m.z)).lerp(TIP, step(.4, 1, m.z) * .5), f'tree{i}', 'cloth', face, .1))
# sheep, who have never noticed
for i, (x, y, a) in enumerate(FLOCK):
	p, n = up(x, y); p = p + n * .05; R = Euler((0, 0, a)).to_matrix(); at = lambda u, v, w: p + R @ V((u, v, w)); q = ball((0, 0, 0), (.115, .080, .078), seg=8, rings=6); q.data.transform(M.Translation(at(0, 0, .115)) @ R.to_4x4()); add(q, lambda c, m: WOOL.lerp(SHELL, step(0, -.8, m.z) * .6), f'sheep{i}', 'cloth', face)
	hd = ball((0, 0, 0), (.060, .034, .038), seg=6, rings=4); hd.data.transform(M.Translation(at(-.125, 0, .138)) @ R.to_4x4()); add(hd, INK, f'sheep{i}', 'cloth', face)
	for u, v in ((-.055, -.04), (-.055, .04), (.06, -.04), (.06, .04)): add(tube([(*at(u, v, .08), .014), (*at(u, v, -.02), .012)], seg=4, n=1, tip=False, side=(1, 0, 0)), INK, f'sheep{i}', 'cloth', face)
# a cottage on its forehead, with a light on if it is awake; its chimney is where the snores come out
hx, hy = HOUSE; hp = up(hx, hy)[0]; q = lambda x, y, z: hp + V((x, y, z)); Rh = 16
def house(o): o.data.transform(M.Translation(hp) @ M.Rotation(math.radians(Rh), 4, 'Z') @ M.Translation(-hp)); return o
add(house(block(q(0, 0, .13), (.40, .28, .30), bevel=.012)), WALL, 'house', 'cloth', face)
for s in S: add(house(block(q(0, .095 * s, .345), (.47, .245, .035), (-38 * s, 0, 0), bevel=.008)), THATCH.lerp(SHADY, .15), 'house', 'cloth', face)
for s in S: add(house(sweep([[q(.196 * s, -.14, .27), q(.196 * s, .14, .27), q(.196 * s, 0, .40)], [q(.17 * s, -.14, .27), q(.17 * s, .14, .27), q(.17 * s, 0, .40)]], closed=True, flat=True)), WALL, 'house', 'cloth', face)
add(house(block(q(.12, .03, .43), (.07, .07, .18), bevel=.008)), STONE, 'house', 'cloth', face); add(house(block(q(-.09, -.143, .15), (.075, .012, .08))), GLOW, 'house', 'lamp', face); add(house(block(q(.10, -.143, .15), (.075, .012, .08))), GLOW, 'house', 'lamp', face); add(house(block(q(0, -.143, .085), (.075, .014, .17))), WOOD, 'house', 'cloth', face); add(house(block(q(-.205, 0, .16), (.012, .075, .08))), GLOW, 'house', 'lamp', face)
fence = [(x, -.98 + .06 * math.sin(x * 3)) for x in (-2.15, -1.80, -1.45)] ; fence2 = [(x, .33 + .05 * math.sin(x * 4)) for x in (1.0, 1.28, 1.56, 1.84)]
for run in (fence, fence2):
	tops = []
	for x, y in run: p, n = up(x, y); add(block(p + V((0, 0, .08)), (.035, .035, .22), (4 * math.sin(x * 9), 5 * math.sin(x * 7), 0)), WOOD, (x, y, 0), 'cloth', face); tops.append(p + V((0, -.01, .125)))
	for a, b in zip(tops, tops[1:]):
		d = b - a; add(sweep([[a + V((0, y, z)) for y, z in ((-.012, -.02), (.012, -.02), (.012, .02), (-.012, .02))], [b + V((0, y, z)) for y, z in ((-.012, -.02), (.012, -.02), (.012, .02), (-.012, .02))]], closed=True, flat=True), WOOD.lerp(SHELL, .3), lambda p: ride(p), 'cloth', face)
for x, y, r in ((.95, .50, .15), (1.22, .42, .11)): p, n = up(x, y); add(tube([(*(p - V((0, 0, .02))), r), (*(p + V((0, 0, r * .8))), r * 1.05), (*(p + V((0, 0, r * 1.5))), r * .62), (*(p + V((0, 0, r * 1.95))), r * .05)], seg=9, n=1, side=(1, 0, 0), tip=False), lambda q, m, c=p.z, r=r: lin(0xcbb268).lerp(lin(0x8a7038), step(.6, .1, (q.z - c) / r / 2)), (x, y, 0), 'cloth', face)
# lashes: what looked like two tussocks
E.build(rig)
for o in [o for o in E.parts if o.vertex_groups[0].name == 'pupilL' and len(o.data.polygons) > 50]: E.parts.remove(o); bpy.data.objects.remove(o)
for r, c, k in (((.325, .757, .818), E.o['iris'], 'eye'), ((.30, .405, .506), INK, 'pupil')):                                     # the near eye fills a quarter of the screen: a rounder iris and pupil for that one
	o = ball((E.r * (.70 if k == 'eye' else .77), 0, 0), [E.r * q for q in r], seg=20, rings=6); o.data.transform(M.Translation(E.at[-1]) @ E.look[-1].to_track_quat('X', 'Z').to_matrix().to_4x4()); paint(o, c); mark(o, k); rig.pin(o, 'pupilL'); E.parts.append(o)
face += E.parts
for s, n in zip(S, 'RL'):
	f = LOOK[s]; ax = V((0, 0, 1)).cross(f).normalized()
	for i in range(5): t = Q(f, math.radians((i - 2) * 26)) @ (Q(ax, math.radians(-26)) @ f); a = EYE[s] + t * .30; add(lock(a, a + t * .06 + V((0, 0, .10 + .03 * (i == 2))), .040, .6, f, .05, 4, 2), lambda p, q: SHADY.lerp(TIP, .5), f'lid{n}', 'cloth', face)
spray = []; K = .62
for i in range(5):
	a = math.tau * i / 5 + .3; c, d = math.cos(a), math.sin(a); h = K * (1 + .12 * (-1) ** i); spray.append(add(tube([(BLOW.x + c * r * K, BLOW.y + d * r * K, BLOW.z + z * h, w * K) for r, z, w in ((.03, .30, .045), (.12, .72, .06), (.32, .92, .068), (.55, .76, .06), (.66, .50, .02))], seg=5, n=2, tip=False, side=(-d, c, 0)), SPRAY, 'spout', 'water', face))
spray.append(add(tube([(BLOW.x, BLOW.y, BLOW.z - .02, .09 * K), (BLOW.x, BLOW.y, BLOW.z + .6 * K, .095 * K), (BLOW.x, BLOW.y, BLOW.z + 1.02 * K, .03 * K)], seg=7, n=2, tip=False, side=(1, 0, 0)), SPRAY, 'spout', 'water', face))
for i in range(6): a = i * 2.4; spray.append(add(ball((BLOW.x + math.cos(a) * (.14 + .04 * i), BLOW.y + math.sin(a) * (.14 + .04 * i), BLOW.z + (1.02 + .12 * (i * 3 % 4)) * K), .035 + .010 * (i % 3), seg=6, rings=4), SPRAY, 'drops', 'water', face))
ties = bow((2.62, -.12, .50), .46, (-.25, -.75, .55))
for o in ties: rig.pin(o, 'bow'); face.append(o)
soft = [*E.parts, *ties, *spray, *(o for o in face if o.vertex_groups[0].name[:3] == 'lid' and o not in E.parts)]; props = [o for o in face if o not in soft]
census(flesh=flesh, face=face)
lids = [o for o in E.parts if o.vertex_groups[0].name[:-1] in ('lid', 'cheek')]
shade([bank], samples=16, distance=.7); shade([o for o in [*flesh, *props] if o not in green and o is not bank], hide=[bank, *spray, *ties, *green, *lids, *[o for o in soft if o.vertex_groups[0].name[:3] == 'lid']], distance=.7, samples=24); shade(green, strength=.5, ground=False, hide=spray, samples=16); shade(soft, strength=.35, ground=False, samples=16)

# ---- paper: a walker's map, folded along its creases and stood up
CARD = lin(0xefe2c8); px = [-3.60, -3.42, -2.95, -2.45, -1.9, -1.6, -1.42, -.9, -.2, .5, 1.2, 1.9, 2.6, 3.2, 3.65]; paper = []
def crumple(xs, m): return [[hull(x, math.pi * j / m, .03 + .05 * ((i + j) % 2) * (0 < j < m) * (-3.5 < x < 3.3)) for j in range(m + 1)] for i, x in enumerate(xs)]
add(sweep(crumple(px, 6), closed=True, flat=True), CARD, ride, 'skin', paper); add(hard(chin(xs=[-3.70, -3.45, -2.9, -2.3, -1.4])), CARD, 'jaw', 'skin', paper)
for s, n in zip(S, 'RL'): add(hard(fin(s, .0, 1, 4)), CARD, f'fin{n}', 'skin', paper); add(hard(fluke(s, .0, 1, 4)), CARD, f'fluke{n}', 'skin', paper)
shade(paper, hide=[*flesh, *face], strength=.9, distance=.7, samples=24)
# ---- iron: the roof of something buried
iron = []; any_ = lambda c: True
def forged(o, w, cuts, col=STONE, **k): r = plate(o, cuts, **k); paint(r, col); rig.pin(r, w) if isinstance(w, str) else rig.weigh(r, w); iron.append(r)
sh = sweep(back([-3.62, -3.55, -3.35, *[mix(-3.1, 3.7, i / 13) for i in range(14)]], 9, .03), closed=True); bm = bmesh.new(); bm.from_mesh(sh.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(sh.data); bm.free()
forged(sh, ride, [*((V((x, 0, 0)), V((1, 0, 0)), any_) for x in (-2.75, -1.75, -.70, .40, 1.5, 2.5)), *((V((0, .62 * s, 0)), V((0, 1, 0)), lambda c, s=s: c.x < 1.5 and c.z > .5) for s in S)], stud=.060, gap=.42, thick=.026, low=.25)
j = chin(xs=[-3.70, -3.6, -3.35, -2.9, -2.4, -1.9, -1.35], grow=.09); bm = bmesh.new(); bm.from_mesh(j.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(j.data); bm.free(); forged(j, 'jaw', [(V((-2.6, 0, 0)), V((1, 0, 0)), any_)], stud=.05, gap=.4, thick=.018, low=.10)
for s, n in zip(S, 'RL'):
	for f, b, c, no in ((fin, f'fin{n}', V((-.9, 1.9 * s, 0)), V((.3, 1, 0))), (fluke, f'fluke{n}', V((3.95, .7 * s, 0)), V((.6, .8 * s, 0)))): o = f(s, .015, 2, 8); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); forged(o, b, [(c, no.normalized(), any_)], stud=.045, gap=.24, thick=.016, low=.06)
	add(tube([(*(EYE[s] - LOOK[s] * .16), .33), (*(EYE[s] + LOOK[s] * .02), .305)], seg=12, n=1, side=LOOK[s].cross(V((0, 0, 1))), tip=False), STONE, 'head', 'skin', iron)
shade(iron, hide=[*flesh, *face, *paper], distance=.7, samples=24)
lump = freeze('ice', [skin, *(fin(s) for s in S), *(fluke(s) for s in S)], tris=280, pad=.11, close=.10, voxel=.09, icicles=((-3.3, -.95, .3), (-2.9, -1.35, .4), (-2.2, -1.62, .34), (-1.6, -1.66, .3)))
for v in lump.data.vertices:  # clear ice down the middle, where people will be sliding
	if abs(v.co.y) < .5 and v.co.z > .3: v.co.z -= .03
paint(lump, lin(0x9fd4e6)); rig.weigh(lump, ride)
census(flesh=flesh, face=face, paper=paper, iron=iron)
for nn, o in (('flesh', flesh), ('face', face), ('paper', paper), ('iron', iron), ('ice', [lump])): join(nn, o, rig)
exec(open(os.path.join(HERE, 'hill_acts.py')).read())
export('hill')
