"""Shared clay, paint, bones and motion for every creature. Blender space: forward is -X, up is +Z, the camera's side is -Y.
On export that becomes three.js space: forward -X, up +Y, camera's side +Z.
A creature leaves here as four skins on one skeleton: flesh, paper, iron and ice, plus a face that all of them wear.
Vertex colour: rgb is plain paint, alpha is baked shade. `_KIND` is (what it is made of, how loose it hangs, edge), see KIND."""
import bpy, bmesh, math, random, os, sys, time
from mathutils import Vector as V, Matrix as M, Quaternion as Q, Euler, noise, kdtree
HERE = os.path.dirname(os.path.abspath(__file__)); T0 = time.time()

def lin(hexa):
	"""sRGB hex to the linear colour that vertex colours are stored in."""
	f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
	return V([f((hexa >> s & 255) / 255) for s in (16, 8, 0)])
clamp = lambda x, a=0., b=1.: max(a, min(b, x))
def step(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
mix = lambda a, b, t: a + (b - a) * t

def fresh():
	bpy.ops.wm.read_factory_settings(use_empty=True)
	bpy.context.scene.render.fps = 30; noise.seed_set(4)  # or the wobble in hard edges is seeded by the clock, and no two builds agree

def obj(name, bm):
	me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
	o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
	for p in me.polygons: p.use_smooth = True
	return o
def only(o):
	bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply(o):
	only(o); bpy.ops.object.convert(target='MESH'); return o
def modify(o, kind, **k):
	m = o.modifiers.new(kind, kind)
	for a, b in k.items(): setattr(m, a, b)
	return apply(o)

# ---- shapes
def ball(c, r, rot=(0, 0, 0), seg=20, rings=14):
	bm = bmesh.new(); r = V((r, r, r)) if isinstance(r, (int, float)) else V(r)
	bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
	bmesh.ops.transform(bm, matrix=M.LocRotScale(V(c), Euler([math.radians(a) for a in rot]), r), verts=bm.verts); return obj('ball', bm)
def spline(pts, n):
	"""Catmull-Rom through points of any width (position and radii together)."""
	p = [V(pts[0]) * 2 - V(pts[1])] + [V(q) for q in pts] + [V(pts[-1]) * 2 - V(pts[-2])]; out = []
	for i in range(1, len(p) - 2):
		for j in range(n):
			t = j / n; a, b, c, d = p[i - 1:i + 3]
			out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
	return out + [p[-2]]
def tube(pts, seg=16, n=5, side=(0, 1, 0), power=1., tip=True):
	"""A limb through (x, y, z, half width, half height) points with rounded ends. `side` is the width direction."""
	q = spline([list(p) if len(p) == 5 else list(p) + [p[3]] for p in pts], n); q = [(V(p[:3]), max(p[3], .002), max(p[4], .002)) for p in q]; rings = []
	def dirn(i): return (q[min(i + 1, len(q) - 1)][0] - q[max(i - 1, 0)][0]).normalized()
	if tip:
		for k in (.94, .7, .35): rings.append((q[0][0] - dirn(0) * min(q[0][1:]) * k, *(r * math.sqrt(1 - k * k) for r in q[0][1:]), dirn(0)))
	rings += [(*p, dirn(i)) for i, p in enumerate(q)]
	if tip:
		for k in (.35, .7, .94): rings.append((q[-1][0] + dirn(len(q) - 1) * min(q[-1][1:]) * k, *(r * math.sqrt(1 - k * k) for r in q[-1][1:]), dirn(len(q) - 1)))
	bm = bmesh.new(); loops = []; sq = lambda c: math.copysign(abs(c) ** power, c)
	for c, w, h, d in rings:
		s = V(side); s = (s - d * s.dot(d)).normalized(); u = d.cross(s)
		loops.append([bm.verts.new(c + s * (w * sq(math.cos(a))) + u * (h * sq(math.sin(a)))) for a in (math.tau * i / seg for i in range(seg))])
	for a, b in zip(loops, loops[1:]):
		for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
	bm.faces.new(loops[0][::-1]); bm.faces.new(loops[-1]); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); return obj('tube', bm)
def lock(base, tip, w, flat=.5, up=(0, 0, 1), bend=.2, seg=6, rows=4):
	"""One lock of fur: a flattened leaf from `base` to `tip`, bowing away from `up`. Closed, with a real point."""
	base, tip = V(base), V(tip); d = tip - base; L = d.length; d.normalize(); u = V(up); u = (u - d * u.dot(d)).normalized(); s = d.cross(u); bm = bmesh.new(); loops = []
	for j in range(rows):
		t = j / rows; r = w * (math.sin(min(1, (t + .22) * 1.5) * math.pi * .5) * (1 - t ** 1.7)); c = base + d * (L * t) + u * (math.sin(t * math.pi) * bend * L)
		loops.append([bm.verts.new(c + s * (r * math.cos(a)) + u * (r * flat * math.sin(a))) for a in (math.tau * i / seg for i in range(seg))])
	for a, b in zip(loops, loops[1:]):
		for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
	e = bm.verts.new(tip); f = bm.verts.new(base - d * w * .3)
	for i in range(seg): bm.faces.new((loops[-1][i], loops[-1][(i + 1) % seg], e)); bm.faces.new((loops[0][(i + 1) % seg], loops[0][i], f))
	return obj('lock', bm)
def cup(c, r, thick=.06, seg=14, rings=6, more=0.):
	"""Half a hollow ball, opening towards -Z: an eyelid. `more` lowers the rim below the middle."""
	bm = bmesh.new(); prof = [(r * math.sin(a), r * math.cos(a)) for a in (i / rings * (math.pi / 2 + more) for i in range(1, rings + 1))]; ri = r * (1 - thick)
	prof += [(ri * math.sin(a), ri * math.cos(a)) for a in ((math.pi / 2 + more), (math.pi / 4))]; c = V(c)
	top = bm.verts.new(c + V((0, 0, r))); bot = bm.verts.new(c + V((0, 0, ri))); loops = [[bm.verts.new(c + V((x * math.cos(a), x * math.sin(a), z))) for a in (math.tau * i / seg for i in range(seg))] for x, z in prof]
	for a, b in zip(loops, loops[1:]):
		for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
	for i in range(seg): bm.faces.new((loops[0][i], loops[0][(i + 1) % seg], top)); bm.faces.new((loops[-1][i], loops[-1][(i + 1) % seg], bot))
	return obj('cup', bm)

# ---- clay
def clay(name, parts, voxel=.02, fillet=8, tris=3000, soft=0, carve=(), keep=None, even=False, swell=0., close=0., copy=False, relax=2):
	"""Join closed shapes into one skin with rounded creases (signed distance grids), then spend `tris` where the shape needs them.
	`even` keeps both sides alike, `swell` fattens it, `close` fills gaps narrower than twice that, `copy` leaves the parts for another use."""
	ng = bpy.data.node_groups.new(name, 'GeometryNodeTree'); ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N = ng.nodes; L = ng.links
	def grid(o):
		i = N.new('GeometryNodeObjectInfo'); i.inputs['Object'].default_value = o; g = N.new('GeometryNodeMeshToSDFGrid'); g.inputs['Voxel Size'].default_value = voxel; g.inputs['Band Width'].default_value = max(5, int((swell + close) / voxel) + 4)
		L.new(i.outputs['Geometry'], g.inputs['Mesh']); return g.outputs[0]
	def join(op, first, rest):
		b = N.new('GeometryNodeSDFGridBoolean'); b.operation = op
		if first: L.new(first, b.inputs['Grid 1'])
		for r in rest: L.new(r, b.inputs['Grid 2'])
		return b.outputs[0]
	gs = [grid(o) for o in parts]; g = join('UNION', None, gs) if len(gs) > 1 else gs[0]
	if fillet: f = N.new('GeometryNodeSDFGridFillet'); f.inputs['Iterations'].default_value = fillet; L.new(g, f.inputs[0]); g = f.outputs[0]
	for d in ((close + swell, -close) if close else (swell,) if swell else ()): f = N.new('GeometryNodeSDFGridOffset'); f.inputs['Distance'].default_value = d; L.new(g, f.inputs[0]); g = f.outputs[0]
	if carve: g = join('DIFFERENCE', g, [grid(o) for o in carve])
	if soft: f = N.new('GeometryNodeSDFGridLaplacian'); f.inputs['Iterations'].default_value = soft; L.new(g, f.inputs[0]); g = f.outputs[0]
	m = N.new('GeometryNodeGridToMesh'); m.inputs['Threshold'].default_value = 0; L.new(g, m.inputs['Grid']); out = N.new('NodeGroupOutput'); L.new(m.outputs[0], out.inputs[0])
	o = bpy.data.objects.new(name, bpy.data.meshes.new(name)); bpy.context.collection.objects.link(o); mod = o.modifiers.new('clay', 'NODES'); mod.node_group = ng; bpy.context.view_layer.update(); apply(o)
	for p in (*(() if copy else parts), *carve): bpy.data.objects.remove(p)
	n = sum(len(p.vertices) - 2 for p in o.data.polygons)
	if not n: raise RuntimeError(f'{name}: the grid came out empty')
	if keep:
		g = o.vertex_groups.new(name='keep')
		for v in o.data.vertices: g.add([v.index], clamp(keep(v.co)), 'REPLACE')
	if tris and tris < n:
		k = dict(ratio=tris / n); k |= dict(vertex_group='keep', invert_vertex_group=True, vertex_group_factor=1.) if keep else {}
		if even: k |= dict(use_symmetry=True, symmetry_axis='Y')
		modify(o, 'DECIMATE', **k)
		bm = bmesh.new(); bm.from_mesh(o.data)
		for f in [f for i in list(islands(bm)) if volume(i) <= 0 for f in i]: bm.faces.remove(f)  # sealed bubbles left by carving
		for v in [v for v in bm.verts if not v.link_faces]: bm.verts.remove(v)
		for _ in range(relax): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=.25, use_axis_x=True, use_axis_y=True, use_axis_z=True)
		bm.to_mesh(o.data); bm.free()
	if keep: o.vertex_groups.clear()
	for p in o.data.polygons: p.use_smooth = True
	return o

# ---- paint. Colour is linear and holds no shading, so that a state can change it. Shade goes in the fourth number.
KIND = dict(skin=0, eye=1, pupil=2, mouth=3, horn=4, lamp=5, lid=6, cloth=7, water=8)
def mark(o, kind='skin', loose=0., edge=0.):
	"""What it is made of; how loosely each point hangs (a number or a function of position), for wet fur and wind; and `edge`, for worn rims."""
	a = o.data.attributes.get('_KIND') or o.data.attributes.new('_KIND', 'FLOAT_VECTOR', 'POINT')
	for v in o.data.vertices: a.data[v.index].vector = (KIND[kind], loose(v.co) if callable(loose) else loose, edge(v.index) if callable(edge) else edge)
	return o
def paint(o, colour):
	"""`colour` is a hex number or a function of (position, normal) giving a linear colour."""
	a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
	for v in o.data.vertices: c = colour(v.co, v.normal) if callable(colour) else lin(colour) if isinstance(colour, int) else colour; a.data[v.index].color = (*c, 1.)
	return o
def shade(objs, strength=1., ground=True, distance=1.1, hide=(), samples=48):
	"""Bake soft contact shading with Cycles into alpha: 1 is open to the sky, 0 is a deep corner."""
	sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.device = 'CPU'; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = distance
	for h in hide: h.hide_render = True
	if ground: bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, -.002)); g = bpy.context.object
	mat = bpy.data.materials.new('b')
	for o in objs:
		o.data.materials.clear(); o.data.materials.append(mat); a = o.data.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a; only(o); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
		bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); col = bm.verts.layers.float_color['Col']; ao = bm.verts.layers.float_color['AO']; raw = [v[ao][0] for v in bm.verts]
		for v in bm.verts:
			k = mix(raw[v.index], sum(raw[e.other_vert(v).index] for e in v.link_edges) / max(1, len(v.link_edges)), .5); k = clamp((k - .12) / .8) * strength + 1 - strength; c = v[col]; v[col] = (c[0], c[1], c[2], k)
		bm.to_mesh(o.data); bm.free(); o.data.attributes.remove(o.data.attributes['AO']); o.data.materials.clear()
	for h in hide: h.hide_render = False
	if ground: bpy.data.objects.remove(g)

# ---- bones
class Rig:
	def __init__(s, bones):
		"""bones: name -> (parent, head, tail). Tail None gives a short upright bone (a pivot)."""
		s.arm = bpy.data.objects.new('rig', bpy.data.armatures.new('rig')); bpy.context.collection.objects.link(s.arm); only(s.arm); bpy.ops.object.mode_set(mode='EDIT'); s.clips = {}
		for n, (p, h, t) in bones.items():
			b = s.arm.data.edit_bones.new(n); b.head = h; b.tail = t or V(h) + V((0, 0, .15)); b.roll = 0
			if p: b.parent = s.arm.data.edit_bones[p]
		bpy.ops.object.mode_set(mode='OBJECT')
		for b in s.arm.pose.bones: b.rotation_mode = 'QUATERNION'
	def melt(s, o, bones):
		"""Blender's own heat weights, over these bones only."""
		for b in s.arm.data.bones: b.use_deform = b.name in bones
		bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); s.arm.select_set(True); bpy.context.view_layer.objects.active = s.arm; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
		lost = sum(1 for v in o.data.vertices if not v.groups)
		if lost: raise RuntimeError(f'{o.name}: heat weights missed {lost} vertices')
		for b in s.arm.data.bones: b.use_deform = True
		return o
	def pin(s, o, bone):
		o.vertex_groups.clear(); o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)), 1, 'REPLACE'); return o
	def ride(s, o, body, at):
		"""Give the whole of a lock the weights of the skin under its root, so it never tears away."""
		_, i = body['kd'].find(V(at))[:2]; o.vertex_groups.clear()
		for g in body['o'].data.vertices[i].groups: o.vertex_groups.new(name=body['o'].vertex_groups[g.group].name).add(range(len(o.data.vertices)), g.weight, 'REPLACE')
		return o
	def follow(s, o, src, smooth=2, only=None):
		"""Every point takes the weights of the nearest point of `src`, a finished skin: how paper, iron and ice move with the flesh. `only` picks which points of it count."""
		me = src.data; names = [g.name for g in src.vertex_groups]; pick = [v for v in me.vertices if v.groups and (not only or only(v, names[max(v.groups, key=lambda g: g.weight).group]))]; kd = kdtree.KDTree(len(pick)); [kd.insert(v.co, i) for i, v in enumerate(pick)]; kd.balance()
		w = [{names[g.group]: g.weight for g in pick[kd.find(v.co)[1]].groups} for v in o.data.vertices]
		for _ in range(smooth):
			near = [[] for _ in w]
			for e in o.data.edges: a, b = e.vertices; near[a].append(b); near[b].append(a)
			w = [{k: (w[i].get(k, 0) + sum(w[j].get(k, 0) for j in near[i]) / max(1, len(near[i]))) / 2 for k in {*w[i], *(k for j in near[i] for k in w[j])}} for i in range(len(w))]
		o.vertex_groups.clear(); gs = {}
		for i, d in enumerate(w):
			top = sorted(d.items(), key=lambda q: -q[1])[:4]; t = sum(x for _, x in top)
			for k, x in top:
				if x / t < .01: continue
				if k not in gs: gs[k] = o.vertex_groups.new(name=k)
				gs[k].add([i], x / t, 'REPLACE')
		return o
	def weigh(s, o, fn):
		"""Weights from a function of position: {bone: weight}."""
		o.vertex_groups.clear(); gs = {}
		for v in o.data.vertices:
			w = {k: x for k, x in fn(v.co).items() if x > .004}; t = sum(w.values())
			for k, x in w.items(): gs.setdefault(k, None) or gs.__setitem__(k, o.vertex_groups.get(k) or o.vertex_groups.new(name=k)); gs[k].add([v.index], x / t, 'REPLACE')
		return o
	def pose(s, bone, frame, rot=(0, 0, 0), loc=(0, 0, 0), scale=(1, 1, 1)):
		"""Turn, shift and scale a bone about its own pivot, in plain world axes (degrees), and key it."""
		b = s.arm.pose.bones[bone]; r = b.bone.matrix_local.to_3x3(); scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale; q = Euler([math.radians(a) for a in rot]).to_matrix()
		b.rotation_quaternion = (r.inverted() @ q @ r).to_quaternion(); b.location = r.inverted() @ V(loc)
		b.scale = [scale[max(range(3), key=lambda k: abs(r.col[i][k]))] for i in range(3)]
		for p in ('rotation_quaternion', 'location', 'scale'): b.keyframe_insert(p, frame=frame)
	def clip(s, name, keys, start=None, ease='BEZIER'):
		"""keys: bone -> [(frame, {rot, loc, scale})]. Bones not named stay at rest."""
		if s.arm.animation_data: s.arm.animation_data.action = None
		else: s.arm.animation_data_create()
		for b in s.arm.pose.bones: b.matrix_basis = M()
		a = bpy.data.actions.new(name); s.arm.animation_data.action = a; a.use_fake_user = True
		for bone, ks in keys.items():
			for f, k in ks: s.pose(bone, f, **k)
		s.arm.animation_data.action = None
		for b in s.arm.pose.bones: b.matrix_basis = M()

	def bake(s, bones, flat=()):
		"""Write what the constraints do into keys, then drop them, keeping `flat` bones level with the ground. Left to itself the exporter loses a constrained bone that holds still."""
		sc = bpy.context.scene; seen = {}
		for a in [a for a in bpy.data.actions]:
			for b in s.arm.pose.bones: b.matrix_basis = M()  # a bone with no key here would keep the last action's pose
			s.arm.animation_data.action = a; e = int(a.frame_range[1])
			for f in ([0, 1] if e <= 1 else [*range(0, e, 2), e]):
				sc.frame_set(f); up = bpy.context.evaluated_depsgraph_get(); ev = s.arm.evaluated_get(up)
				for b in bones: seen[a, b, f] = ev.convert_space(pose_bone=ev.pose.bones[b], matrix=ev.pose.bones[b].matrix, from_space='POSE', to_space='LOCAL')
				for b in flat: p = ev.pose.bones[b]; r = lambda m: m.to_3x3().normalized(); seen[a, b, f] = ((r(p.parent.matrix) @ r(p.parent.bone.matrix_local).inverted() @ r(p.bone.matrix_local)).inverted() @ r(p.bone.matrix_local)).to_4x4()
		for b in (*bones, *flat):
			p = s.arm.pose.bones[b]
			for c in list(p.constraints): s.arm.data.bones[c.subtarget].use_deform = False; p.constraints.remove(c)  # targets are scaffolding: not exported
		for (a, b, f), m in seen.items(): s.arm.animation_data.action = a; p = s.arm.pose.bones[b]; p.rotation_quaternion = m.to_quaternion(); p.keyframe_insert('rotation_quaternion', frame=f)
		s.arm.animation_data.action = None; sc.frame_set(0)
		for b in s.arm.pose.bones: b.matrix_basis = M()

def join(name, objs, rig):
	"""Everything in one skinned mesh with one material: one draw call."""
	for o in objs:
		o.parent = None; o.modifiers.clear(); o.data.color_attributes.active_color = o.data.color_attributes['Col']
		if '_KIND' not in o.data.attributes: mark(o)
	bpy.ops.object.select_all(action='DESELECT')
	for o in objs: o.select_set(True)
	bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = objs[0]; o.name = o.data.name = name; o.data.materials.clear()
	m = bpy.data.materials.new('matte'); m.use_nodes = True; n = m.node_tree.nodes; bs = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); at = n.new('ShaderNodeVertexColor'); at.layer_name = 'Col'; m.node_tree.links.new(at.outputs['Color'], bs.inputs['Base Color']); m.node_tree.links.new(at.outputs['Alpha'], bs.inputs['Alpha'])  # the exporter drops alpha unless the material uses it
	o.data.materials.append(m)
	bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
	if rig: o.parent = rig.arm; o.modifiers.new('rig', 'ARMATURE').object = rig.arm
	print(f'CHECK {name}: tris={len(o.data.polygons)} verts={len(o.data.vertices)}'); return o
volume = lambda faces: sum(f.verts[0].co.dot(f.verts[1].co.cross(f.verts[2].co)) for f in faces)
def islands(bm):
	seen = set()
	for f in bm.faces:
		if f in seen: continue
		stack = [f]; seen.add(f); out = []
		while stack:
			g = stack.pop(); out.append(g)
			for e in g.edges:
				for h in e.link_faces:
					if h not in seen: seen.add(h); stack.append(h)
		yield out
def export(name):
	"""The source file. `bake.mjs` turns it into what the game loads."""
	path = os.path.join(HERE, '..', 'build', f'{name}.glb'); os.makedirs(os.path.dirname(path), exist_ok=True)
	bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_frame_step=1, export_def_bones=True, export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False, export_vertex_color='MATERIAL', export_all_vertex_colors=False, export_attributes=True, export_texcoords=False, export_morph=False, export_yup=True)
	print(f'DONE {name}: {os.path.getsize(path)} bytes in {time.time() - T0:.1f}s')

# ---- the other three skins
def fold(name, parts, tris, voxel=.03, fillet=3, **k):
	"""Paper: the same shapes in as few flat folds as will still say what it is. Both sides fold alike, which is what makes it look folded and not broken."""
	return clay(name, parts, voxel=voxel, fillet=fillet, tris=tris, even=k.pop('even', True), relax=0, **k)
def plate(o, cuts, thick=.02, lip=.018, stud=.038, gap=.17, seed=0, low=.1):
	"""Iron: cut a skin along planned seams into plates, lap them, and rivet along the laps. cuts: (point, normal, where) with `where` a test on the middle of a face."""
	bm = bmesh.new(); bm.from_mesh(o.data); seam = bm.edges.layers.int.new('seam')
	for co, no, where in cuts:
		fs = [f for f in bm.faces if where(f.calc_center_median())]; geom = list({*fs, *(e for f in fs for e in f.edges), *(v for f in fs for v in f.verts)})
		if not fs: continue
		for e in bmesh.ops.bisect_plane(bm, geom=geom, dist=.012, plane_co=co, plane_no=no)['geom_cut']:
			if isinstance(e, bmesh.types.BMEdge): e[seam] = 1
	bm.normal_update(); bm.faces.ensure_lookup_table(); panel = {}; n = 0
	for f in bm.faces:
		if f in panel: continue
		stack = [f]; panel[f] = n
		while stack:
			for e in stack.pop().edges:
				if e[seam]: continue
				for h in e.link_faces:
					if h not in panel: panel[h] = n; stack.append(h)
		n += 1
	touch = [set() for _ in range(n)]
	for e in bm.edges:
		if len(e.link_faces) == 2: a, b = (panel[f] for f in e.link_faces); (a != b) and (touch[a].add(b), touch[b].add(a))
	level = {}
	for i in sorted(range(n), key=lambda i: -len(touch[i])): level[i] = min(k for k in range(9) if k not in {level.get(j) for j in touch[i]})
	size = [0] * n
	for f, i in panel.items(): size[i] += f.calc_area()
	out = bmesh.new(); edge = {}; studs = []
	for i in range(n):
		fs = [f for f in bm.faces if panel[f] == i]; h = .004 + thick * level[i]; rimv = {v for f in fs for v in f.verts if any(panel[g] != i for g in v.link_faces)}; mid = {}
		def inner(v):
			"""A rim point, drawn in along the plate."""
			if v not in rimv: return v.co + v.normal * h
			d = sum((((f.calc_center_median() - v.co).normalized()) for f in v.link_faces if panel[f] == i), V()); d = d - v.normal * d.dot(v.normal); return v.co + v.normal * h + (d.normalized() * lip if d.length > 1e-4 else V())
		top = {v: out.verts.new(inner(v)) for f in fs for v in f.verts}
		for f in fs:
			q = [top[v] for v in f.verts]
			if not out.faces.get(q): out.faces.new(q)
		for f in fs:
			for l in f.loops:
				a, b = l.vert, l.link_loop_next.vert
				if any(panel[g] != i for g in l.edge.link_faces):
					q = [out.verts.new(p) for p in (top[a].co.copy(), a.co - a.normal * .012, b.co - b.normal * .012, top[b].co.copy())]; out.faces.new(q); [edge.__setitem__(v, 1.) for v in q]
					if size[i] > .02 and all(level[panel[g]] <= level[i] for g in l.edge.link_faces): studs.append((a, b, f, h, i))
	random.seed(seed); put = []
	for a, b, f, h, i in studs:
		c = f.calc_center_median(); d = (b.co - a.co); L = d.length; into = (c - a.co) - d * ((c - a.co).dot(d) / max(1e-9, L * L)); into = into.normalized() if into.length > 1e-6 else V()
		for k in range(max(1, int(L / gap * 2))):
			p = a.co.lerp(b.co, (k + .5) / max(1, int(L / gap * 2))) + into * (lip + stud * 1.15) + f.normal * h
			if p.z > low and all((p - q).length > gap for q, _ in put): put.append((p, f.normal.copy()))
	for p, nn in put:
		m = nn.to_track_quat('Z', 'X').to_matrix(); r0 = [out.verts.new(p + m @ V((stud * math.cos(a), stud * math.sin(a), -.008))) for a in (math.tau * k / 6 for k in range(6))]; r1 = [out.verts.new(p + m @ V((stud * .62 * math.cos(a), stud * .62 * math.sin(a), stud * .62))) for a in (math.tau * k / 6 for k in range(6))]
		for k in range(6): out.faces.new((r0[k], r0[(k + 1) % 6], r1[(k + 1) % 6], r1[k]))
		out.faces.new(r1)
		for v in r0 + r1: edge[v] = 2.
	bmesh.ops.triangulate(out, faces=out.faces); out.verts.index_update(); ed = {v.index: x for v, x in edge.items()}; name = o.name; bpy.data.objects.remove(o); me = bpy.data.meshes.new(name); out.normal_update(); out.to_mesh(me); out.free(); r = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(r)
	for q in me.polygons: q.use_smooth = True
	mark(r, 'skin', 0., lambda j: ed.get(j, 0.)); print(f'PLATES {name}: {n} plates, {len(put)} rivets, {len(me.polygons)} tris'); return r
def freeze(name, parts, tris=380, pad=.10, close=.22, voxel=.055, icicles=(), snow=.03):
	"""Ice: a lump that fills the gaps between legs, cut to big faces, with icicles where it overhangs. icicles: (x, y, length)."""
	o = clay(name, parts, voxel=voxel, fillet=0, tris=tris, swell=pad, close=close, relax=0, copy=True); bm = bmesh.new(); bm.from_mesh(o.data)
	for v in bm.verts: v.co.z = max(v.co.z, 0.)
	bmesh.ops.dissolve_degenerate(bm, dist=.03, edges=bm.edges); bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update(); bm.faces.ensure_lookup_table(); tree = __import__('mathutils').bvhtree.BVHTree.FromBMesh(bm)
	for x, y, L in icicles:
		hit = tree.ray_cast(V((x, y, -1)), V((0, 0, 1)))
		while hit[0] and hit[0].z < .12: hit = tree.ray_cast(hit[0] + V((0, 0, .02)), V((0, 0, 1)))
		if not hit[0]: print('no ice above', x, y); continue
		p = hit[0]; L = min(L, p.z * .85); r = L * .17; ring = [bm.verts.new(p + V((r * math.cos(a), r * math.sin(a), .04))) for a in (math.tau * k / 5 for k in range(5))]; tip = bm.verts.new(p - V((-.01, 0, L)))
		for k in range(5): bm.faces.new((ring[(k + 1) % 5], ring[k], tip))
	n = len(bm.verts) - 6 * len(icicles); bm.verts.index_update(); solid = {v.index for v in bm.verts if v.index >= n}; bm.to_mesh(o.data); bm.free(); mark(o); a = o.data.attributes['_KIND']
	for i in solid: a.data[i].vector = (KIND['horn'], 0, 0)
	return o

# ---- what they can wear. Each hangs on its own bone, so it can be shrunk to nothing.
def nightcap(at, r, tilt=(0, 0, 0), fall=(1.0, .45, .3)):
	"""Wool cap with a tail. `fall` is where the tail ends, in cap radii."""
	R = Euler([math.radians(a) for a in tilt]).to_matrix(); w = lambda x, y, z: V(at) + R @ (V((x, y, z)) * r); P = [w(0, 0, -.05), w(.03, 0, .5), w(.3, fall[1] * .1, .95), w(.72, fall[1] * .5, .9), w(*fall)]
	c = tube([(*p, q * r) for p, q in zip(P, (1., .78, .5, .3, .13))], seg=8, n=2, side=(0, 1, 0)); at0 = V(at); A, B = lin(0xd9c39a), lin(0x9c4a3a); L = (V(P[-1]) - at0).length
	paint(c, lambda p, n: A if int((p - at0).length / (L / 7)) % 2 else B); brim = tube([(*w(math.cos(a) * .98, math.sin(a) * .98, 0), r * .19) for a in (math.tau * k / 10 for k in range(11))], seg=5, n=1, side=(0, 0, 1), tip=False); paint(brim, lin(0xe9dec4)); bob = ball(P[-1], r * .26, seg=6, rings=5); paint(bob, lin(0xe9dec4))
	for o in (c, brim, bob): mark(o, 'cloth')
	return [c, brim, bob]
def bow(at, s, face=(-1, 0, 0), up=(0, 0, 1)):
	"""A blue bow. Blue is only ever help."""
	f = V(face).normalized(); y = f.cross(V(up)).normalized(); u = y.cross(f); w = lambda a, b, c: V(at) + (y * a + u * b + f * c) * s; out = []
	for k in (-1, 1): out.append(tube([(*w(0, 0, 0), s * .10, s * .08), (*w(.34 * k, .12, .05), s * .27, s * .13), (*w(.72 * k, .16, 0), s * .36, s * .12)], seg=7, n=1, side=u)); out.append(tube([(*w(.04 * k, -.05, 0), s * .10, s * .04), (*w(.28 * k, -.5, .03), s * .15, s * .04), (*w(.40 * k, -.85, 0), s * .17, s * .03)], seg=4, n=1, side=y))
	out.append(ball(w(0, 0, .06), s * .17, seg=6, rings=5))
	for o in out: paint(o, lin(0x4f9fbe)); mark(o, 'cloth')
	return out

# ---- the same eyes for everyone: a ball, an iris, a pupil and two lids that turn about the middle of the eye
class Eyes:
	def __init__(s, at, look, r, white=0xf3e2b4, iris=None, lid=None, under=None, upper=-49, lower=50, pupil=.42, slit=1.2, roll=0.):
		"""at, look: side -> point and direction. upper, lower: degrees the lids are open at rest; `roll` tips the upper lid, outer end down."""
		s.at, s.look, s.r = at, look, r; s.o = dict(white=white, iris=iris, lid=lid, under=under, upper=upper, lower=lower, pupil=pupil, slit=slit, roll=roll); s.parts = []
	def bones(s, head): return {k: v for i, n in ((1, 'R'), (-1, 'L')) for k, v in {f'eye{n}': (head, s.at[i], None), f'pupil{n}': (f'eye{n}', s.at[i], None), f'lid{n}': (head, s.at[i], None), f'cheek{n}': (head, s.at[i], None)}.items()}
	def build(s, rig, place=lambda p: p):
		o = s.o; R = s.r; INK = lin(0x171210)
		for i, n in ((1, 'R'), (-1, 'L')):
			face = s.look[i].to_track_quat('X', 'Z').to_matrix().to_4x4(); c = place(s.at[i])
			def put(ob, colour, kind, bone, rim=None):
				ob.data.transform(M.Translation(c) @ face); paint(ob, colour); mark(ob, kind)
				if rim:
					d = ob.data.color_attributes['Col'].data; d[0].color = (*rim, 1)
					for k in range(2, 2 + 14 * 4): d[k].color = (*rim, 1)
				rig.pin(ob, bone + n); s.parts.append(ob)
			put(ball((0, 0, 0), R, (0, 90, 0), 14, 7), o['white'], 'eye', 'eye')
			if o['iris'] is not None: put(ball((R * .70, 0, 0), (R * .325, R * o['pupil'] * 1.72, R * o['pupil'] * 1.86), seg=12, rings=5), o['iris'], 'eye', 'pupil')
			put(ball((R * .77, 0, 0), (R * .30, R * o['pupil'] * .92, R * o['pupil'] * o['slit']), seg=12, rings=6), INK, 'pupil', 'pupil'); put(ball((R * 1.0, -.15 * R, .24 * R), R * .105, seg=5, rings=4), 0xfffaf0, 'eye', 'pupil')
			up = cup((0, 0, 0), R * 1.17, .1, 14, 5); up.data.transform(M.Rotation(math.radians(o['roll'] * i), 4, 'X') @ M.Rotation(math.radians(o['upper']), 4, 'Y')); put(up, INK, 'lid', 'lid', o['lid'])
			low = cup((0, 0, 0), R * 1.125, .1, 14, 5); low.data.transform(M.Rotation(math.radians(180 + o['lower']), 4, 'Y')); put(low, INK, 'lid', 'cheek', o['under'])
		return s.parts
	def lids(s, ks, name='lid', only='RL'):
		"""keys: (frame, degrees shut, degrees of frown)"""
		out = {}
		for i, n in ((1, 'R'), (-1, 'L')):
			ax = V((0, 0, 1)).cross(s.look[i]).normalized()
			if n in only: out[f'{name}{n}'] = [(f, dict(rot=[math.degrees(a) for a in (Q(s.look[i], math.radians(-frown * i)) @ Q(ax, math.radians(shut))).to_euler()])) for f, shut, frown in ks]
		return out
	def gaze(s, ks):
		"""keys: (frame, degrees to the camera's side, degrees up, size). The game keeps the pupil on the ball, whatever its size."""
		return {f'pupil{n}': [(f, dict(rot=(0, up, side), scale=(1, k, k))) for f, side, up, k in ks] for n in 'RL'}
S = (1, -1)
D = lambda r=None, l=None, s=None: {k: v for k, v in (('rot', r), ('loc', l), ('scale', s)) if v is not None}  # one change: turn in degrees, shift, size
def held(n, d):
	"""The same change kept up for n frames, for bones made with `both`."""
	return {k: [(0, v[0][1]), (n, v[0][1])] for k, v in d.items()}
def both(k, ks):
	"""One set of keys for a left and a right bone, mirrored."""
	return {f'{k}{n}': [(f, {a: ((b[0] * s, b[1], b[2] * s) if a == 'rot' else (b[0], b[1] * s, b[2]) if a == 'loc' else b) for a, b in d.items()}) for f, d in ks] for s, n in zip(S, 'RL')}
def loop(n, d):
	"""keys: bone -> [(share of the loop, change)], closing on itself. A plain change holds still."""
	out = {}
	for k, v in d.items(): v = v if isinstance(v, list) else [(0, v)]; f0 = v[0][1]; out[k] = [(round(f * n), c) for f, c in v] + ([(n, f0)] if v[-1][0] < 1 else [])
	return out
def borrow(o, src, vary=0.):
	"""Give each point the colour of the nearest point of the flesh, so that every skin keeps the creature's markings."""
	me = src.data; kd = kdtree.KDTree(len(me.vertices)); [kd.insert(v.co, i) for i, v in enumerate(me.vertices)]; kd.balance(); col = me.color_attributes['Col'].data
	paint(o, lambda p, n: V(col[kd.find(p)[1]].color[:3])); return o
