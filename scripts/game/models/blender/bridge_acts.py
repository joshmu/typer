"""How the bridge behaves. Everything is one curve: `hump` lifts or drops the whole back, `dip` bends only the middle, which is the smile, and `gape` opens the mouth.
Its feet never move."""
cosA = lambda x: math.cos(math.pi * x / (2 * LONG)); cosB = lambda x: math.cos(math.pi * x / (2 * MW + .5)) if abs(x) < MW + .25 else 0. if abs(x) >= MW + .25 else 0.
def B_(x): return .5 + .5 * math.cos(math.pi * x / 1.9) if abs(x) < 1.9 else 0.
def span(ks, bump=None):
	"""keys: (frame, hump, dip, gape[, lean]). `bump(i, frame)` adds height to one stretch of boards, for rattling."""
	out = {}
	for k in ks:
		f, h, d, g = k[:4]; z = lambda x: h * cosA(x) + d * B_(x); tilt = lambda x: -math.degrees(math.atan((z(x + .05) - z(x - .05)) / .1))
		for i, x in enumerate(DX): out.setdefault(f'd{i}', []).append((f, D((0, tilt(x), 0), (0, 0, z(x) + (bump(i, f) if bump else 0)))))
		for i, x in enumerate(LX): out.setdefault(f'l{i}', []).append((f, D((0, tilt(x), 0), (0, 0, z(x) - g * math.cos(math.pi * x / (2 * MW))))))
		for q, (x, y) in LEG.items(): out.setdefault(f'leg{q}', []).append((f, D(s=(1, 1, max(.2, 1 + z(x) / (under(x) - .02))))))
	return out
def brows(ks): return {f'brow{n}': [(f, D((0, a * s, 0), (0, 0, u))) for f, u, a in ks] for s, n in zip(S, 'RL')}  # keys: (frame, up, frown)
IN = D(l=(0, .62, .10), s=(.7, .5, .3))
lampw = lambda n, a: {'lamp': [(0, D((a, a, 0))), (n // 2, D((-a, -a, 0))), (n, D((a, a, 0)))]}
rig.clip('idle', {**hold(160, tongue=IN), **span([(0, 0, 0, -.03), (74, -.035, -.01, .01), (160, 0, 0, -.03)]), **lampw(160, 6), **brows([(0, 0, 0), (52, .01, 2), (58, .05, -6), (92, .05, -6), (100, 0, 0), (160, 0, 0)]), **E.gaze([(0, -4, 2, 1), (54, -4, 2, 1), (59, -28, 2, 1), (92, -28, 2, 1), (98, 18, 4, 1), (140, 18, 4, 1), (147, -4, 2, 1), (160, -4, 2, 1)]), **E.lids([(0, 4, -4), (52, 8, -4), (56, 58, 0), (61, 2, -8), (92, 4, -8), (96, 58, 0), (101, 8, -4), (160, 4, -4)])})
# hungry: the middle goes up, the lip goes down, and it chews on nothing
rig.clip('hungry', {**span([(0, .10, .14, .26), (14, .12, .17, .32), (24, .02, .02, -.16), (30, .04, .03, -.12), (44, .10, .15, .30), (54, .02, .02, -.16), (60, .04, .04, -.10), (74, .10, .14, .26)]), 'tongue': [(0, D((0, 0, 14))), (24, D((0, 0, -10), (.10, 0, -.02))), (50, D((0, 0, 12), (-.5, 0, 0))), (74, D((0, 0, 14)))], **lampw(74, 9), **brows([(0, -.06, 20), (74, -.06, 20)]), **E.lids([(0, 6, 26), (74, 6, 26)]), **E.lids([(0, -14, 12), (74, -14, 12)], 'cheek'), **E.gaze([(0, -14, -10, .80), (74, -14, -10, .80)])})
# asleep: its back has gone, the way an old horse's does. The lip blows out as it breathes
rig.clip('asleep', {**hold(220, tongue=IN), **span([(0, -.40, -.12, -.16), (92, -.30, -.10, -.14), (110, -.30, -.10, -.02), (124, -.32, -.10, .06), (138, -.35, -.11, -.05), (150, -.37, -.11, .03), (172, -.39, -.12, -.16), (220, -.40, -.12, -.16)]), **lampw(220, 2), **brows([(0, -.05, -8), (92, -.02, -8), (220, -.05, -8)]), **E.lids([(0, 28, 0), (220, 28, 0)]), **E.lids([(0, -46, 0), (220, -46, 0)], 'cheek')})
# kind: the whole arch turns over into a smile, and it rocks whoever is on it
rig.clip('kind', {**hold(100, tongue=IN), **span([(0, .12, -.62, .05), (25, .17, -.54, .12), (50, .12, -.62, .05), (75, .17, -.54, .12), (100, .12, -.62, .05)]), **lampw(100, 16), **brows([(0, .07, -12), (56, .07, -12), (62, .02, -6), (84, .02, -6), (90, .07, -12), (100, .07, -12)]), **E.lids([(0, -12, -16), (56, -12, -16), (61, 20, 0), (84, 20, 0), (90, -12, -16), (100, -12, -16)]), **E.lids([(0, -30, -6), (56, -30, -6), (61, -58, 0), (84, -58, 0), (90, -30, -6), (100, -30, -6)], 'cheek'), **E.gaze([(0, 0, 0, 1.2), (100, 0, 0, 1.2)])})
# loud: every board jumps, one after another, like a stick along a fence
clat = lambda i, f: .13 * max(0, math.sin(math.tau * (f / 12 - i / 3.5)))
rig.clip('loud', {**hold(72, tongue=IN), **span([(f, .16 + .03 * (f // 6 % 2), .10, .34 + .06 * (f // 6 % 2)) if 6 <= f <= 50 else (f, -.03, 0, -.12) for f in [0, *range(6, 52, 2), 58, 72]], lambda i, f: clat(i, f) if 6 <= f <= 50 else 0.), 'lamp': [(0, {}), *((8 + i * 6, D((34 * (-1) ** i, 34 * (-1) ** i, 0))) for i in range(8)), (72, {})], **brows([(0, 0, 0), (8, .09, -10), (50, .09, -10), (60, 0, 0), (72, 0, 0)]), **E.lids([(0, 6, 0), (8, 56, 0), (50, 54, 0), (60, -6, 0), (72, 6, 0)]), **E.lids([(0, 0, 0), (8, -36, 0), (50, -36, 0), (60, 0, 0), (72, 0, 0)], 'cheek')})
rig.clip('frozen', {**hold(120, tongue=IN, lamp=D((20, 20, 0))), **span([(0, .05, .02, .02), (120, .05, .02, .02)]), **brows([(0, .06, -10), (120, .06, -10)]), **E.lids([(0, -28, -8), (120, -28, -8)]), **E.lids([(0, 6, 0), (120, 6, 0)], 'cheek'), **E.gaze([(0, 0, 0, .9), (34, 0, 0, .9), (39, 18, 0, .9), (64, 18, 0, .9), (69, -18, 0, .9), (96, -18, 0, .9), (101, 0, 0, .9), (120, 0, 0, .9)])})
# wet: swollen, heavy, sorry
rig.clip('wet', {**hold(120, tongue=IN), **span([(0, -.17, -.05, -.12), (60, -.20, -.06, -.10), (120, -.17, -.05, -.12)]), **lampw(120, 3), **brows([(0, -.05, -16), (120, -.05, -16)]), **E.lids([(0, 16, -24), (120, 16, -24)]), **E.gaze([(0, 0, 12, 1.05), (50, 0, 12, 1.05), (56, -14, -8, 1.05), (104, -14, -8, 1.05), (110, 0, 12, 1.05), (120, 0, 12, 1.05)])})
# ---- things it does once
Z3 = lambda f: (f, 0, 0, 0)
rig.clip('notice', {**span([Z3(0), (5, -.09, 0, -.04), (11, .13, .04, .14), (18, .02, 0, .02), (31, .04, .01, .04), Z3(42)]), **brows([(0, 0, 0), (5, -.04, 0), (11, .10, -10), (31, .08, -8), (42, 0, 0)]), 'lamp': [(0, {}), (11, D((24, 24, 0))), (18, D((-16, -16, 0))), (26, D((8, 8, 0))), (42, {})], 'nose': [(0, {}), (11, D(l=(0, 0, .05))), (42, {})], **E.lids([(0, 0, 0), (5, 40, 0), (11, -28, 0), (31, -22, 0), (42, 0, 0)]), **E.gaze([(0, 0, 0, 1), (6, 0, 0, 1), (12, -22, 0, .82), (31, -22, 0, .88), (42, 0, 0, 1)])})
rig.clip('become', {**span([Z3(0), (4, -.24, -.06, -.04), (9, .19, .06, .12), (14, -.07, -.02, 0), (21, 0, 0, 0)]), **brows([(0, 0, 0), (4, -.05, 0), (10, .10, 0), (21, 0, 0)]), **E.lids([(0, 0, 0), (3, 40, 0), (6, 40, 0), (11, -26, 0), (21, 0, 0)]), 'lamp': [(0, {}), (10, D((30, 30, 0))), (21, {})]})
# somebody is crossing: the weight goes over it like a mouse under a carpet, and its eyes go with it
def walk(i, f): c = mix(-2.9, 2.9, f / 30); return -.15 * math.exp(-((DX[i] - c) / .75) ** 2) * (0 if f in (0, 30) else 1)
rig.clip('met', {**span([(f, -.05 * math.sin(math.pi * f / 30), 0, .05 * math.sin(math.pi * f / 30)) for f in range(0, 31, 3)], walk), **brows([(0, 0, 0), (6, .05, -10), (24, .05, -10), (30, 0, 0)]), **E.lids([(0, 0, 0), (5, -20, 0), (14, 10, 0), (17, 10, 0), (22, -20, 0), (30, 0, 0)]), **E.gaze([(0, 0, 0, 1), (5, -26, 16, 1), (15, 0, 24, 1), (25, 26, 16, 1), (30, 0, 0, 1)])})
# holding: something it was never built for is standing on it
rig.clip('strain', {**span([Z3(0), (6, -.46, -.10, -.08), *((9 + i * 3, -.48 + .03 * (i % 2), -.10 - .02 * (i % 2), -.08) for i in range(10)), (40, -.30, -.06, .02), (45, 0, 0, 0)], lambda i, f: .02 * math.sin(f * 2.1 + i * 2) if 6 <= f <= 38 else 0.), **brows([(0, 0, 0), (6, -.05, 20), *((9 + i * 3, -.05 + .015 * (i % 2), 20) for i in range(10)), (45, 0, 0)]), **E.lids([(0, 0, 0), (6, 24, 28), (38, 24, 28), (45, 0, 0)]), **E.lids([(0, 0, 0), (6, -26, 8), (38, -26, 8), (45, 0, 0)], 'cheek'), 'lamp': [(0, {}), *((7 + i * 4, D((9 * (-1) ** i, 9 * (-1) ** i, 0))) for i in range(8)), (45, {})]})
rig.clip('eat', {**span([Z3(0), (10, .22, .22, .34), (15, .22, .22, .36), (18, -.20, -.12, -.10), (23, .02, .02, .08), (27, -.06, -.02, -.10), (31, .02, .02, .06), (35, -.03, 0, -.08), Z3(46)]), **brows([(0, 0, 0), (10, .06, 12), (18, -.04, 0), (32, -.02, 0), (46, 0, 0)]), **E.lids([(0, 0, 0), (10, -18, 20), (18, 34, 0), (32, 30, 0), (46, 0, 0)]), **E.lids([(0, 0, 0), (18, -40, 0), (32, -36, 0), (46, 0, 0)], 'cheek'), 'lamp': [(0, {}), (10, D((20, 20, 0))), (18, D((-30, -30, 0))), (28, D((12, 12, 0))), (46, {})]})
rig.clip('wake', {**span([Z3(0), (4, -.10, 0, -.04), (10, .34, .08, .22), (16, -.10, -.03, -.04), (22, .04, 0, .02), Z3(29)], lambda i, f: .10 * math.sin(i * 2.4) if f == 10 else 0.), **brows([(0, 0, 0), (9, .12, -8), (20, .06, 0), (29, 0, 0)]), **E.lids([(0, 0, 0), (6, -34, 0), (20, -30, 0), (29, 0, 0)]), **E.gaze([(0, 0, 0, 1), (7, 0, 0, .72), (13, 20, 0, .72), (20, -20, 0, .72), (29, 0, 0, 1)]), 'lamp': [(0, {}), (10, D((44, 44, 0))), (17, D((-30, -30, 0))), (29, {})]})
# it goes: a crack in the middle, both halves down, and then there is nothing there
def fall(f, k):
	out = {}
	for i, x in enumerate(DX): far = 1 - abs(x) / LONG; z = -k * (dk(x) - .10) * (1 if abs(x) > .1 else 1.0); out[f'd{i}'] = [(f, D((0, -k * 24 * (1 if x > .1 else -1 if x < -.1 else 0), k * 9 * math.sin(i * 2.2)), (0, 0, z)))]
	for i, x in enumerate(LX): out[f'l{i}'] = [(f, D((0, k * 20 * math.sin(i * 1.7), k * 16 * math.sin(i * 2.9)), (0, 0, -k * (lipz(x) - .10))))]
	for q, (x, y) in LEG.items(): out[f'leg{q}'] = [(f, D((-k * 60 * math.copysign(1, y), 0, 0), s=(1, 1, 1 - .5 * k)))]
	return out
a = span([Z3(0), (4, -.30, -.16, -.05)]); b, c = fall(11, 1), fall(24, 1)
rig.clip('leave', {**{k: [*a.get(k, [(0, {})]), *b[k], *c[k]] for k in b}, 'body': [(0, {}), (12, {}), (20, D(s=(.8, .02, .05))), (24, D(s=(.8, .02, .02)))], **brows([(0, 0, 0), (4, .12, -10), (24, .12, -10)]), **E.lids([(0, 0, 0), (4, -34, 0), (24, -34, 0)]), **E.gaze([(0, 0, 0, 1), (4, 0, -10, .7), (24, 0, -10, .7)])})
rig.clip('cheer', {**span([Z3(0)] + [q for i in range(3) for q in ((i * 14 + 3, -.18, -.10, -.04), (i * 14 + 8, .22 * (1 - i * .2), .05, .16), (i * 14 + 13, 0, 0, 0))] + [Z3(46)], lambda i, f: .06 * math.sin(i * 2.4 + f)), **brows([(0, 0, 0), (6, .08, -8), (38, .08, -8), (46, 0, 0)]), 'lamp': [(0, {}), *((6 + i * 7, D((40 * (-1) ** i, 40 * (-1) ** i, 0))) for i in range(5)), (46, {})], **E.lids([(0, 0, 0), (6, 24, 0), (38, 24, 0), (46, 0, 0)]), **E.lids([(0, 0, 0), (6, -56, 0), (38, -56, 0), (46, 0, 0)], 'cheek')})
