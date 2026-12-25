"""How the end behaves. 30 frames a second. Where a hand goes is a place, in file units, and the arm finds its own way there: (x ahead is -, y out, z up).
In the game the hands are taken over by code whenever it crawls, grabs or holds on, so that they land on real letters."""
HOSE = {s: Hose(ARM[s], (.35, .80 * s, .95)) for s in S}; PIV = (0, 0, .55)
class Act(dict):
	def put(s, f, bone, d): s.setdefault(bone, []).append((f, d))
	def at(s, f, loc=(0, 0, 0), rot=(0, 0, 0), size=1, R=None, L=None, open=0, jaw=None, needles=0., belly=1., tongue=(0, 0, 0), tip=0, lick=(0, 0, 0), **more):
		"""open: how far the top tips back, degrees; the jaw goes a third as far. needles: 0 hidden, 1 out. R, L: dict(to, face, curl, up, thumb)."""
		s.put(f, 'body', dict(loc=loc, rot=rot)); s.put(f, 'ball', D(s=size)); s.put(f, 'belly', D(s=belly)); s.put(f, 'crown', D((0, open, 0))); s.put(f, 'jaw', D((0, -open * .34 if jaw is None else jaw, 0))); s.put(f, 'fangs', D(s=(1, 1, max(.02, needles)))); s.put(f, 'lowfangs', D(s=(1, 1, max(.02, needles)))); s.put(f, 'tongue', D((0, max(0, tip) + 6 * (tongue[0] < -.15), tongue[1] * 60), (tongue[0], tongue[1], tongue[2] + (.09 if tongue[0] < -.15 else 0)))); s.put(f, 'tongue2', D((0, tip * (2.2 if tip < 0 else 1), tongue[1] * 80))); s.put(f, 'lick', D(lick)); s.put(f, 'lick2', D(tuple(q * 1.4 for q in lick)))
		for i, (n, q) in enumerate((('R', R or {}), ('L', L or {}))):
			k = S[i]; W = ARM[k][4]; t = q.get('to', (W.x, W.y * k, W.z)); t = V((t[0], t[1] * k, t[2])); fc = q.get('face', (0, 0, 0)); fc = (fc[0] * k, fc[1], fc[2] * k); u = q.get('up'); u = u and (u[0], u[1] * k, u[2]); c = q.get('curl', 0.); w = q.get('wave', 0)
			for b, d in zip((f'arm{n}', f'arn{n}', f'fore{n}', f'form{n}', f'hand{n}'), HOSE[k].solve(t, rot, loc, PIV, u, fc)): s.put(f, b, d)
			s.put(f, f'fing{n}', D((0, -62 * c + w, 0))); s.put(f, f'tip{n}', D((0, -74 * c, 0))); s.put(f, f'thumb{n}', D((0, -30 * c, 46 * c * k * q.get('thumb', 1))))
		for b, d in more.items(): s.put(f, b, d if isinstance(d, dict) else D(d))
		return s
	def done(s, *more):
		for m in more: s.update(m)
		return dict(s)
def eyes(n, shut=0, frown=0, under=0, side=0, up=0, big=1.): return {**E.lids([(0, shut, frown), (n, shut, frown)]), **E.lids([(0, under, 0), (n, under, 0)], 'cheek'), **E.gaze([(0, side, up, big), (n, side, up, big)])}
def h(x, y, z=.25, face=(0, 0, 0), curl=0., **k): return dict(to=(x, y, z), face=face, curl=curl, **k)
sn, cs = lambda u: math.sin(u * math.tau), lambda u: math.cos(u * math.tau)
every = lambda n, k, f: [(round(i * n / k), i / k) for i in range(k + 1)]

# ---- moods
# with nothing on its mind: it drums its fingers, one hand and then the other, and thinks about sentences
A = Act()
for f, u in every(150, 25, 0): d = abs(sn(u * 6)) if .08 < u < .5 else 0; e = abs(sn(u * 6)) if .58 < u < .95 else 0; A.at(f, (0, 0, .02 * sn(u * 2)), (3 * sn(u), 2 * sn(u * 2), 0), (1 + .012 * sn(u * 2), 1 + .012 * sn(u * 2), 1 - .012 * sn(u * 2)), R=h(-1.30, 1.10, .25, wave=16 * d), L=h(-1.36, 1.14, .25, wave=16 * e), open=2 + 2 * sn(u * 2), lick=(6 * sn(u * 2 - .1), 8 * sn(u * 2), 0))
rig.clip('idle', A.done(E.lids([(0, 16, 0), (40, 18, 0), (44, 62, 0), (49, 16, 0), (100, 24, 0), (104, 64, 0), (110, 12, 0), (150, 16, 0)]), E.gaze([(0, 0, 0, 1.1), (12, 24, -6, 1.1), (66, 24, -6, 1.1), (76, -24, -6, 1.1), (140, -24, -6, 1.1), (150, 0, 0, 1.1)])))
# hungry, which it is: panting, tongue over its teeth, hands that cannot keep still
A = Act()
for f, u in every(60, 20, 0): b = sn(u * 2); A.at(f, (-.10 + .03 * b, 0, .05 + .03 * b), (2 * sn(u), -5 + 1.5 * b, 3 * sn(u)), (1 + .02 * b, 1 + .02 * b, 1 - .02 * b), R=h(-1.42 - .08 * max(0, sn(u)), .92, .25 + .16 * max(0, sn(u)), (0, 14 * max(0, sn(u)), 0), .30 * max(0, -sn(u))), L=h(-1.42 - .08 * max(0, -sn(u)), .92, .25 + .16 * max(0, -sn(u)), (0, 14 * max(0, -sn(u)), 0), .30 * max(0, sn(u))), open=22 + 6 * b, needles=.55, tongue=(-.34 - .05 * b, .10, .06), tip=-16 - 5 * b, lick=(5 * sn(u), 10 * b, 0))
rig.clip('hungry', A.done(eyes(60, 6, 16, -8, 0, 0, .95)))
# asleep: it has gone over on its side like a ball that stopped rolling
A = Act()
for f, u in every(210, 14, 0): b = sn(u * 2); A.at(f, (.05, 0, -.03), (8, 9 + 2 * b, 0), (1.05 + .015 * b, 1.05 + .015 * b, .90 + .04 * b), R=h(-.80, 1.70, .20, (0, 0, -40), .35, up=(.4, .6, .3)), L=h(-1.75, .62, .20, (0, 0, 14), .15, up=(.2, 1, .1)), open=13 + 5 * b, jaw=-1, tongue=(-.36, .16, .05), tip=-14, lick=(-34, -30 + 6 * b, 0))
rig.clip('asleep', A.done(eyes(210, 50, 0, -44)))
# kind: sitting up straight, showing all its teeth, one hand to its cheek and the other waving with the fingers only
A = Act()
for f, u in every(60, 20, 0): b = abs(sn(u)); A.at(f, (.12, .03 * sn(u), .10 + .05 * b), (5 * sn(u), 9, 0), (.97, .97, 1.05 - .03 * b), R=h(-1.02, 1.30, .25 + .10 * max(0, sn(u * 2)), (0, 12 * max(0, sn(u * 2)), -24), .12), L=h(-.45, 2.0 + .08 * sn(u), 1.95, (24 + 10 * sn(u), 84, 0), .10 + .34 * max(0, sn(u * 3)), up=(.6, .8, -.9)), open=6 + 2 * sn(u), jaw=-3, lick=(12 * sn(u), 10 + 12 * b, 0))
rig.clip('kind', A.done(eyes(60, -14, -22, -34, 4, 2, 1.45)))
# loud: hands round its mouth, so that nobody misses it
A = Act()
for f, k, b in ((0, 0, 0), (8, .1, 0), (15, 1, 0), (22, .93, 1), (29, 1, 0), (36, .93, 1), (43, 1, 0), (50, .93, 1), (57, .95, 0), (68, .08, 0), (78, 0, 0)): A.at(f, (.06 * k, 0, .06 * k - .06 * (1 - k)), (0, 18 * k - 5, 0), (1 + .05 * (1 - k), 1 + .05 * (1 - k), 1 - .04 * (1 - k) + .05 * k), R=h(-1.10, 1.02, 1.05 + .25 * k, (64, 40, -34), .22 - .06 * b, up=(.4, 1, -.5)), L=h(-1.10, 1.02, 1.05 + .25 * k, (64, 40, -34), .22 - .06 * b, up=(.4, 1, -.5)), open=6 + 48 * k - 5 * b, jaw=-3 - 15 * k, needles=k * .8, tongue=(-.10 * k, 0, .10 * k), tip=14 * k + 6 * b, lick=(0, -30 * k + 12 * b, 0))
rig.clip('loud', A.done(E.lids([(0, 10, 0), (14, 48, 16), (57, 48, 16), (68, 0, 0), (78, 10, 0)]), E.lids([(0, 0, 0), (14, -36, 0), (57, -36, 0), (68, 0, 0), (78, 0, 0)], 'cheek')))
# in ice: a hand was half way to somebody
A = Act()
for f in (0, 120): A.at(f, (-.04, 0, .02), (0, 4, 0), R=h(-1.34, 1.18, .62, (0, 18, 0), .12), L=h(-1.30, 1.10, .25), open=24, jaw=-8, needles=.6)
rig.clip('frozen', A.done(E.lids([(0, -28, 8), (120, -28, 8)]), E.gaze([(0, 0, 0, .9), (30, 0, 0, .9), (34, 22, 0, .9), (58, 22, 0, .9), (63, -22, 0, .9), (92, -22, 0, .9), (97, 0, 0, .9), (120, 0, 0, .9)])))
# wet ink: it runs, and it knows it
A = Act()
for f, u in every(110, 22, 0): k = max(0, 1 - abs(u - .72) / .14) * sn(u * 11); A.at(f, (0, 0, -.05), (9 * k, -5, 8 * k), (1.07, 1.07, .86 + .015 * sn(u * 2)), R=h(-1.12, 1.28, .25, (0, 0, -20), .2), L=h(-1.12, 1.28, .25, (0, 0, -20), .2), open=1, lick=(-30 + 40 * k, -58, 0), tongue=(0, 0, 0))
rig.clip('wet', A.done(E.lids([(0, 18, -28), (64, 18, -28), (68, 60, 0), (92, 60, 0), (98, 16, -28), (110, 18, -28)]), E.gaze([(0, 0, 10, 1.15), (110, 0, 10, 1.15)])))

# ---- going: one heave for each hand. The game plays these by how far it has come
A = Act(); H1 = lambda u: (u % 1)
def pawing(q):
	"""A hand over one loop: down for the first two thirds, dragged back under it, then over and out again."""
	q %= 1
	if q < .66: v = q / .66; return h(-1.62 + 1.05 * v, .74, .25, (0, 0, 0), .55 * step(0, .12, v) * step(1, .86, v))
	v = (q - .66) / .34; e = v * v * (3 - 2 * v); return h(-.57 - 1.05 * e, .74 + .30 * math.sin(math.pi * v), .25 + .85 * math.sin(math.pi * v), (0, 34 * math.sin(math.pi * v) + 20 * v * (1 - v), 0), .55 * (1 - v) * .5 - .2 * v)
for f, u in every(60, 30, 0): b = sn(u * 2 - .10); A.at(f, (-.10 - .10 * b, .05 * sn(u + .05), .06 + .06 * max(0, b)), (4 * sn(u + .05), -6 + 6 * b, 6 * sn(u + .05)), (1 - .035 * b, 1 - .02 * b, 1 + .035 * b), R=pawing(u), L=pawing(u + .5), open=14 + 9 * b, needles=.5, tongue=(-.24, .08, .05), tip=-10 - 8 * b, lick=(8 * sn(u), -10 + 16 * sn(u * 2 - .3), 0))
rig.clip('crawl', A.done(eyes(60, 4, 14, -8)))
# at your heels: nothing funny about it now. All of its teeth, very small pupils, and it has stopped blinking
A = Act()
for f, u in every(60, 30, 0): b = sn(u * 2 - .10); t = math.sin(u * math.tau * 9) * .008; A.at(f, (-.16 - .10 * b, .05 * sn(u + .05) + t, .30 + .05 * b), (4 * sn(u + .05), -22 + 5 * b, 5 * sn(u + .05)), (1.0 - .03 * b, 1.0 - .02 * b, 1.06 + .03 * b), R=pawing(u), L=pawing(u + .5), open=48 + 6 * b, jaw=-27 - 3 * b, needles=1.25, tongue=(-.20, .0, .08), tip=10 + 9 * b, lick=(6 * sn(u), -44 + 10 * b, 0))
rig.clip('loom', A.done(eyes(60, -20, 26, 10, 0, 4, .94)))
# something has hold of it, or it has hold of something. It pulls until it shakes
A = Act()
for f, u in every(48, 24, 0): b = sn(u); t = math.sin(u * math.tau * 8); A.at(f, (.16 + .10 * b, .012 * t, .02), (1.6 * t, 10 + 5 * b, 0), (1.06 + .02 * t * .3, 1.02, .95), R=h(-1.50, .62, .92, (0, 50, 0), .7, up=(.2, 1, .6)), L=h(-1.50, .62, .78, (0, 50, 0), .7, up=(.2, 1, .6)), open=5 + 2 * t, jaw=2, needles=.2, lick=(4 * t, 16 + 6 * t, 0))
rig.clip('pull', A.done(eyes(48, 34, 32, -28)))
# somebody is creeping. A hand to where an ear would be, and not a finger moving
A = Act()
for f, u in every(120, 12, 0): A.at(f, (0, -.06, .04), (-7 + sn(u) * .8, 4, -10 + 8 * sn(u)), R=h(.02, 1.42, 1.50, (18, 78, 0), .30, up=(.7, 1, -.7), thumb=.3), L=h(-1.30, 1.02, .25), open=0, lick=(0, 24 + 3 * sn(u * 6), 0))
rig.clip('listen', A.done(E.lids([(0, 8, 0), (120, 8, 0)]), E.lids([(0, -12, 0), (120, -12, 0)], 'cheek'), E.gaze([(0, -26, 2, .8), (40, -26, 2, .8), (46, 26, 2, .8), (96, 26, 2, .8), (102, -26, 2, .8), (120, -26, 2, .8)])))

# ---- things it does once. The acts every body has are laid over a mood, so arms are left to turn from wherever they are
still = lambda n, *ks: [(0, {}), *ks, (n, {})]
rig.clip('notice', {'body': still(40, (5, D((0, 5, 0), (.05, 0, -.03))), (11, D((0, 3, 0), (-.03, 0, .12))), (30, D((0, 3, 0), (-.03, 0, .10)))), 'ball': still(40, (5, D(s=(1.05, 1.05, .90))), (11, D(s=(.95, .95, 1.09))), (17, D(s=1))), 'crown': still(40, (11, D((0, -8, 0))), (30, D((0, -6, 0)))), 'lick': still(40, (5, D((0, 20, 0))), (11, D((0, -30, 0), s=(1, 1, 1.3))), (17, D((0, 8, 0))), (30, D((0, 0, 0)))), 'lick2': still(40, (6, D((0, 30, 0))), (13, D((0, -60, 0))), (20, D((0, -20, 0)))), **both('fing', still(40, (10, D((0, 26, 0))), (30, D((0, 20, 0))))), **E.lids([(0, 0, 0), (4, 44, 0), (9, -40, 0), (30, -34, 0), (40, 0, 0)]), **E.gaze([(0, 0, 0, 1), (9, 0, 0, .6), (30, 0, 0, .7), (40, 0, 0, 1)])})
rig.clip('become', {'ball': still(20, (4, D(s=(1.10, 1.10, .80))), (9, D(s=(.92, .92, 1.12))), (14, D(s=(1.03, 1.03, .96)))), 'body': still(20, (4, D(l=(0, 0, -.04))), (9, D(l=(0, 0, .12)))), 'lick': still(20, (4, D((0, 26, 0))), (10, D((0, -34, 0)))), 'lick2': still(20, (5, D((0, 30, 0))), (12, D((0, -50, 0)))), **E.lids([(0, 0, 0), (3, 56, 0), (6, 56, 0), (10, -34, 0), (20, 0, 0)]), **both('fing', still(20, (5, D((0, -30, 0))), (10, D((0, 30, 0)))))})
rig.clip('met', {'body': still(30, (6, D((0, -4, 0), (0, 0, -.05))), (20, D((0, -3, 0), (0, 0, -.04)))), 'ball': still(30, (6, D(s=(1.06, 1.06, .84))), (20, D(s=(1.05, 1.05, .88)))), 'lick': still(30, (6, D((0, 60, 0))), (20, D((0, 50, 0)))), 'crown': still(30, (8, D((0, 6, 0)))), **E.gaze([(0, 0, 0, 1), (6, -20, 20, 1), (15, 20, 24, 1), (22, 30, 14, 1), (30, 0, 0, 1)])})
rig.clip('strain', {'body': still(45, (6, D((0, 9, 0), (.12, 0, 0))), *((9 + i * 3, D((1.5 * (-1) ** i, 9, 0), (.13, .012 * (-1) ** i, 0))) for i in range(10))), 'ball': still(45, (7, D(s=(1.06, 1.02, .95))), (38, D(s=(1.06, 1.02, .95)))), 'crown': still(45, (7, D((0, -10, 0))), (38, D((0, -10, 0)))), 'lick': still(45, *((8 + i * 4, D((0, 20 * (-1) ** i, 0))) for i in range(8))), **both('fing', still(45, (6, D((0, -46, 0))), (39, D((0, -46, 0))))), **both('tip', still(45, (6, D((0, -46, 0))), (39, D((0, -46, 0))))), **E.lids([(0, 0, 0), (6, 28, 26), (38, 28, 26), (45, 0, 0)]), **E.lids([(0, 0, 0), (6, -26, 0), (38, -26, 0), (45, 0, 0)], 'cheek')})
rig.clip('eat', {'body': still(46, (9, D((0, 10, 0), (.14, 0, .05))), (15, D((0, -16, 0), (-.40, 0, .06))), (20, D((0, -6, 0), (-.24, 0, -.02))), (32, D((0, 3, 0), (-.05, 0, .02)))), 'crown': still(46, (9, D((0, 30, 0))), (14, D((0, 48, 0))), (18, D((0, -22, 0))), (22, D((0, -8, 0))), (25, D((0, -22, 0))), (29, D((0, -8, 0))), (32, D((0, -20, 0)))), 'jaw': still(46, (9, D((0, -10, 0))), (14, D((0, -14, 0))), (18, D((0, 6, 0))), (32, D((0, 6, 0)))), 'fangs': still(46, (9, D(s=(1, 1, 2))), (16, D(s=(1, 1, 2)))), 'ball': still(46, (18, D(s=(1.06, 1.06, .93))), (26, D(s=(1.04, 1.04, .96)))), 'belly': still(46, (31, {}), (36, D(s=(1.13, 1.13, 1.08)))), 'lick': still(46, (9, D((0, -30, 0))), (18, D((0, 40, 0))), (26, D((0, -10, 0)))), **E.lids([(0, 0, 0), (9, -14, 20), (16, 30, 20), (32, 42, 0), (38, 50, 0), (46, 0, 0)])})
gulp = [(0, {}), (5, D((0, 10, 0))), (9, D((0, -16, 0))), (14, D((0, -14, 0))), (30, D((0, -14, 0))), (34, D((0, 10, 0))), (39, D((0, -8, 0))), (48, {})]
rig.clip('swallow', {'crown': gulp, 'jaw': [(0, {}), (9, D((0, 6, 0))), (30, D((0, 6, 0))), (48, {})], 'ball': still(48, (9, D(s=(.96, .96, 1.05))), (14, D(s=(1.06, 1.06, .96))), (20, D(s=(1.10, 1.10, .92))), (28, D(s=(1.03, 1.03, .98))), (34, D(s=(.97, .97, 1.05)))), 'belly': still(48, (10, {}), (16, D(s=(1.16, 1.20, 1.06))), (24, D(s=(1.05, 1.08, 1.02))), (28, D(s=(1.12, 1.14, 1.05)))), 'body': still(48, (9, D((0, 9, 0))), (18, D((0, -2, 0))), (34, D((0, 6, 0), (0, 0, .05)))), 'tongue': still(48, (33, {}), (38, D((0, -8, 30), (-.34, -.06, .10))), (42, D((0, -8, -20), (-.30, .06, .10)))), 'lick': still(48, (10, D((0, -24, 0))), (18, D((0, 20, 0))), (34, D((0, -34, 0))), (39, D((0, 16, 0)))), **E.lids([(0, 0, 0), (9, 40, 0), (18, 52, 0), (28, 44, 0), (34, -20, 0), (40, 20, 0), (48, 0, 0)])})
rig.clip('wake', {'body': still(28, (3, D(l=(0, 0, -.03))), (9, D(l=(.06, 0, .30))), (14, D(l=(.04, 0, -.02)))), 'ball': still(28, (4, D(s=(1.08, 1.08, .86))), (9, D(s=(.93, .93, 1.12))), (15, D(s=(1.05, 1.05, .94)))), 'crown': still(28, (8, D((0, 26, 0))), (17, D((0, 4, 0)))), 'lick': still(28, (9, D((0, -50, 0), s=(1, 1, 1.3))), (16, D((0, 20, 0)))), **E.lids([(0, 0, 0), (5, -50, 0), (22, -40, 0), (28, 0, 0)]), **E.gaze([(0, 0, 0, 1), (6, 0, 0, .5), (12, 24, 0, .5), (18, 24, 0, .5), (22, -24, 0, .6), (28, 0, 0, 1)])})
rig.clip('leave', {'body': still(24, (5, D((0, -6, 0), (0, 0, -.04))), (12, D((0, 12, 0), (.1, 0, .10)))), 'ball': still(24, (5, D(s=(1.08, 1.08, .86))), (12, D(s=(.94, .94, 1.08))))})
rig.clip('cheer', {'body': still(46, *(q for i in range(3) for q in ((i * 14 + 3, D(l=(0, 0, -.03))), (i * 14 + 8, D((8 * (-1) ** i, 4, 0), (0, 0, .26))), (i * 14 + 13, {})))), 'ball': still(46, *(q for i in range(3) for q in ((i * 14 + 3, D(s=(1.08, 1.08, .87))), (i * 14 + 8, D(s=(.95, .95, 1.07))), (i * 14 + 13, D(s=(1.04, 1.04, .95)))))), 'crown': still(46, (8, D((0, 26, 0))), (38, D((0, 22, 0)))), 'lick': still(46, *((5 + i * 5, D((20 * (-1) ** i, 0, 0))) for i in range(8))), **E.lids([(0, 0, 0), (6, 30, -20), (38, 30, -20), (46, 0, 0)]), **E.lids([(0, 0, 0), (6, -46, 0), (38, -46, 0), (46, 0, 0)], 'cheek')})
# the two that need the whole of it: played instead of a mood, not on top of one
A = Act(); reel = lambda f, a, r, y, o, hr, hl, lk, sz=1: A.at(f, a, r, sz, R=hr, L=hl, open=o, lick=(lk, lk, 0), needles=.4)
reel(0, (0, 0, 0), (0, 0, 0), 0, 14, h(-1.4, .95), h(-1.4, .95), 0); reel(3, (.18, 0, .10), (0, 26, 0), 0, 30, h(-1.2, 1.3, .9, (0, 40, 0)), h(-1.2, 1.3, 1.1, (0, 40, 0)), -40, (.9, 1.06, 1.06)); reel(9, (.34, .12, .16), (-20, 30, 20), 0, 34, h(-.5, 1.7, 1.9, (0, 80, 0)), h(-.7, 1.6, 1.5, (0, 80, 0)), 30, (1.0, 1.0, 1.02)); reel(16, (.30, -.16, .04), (22, 14, -26), 0, 20, h(-.3, 1.7, 1.3, (0, 60, 0)), h(-.5, 1.7, 2.0, (0, 80, 0)), -30, (1.06, 1.06, .93)); reel(24, (.24, .10, .05), (-15, 16, 16), 0, 16, h(-.7, 1.6, 1.6, (0, 70, 0)), h(-.6, 1.6, .8, (0, 40, 0)), 24); reel(32, (.16, -.05, .0), (9, 8, -8), 0, 8, h(-.9, 1.5, .5, (0, 20, 0)), h(-.95, 1.45, .4, (0, 10, 0)), -14, (1.05, 1.05, .94)); reel(42, (.05, 0, 0), (-3, 2, 3), 0, 10, h(-1.3, 1.1), h(-1.3, 1.1), 6); reel(50, (0, 0, 0), (0, 0, 0), 0, 14, h(-1.4, .95), h(-1.4, .95), 0)
rig.clip('stagger', A.done(E.lids([(0, 0, 0), (3, -40, 0), (10, -20, 0), (16, 10, 0), (30, 34, -14), (42, 40, 0), (50, 6, 14)]), {k: v for n, sg in (('R', 1), ('L', -1)) for k, v in E.gaze([(f, 26 * math.sin(f * .45 + sg) * (1 - f / 50), 20 * math.cos(f * .45 + sg) * (1 - f / 50), .7) for f in range(0, 51, 3)]).items() if k.endswith(n)}))
# it has won: a last swallow, a wipe of the mouth, and then it puts its hands away and closes its eyes, and is only a full stop
A = Act()
for f, k in ((0, dict(loc=(-.2, 0, .12), rot=(0, -12, 0), R=h(-1.5, .8), L=h(-1.5, .8), open=60, jaw=-14, needles=1.2)), (7, dict(loc=(-.34, 0, .02), rot=(0, -16, 0), R=h(-1.5, .7, .3, curl=.6), L=h(-1.5, .7, .3, curl=.6), open=0, jaw=4, size=(1.08, 1.08, .92))), (16, dict(loc=(0, 0, .10), rot=(0, 12, 0), R=h(-1.3, 1.0), L=h(-1.3, 1.0), open=-3, jaw=3, belly=(1.16, 1.2, 1.05), size=(.97, .97, 1.05))), (26, dict(loc=(0, 0, .02), rot=(0, 2, 0), R=h(-1.3, 1.0), L=h(-1.3, 1.0), open=0, belly=(1.12, 1.14, 1.04), size=(1.04, 1.04, .97))), (38, dict(loc=(0, 0, .02), rot=(0, 2, 8), R=h(-1.24, .34, .80, (40, 20, 60), .35, up=(.1, 1, .2)), L=h(-1.2, 1.1), open=0)), (50, dict(loc=(0, 0, .02), rot=(0, 2, -8), R=h(-1.16, .80, .84, (40, 20, 40), .35, up=(.1, 1, .2)), L=h(-1.2, 1.1), open=5, jaw=-3, tongue=(-.2, .1, .1))), (58, dict(loc=(0, 0, .06), rot=(0, 3, 0), R=h(-1.0, 1.3, .5), L=h(-1.0, 1.3, .5), open=9, size=(.98, .98, 1.03))), (64, dict(loc=(0, 0, .03), rot=(0, 0, 0), R=h(-.7, 1.5, .4), L=h(-.7, 1.5, .4), open=0)), (84, dict(loc=(0, 0, 0), R=h(.95, .50, .50, (0, -60, 40), .8, up=(.6, .7, -.6)), L=h(.95, .50, .50, (0, -60, 40), .8, up=(.6, .7, -.6)), open=-2, jaw=2, size=(1.01, 1.01, .99))), (110, dict(loc=(0, 0, 0), R=h(1.0, .40, .50, (0, -60, 40), .9, up=(.6, .6, -.7)), L=h(1.0, .40, .50, (0, -60, 40), .9, up=(.6, .6, -.7)), open=-2, jaw=2, lick=(0, 60, 0)))): A.at(f, **k)
rig.clip('win', A.done(E.lids([(0, -20, 26), (7, 30, 26), (16, 50, 0), (26, 40, 0), (40, 24, -10), (64, 20, -10), (84, 40, 0), (100, 58, 0), (110, 58, 0)]), E.lids([(0, 0, 0), (84, 0, 0), (100, -46, 0), (110, -46, 0)], 'cheek'), E.gaze([(0, 0, 0, .5), (16, 0, 0, 1), (40, 20, -4, 1.2), (60, 0, 0, 1.2), (110, 0, 0, 1.2)])))
