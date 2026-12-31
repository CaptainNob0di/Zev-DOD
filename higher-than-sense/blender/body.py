"""Characters for Higher Than Sense, sculpted and draped in Blender.
   python3 body.py [part ...]     needs: pip install bpy scipy scikit-image numpy
Skin, face, hands and shoes are sculpted as smooth solid forms, remeshed and thinned out in Blender. Clothes are pattern pieces dropped over
the body with Blender's cloth simulation. Occlusion is baked with Cycles. Everything is written to ../body.bin, which ../body.js unpacks.
Units are metres. x is the character's left, y is up, z is forward. Part spaces match the joints in ../cast.js."""
import sys, os, json, math, numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import bpy, bmesh
HERE = os.path.dirname(os.path.abspath(__file__)); TMP = os.environ.get('TMPP', '/tmp/b/parts'); os.makedirs(TMP, exist_ok=True)
A = lambda *v: np.array(v, float); cl = lambda x: np.clip(x, 0, 1); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(cl((x - a) / (b - a))); mix = lambda a, b, t: a + (b - a) * t; nrm = lambda v: np.linalg.norm(v, axis=-1)
# ---- solid forms: distance to a shape, joined softly
ell = lambda p, c, r: (lambda q, r: (lambda k0, k1: k0 * (k0 - 1) / np.maximum(k1, 1e-9))(nrm(q / r), nrm(q / r / r)))(p - np.array(c), np.array(r, float))
sph = lambda p, c, r: nrm(p - np.array(c)) - r
def cone(p, a, b, r1, r2, sq=(1, 1, 1)):
    sq = np.array(sq, float); a, b = np.array(a, float) / sq, np.array(b, float) / sq; p = p / sq; ab = b - a; t = cl(((p - a) @ ab) / (ab @ ab)); return (nrm(p - a - t[..., None] * ab) - mix(r1, r2, t)) * sq.min()
def path(p, P, R, k=.004, sq=(1, 1, 1)):
    d = None
    for i in range(len(P) - 1): q = cone(p, P[i], P[i + 1], R[i], R[i + 1], sq); d = q if d is None else smin(d, q, k)
    return d
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
smax = lambda a, b, k: -smin(-a, -b, k)
gauss = lambda x, s: np.exp(-(x / s) ** 2)
def grid(f, lo, hi, h):
    ax = [np.arange(l, u + h, h) for l, u in zip(lo, hi)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); s = P.shape[:3]; P = P.reshape(-1, 3); D = np.concatenate([f(P[i:i + 400000]) for i in range(0, len(P), 400000)]).reshape(s); v, t, _, _ = marching_cubes(D.astype(np.float32), 0, spacing=(h,) * 3); v += np.array(lo); t = t[:, ::-1]; return orient(v, t)
def orient(v, t): vol = np.einsum('ij,ij->i', v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])).sum(); return (v, t if vol > 0 else t[:, ::-1])
def grad(f, p, e=2e-4): return np.stack([f(p + d) - f(p - d) for d in np.eye(3) * e], -1) / (2 * e)
def onto(f, p, n=14, damp=.9):                                     # slide points onto the surface of f
    p = p.copy()
    for _ in range(n): g = grad(f, p); p -= (f(p) / np.maximum((g * g).sum(-1), .2))[:, None] * g * damp
    return p
def relax(f, v, t, n=5):                                            # even out the triangles without losing the form
    e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0); e = np.concatenate([e, e[:, ::-1]]); c = np.bincount(e[:, 0], minlength=len(v))[:, None]
    for _ in range(n): s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); d = s / np.maximum(c, 1) - v; g = grad(f, v); g /= nrm(g)[:, None] + 1e-9; v = v + (d - (d * g).sum(-1)[:, None] * g) * .5; v = onto(f, v, 2, .8)
    return onto(f, v, 5, .8)
# ---- Blender helpers (Blender is z up, so parts are turned on the way in and out)
toB = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], -1); toG = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], -1)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(name, v, f, sc=1.0):
    me = bpy.data.meshes.new(name); me.from_pydata((toB(v) * sc).tolist(), [], np.asarray(f).tolist()); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def active(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def data(o, sc=1.0, ev=True):
    q = o.evaluated_get(bpy.context.evaluated_depsgraph_get()) if ev else o; me = q.to_mesh(); me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t); q.to_mesh_clear(); return toG(v.reshape(-1, 3).astype(float) / sc), t.reshape(-1, 3)
def thin(v, t, faces, keep=None, smooth=3):                       # relax, then thin out in steps so that more triangles stay where keep is high
    reset(); o = obj('m', v, t, 10); active(o); m = o.modifiers.new('s', 'SMOOTH'); m.factor = .4; m.iterations = smooth; bpy.ops.object.modifier_apply(modifier='s')
    if keep is None: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = faces / len(t); return data(o, 10)
    K = np.round(cl(keep) * 4) / 4; fk = K[t].max(1); lv = np.unique(fk); den = .05 + lv ** 1.6; cnt = np.array([(fk == q).sum() for q in lv]); den = np.minimum(1, den * faces / (den * cnt).sum()); den = np.minimum(1, den * faces / (den * cnt).sum()); tree = cKDTree(v)
    for q, d in zip(lv, den):
        me = o.data; me.calc_loop_triangles(); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); fi = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', fi); vk = K[tree.query(toG(co.reshape(-1, 3).astype(float) / 10))[1]]; sel = vk[fi.reshape(-1, 3)].max(1) == q; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT'); me.polygons.foreach_set('select', sel); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.decimate(ratio=float(d)); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
    return data(o, 10)
def occlusion(parts, hide=(), dist=.09, spp=64):                   # Cycles ambient occlusion per vertex, parts shade one another
    reset(); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = dist * 10; out = []; obs = [obj(f'p{i}', v, t, 10) for i, (v, t) in enumerate(parts)]; [obj('hide', v, t, 10) for v, t in hide]
    for o in obs:
        o.data.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color_index = 0; o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); m = bpy.data.materials.new('m'); o.data.materials.append(m); active(o); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); c = np.empty(len(o.data.vertices) * 4, np.float32); o.data.color_attributes[0].data.foreach_get('color', c); out.append(cl(c.reshape(-1, 4)[:, 0]))
    return out
def drape(v, quads, pin, body, move=None, frames=60, hold=24, stiff=6, bend=.06, mass=.25, shrink=0, grav=1.0, sub=0, selfc=False, rest=None): # rest: the size the cloth was cut to; cut long, it has to wrinkle. move: where the pinned points travel to while the cloth settles
    S = 10; reset(); sc = bpy.context.scene; sc.gravity = (0, 0, -9.8 * S * .35 * grav); sc.frame_end = frames
    b = obj('body', *body, S); cm = b.modifiers.new('c', 'COLLISION'); b.collision.thickness_outer = .012; b.collision.cloth_friction = 12; b.collision.damping = .6
    o = obj('cloth', v, quads, S); g = o.vertex_groups.new(name='pin')
    for lv in np.unique(np.round(pin, 2)):
        if lv > 0: g.add(np.nonzero(np.round(pin, 2) == lv)[0].tolist(), float(lv), 'REPLACE')
    if move is not None:
        o.shape_key_add(name='Basis'); k = o.shape_key_add(name='go'); k.data.foreach_set('co', (toB(move) * S).astype(np.float32).ravel()); k.value = 0; k.keyframe_insert('value', frame=2); k.value = 1; k.keyframe_insert('value', frame=max(4, frames - hold))
    if rest is not None:
        if move is None: o.shape_key_add(name='Basis')
        k2 = o.shape_key_add(name='cut'); k2.data.foreach_set('co', (toB(rest) * S).astype(np.float32).ravel()); k2.value = 0
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 9; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff * .5; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = 8; s.shear_damping = 5; s.bending_damping = .5; s.air_damping = 2.5; s.vertex_group_mass = 'pin'; s.pin_stiffness = 3; s.shrink_min = shrink; c = m.collision_settings; c.use_collision = True; c.collision_quality = 3; c.distance_min = .012; c.use_self_collision = selfc; c.self_distance_min = .012; m.point_cache.frame_end = frames
    if rest is not None: s.rest_shape_key = k2
    for f in range(1, frames + 1): sc.frame_set(f)
    r = data(o, S)[0]; assert np.isfinite(r).all(); return r
def jit(v, a=.0012, seed=1): R = np.random.RandomState(seed); w = R.randn(6, 3) ; k = R.randn(6, 3) * 70; return v + a * np.sin(v @ k.T + R.rand(6) * 6) @ w * .6
def cut(v, y0, knots, amount):                                      # lengthen a piece downwards from y0, by a different share at each height
    y = np.linspace(v[:, 1].min(), y0, 400); g = 1 + np.interp(y, knots, amount); L = np.cumsum(g[::-1]) * (y[1] - y[0]); w = v.copy(); m = v[:, 1] < y0; w[m, 1] = y0 - np.interp(y0 - v[m, 1], y0 - y[::-1], L); return w
def rows(n, m, closed=True, base=0):                               # quads of a tube, n around and m rows
    a, b = np.mgrid[0:m - 1, 0:n if closed else n - 1]; q = base + a * n + b; r = base + a * n + (b + 1) % n; return np.stack([q, r, r + n, q + n], -1).reshape(-1, 4)
tri = lambda q: np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def smooth(v, q, n=1, f=.5):
    e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]]); 
    for _ in range(n): s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); c = np.bincount(e[:, 0], minlength=len(v))[:, None]; v = v + (s / np.maximum(c, 1) - v) * f
    return v
PART = {}
def part(f): PART[f.__name__.strip('_')] = f; return f
def keep(name, v, t, groups=None, **k):                             # groups: [(name, triangles)], k: per vertex data
    if groups: t = np.concatenate([g for _, g in groups]); r = []; n = 0
    if groups:
        for g, q in groups: r.append([g, n, len(q) * 3]); n += len(q) * 3
    np.savez(f'{TMP}/{name}.npz', v=v, t=t, r=json.dumps(r if groups else []), **k); print(name, 'points', len(v), 'triangles', len(t), 'box', v.min(0).round(3), v.max(0).round(3), flush=True)

# ================================================================ arm and hand (left side; the right one is mirrored)
FL = [.032, .038, .036, .027]; H = A(0, -.54, 0); HA = -math.radians(78)          # the hand hangs with the palm turned to the thigh
def tohand(p): q = p - H; c, s = math.cos(-HA), math.sin(-HA); return np.stack([q[:, 0] * c + q[:, 2] * s, q[:, 1], -q[:, 0] * s + q[:, 2] * c], -1)
def thumb():                                                       # joints in hand space, matching cast.js
    a, b = -.3, .75; o = A(.03, .004, .008); Rz = np.array([[math.cos(b), -math.sin(b), 0], [math.sin(b), math.cos(b), 0], [0, 0, 1]]); Rx = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); M = Rx @ Rz; o2 = o + M @ A(0, -.042, 0); b2 = -.3; M2 = M @ np.array([[math.cos(b2), -math.sin(b2), 0], [math.sin(b2), math.cos(b2), 0], [0, 0, 1]]); return o, M, o2, M2
def fingers(i): x = (i - 1.5) * .0195; l = FL[i]; a = A(x, -.046, 0); b = a + A(0, -l * 1.15, 0); return a, b, l
ORDER = [3, 2, 1, 0]                                              # the index finger sits beside the thumb
def fl(i): return FL[ORDER[i]]
def hand(p):
    d = ell(p, (.001, -.014, -.001), (.040, .049, .0158)); d = smin(d, ell(p, (-.004, -.034, -.003), (.0375, .021, .0125)), .010); o, M, o2, M2 = thumb(); tip = o2 + M2 @ A(0, -.027, 0)
    d = smin(d, ell(p, (.021, -.004, .009), (.0165, .026, .0125)), .012); d = smin(d, ell(p, (-.022, -.010, .007), (.0145, .029, .0105)), .010)
    d = smin(d, path(p, [o + M @ A(0, .014, 0), o2, o2 + M2 @ A(0, -.013, 0), tip], [.0138, .0112, .0112, .0086], .003), .010)
    for i in range(4):
        x = (i - 1.5) * .0195; l = fl(i); y0 = -.046 + (-.004 if i in (1, 2) else 0); s = 1 + (.04 if i in (1, 2) else -.06 if i == 0 else 0); sp = (i - 1.5) * .0012; j = [A(x, y0 + .018, -.002), A(x, y0 - l * .1, -.0012), A(x + sp, -.046 - l * 1.15, 0), A(x + sp, -.046 - l * 1.62, .0004), A(x + sp, -.046 - l * 2.04, .0012)]
        f = path(p, j, [.0098 * s, .0094 * s, .0088 * s, .0081 * s, .0068 * s], .002); q = p - j[2]; f = f - .0007 * gauss(q[:, 1], .006); f = f + .00045 * (gauss(q[:, 1], .0013) + gauss(p[:, 1] - j[3][1], .0011)) * ss(.0, .006, q[:, 2])
        d = smin(d, f, .0045)
        kn = sph(p, (x, -.041 + (-.004 if i in (1, 2) else 0), -.0085), .0062); d = smin(d, kn, .008)
        if i < 3: d = smax(d, -cone(p, (x + .00975, -.052, -.016), (x + .00975, -.064, .012), .0012, .0016), .004)   # clean gaps between fingers
    d = d + .0008 * (gauss(p[:, 1] + .024 - p[:, 0] * .35, .0016) * ss(.034, .02, np.abs(p[:, 0])) + gauss(nrm(p[:, :2] - A(.026, -.004)) - .0225, .0016) * ss(.022, .004, p[:, 0])) * ss(.004, .012, p[:, 2])
    return d
def armsolid(p):
    y = p[:, 1]; d = ell(p, (.002, -.012, 0), (.047, .062, .047)); d = smin(d, path(p, [A(0, -.03, 0), A(0, -.14, .004), A(0, -.235, 0), A(0, -.285, -.003)], [.040, .0405, .034, .0325], .01), .02); d = smin(d, ell(p, (-.003, -.145, .012), (.031, .068, .030)), .018); d = smin(d, ell(p, (.004, -.125, -.014), (.030, .075, .027)), .018)
    d = smin(d, path(p, [A(0, -.28, -.002), A(.002, -.345, .002), A(.0, -.44, .0), A(0, -.505, 0)], [.0325, .0355, .0275, .0215], .01), .012); d = smin(d, sph(p, (0, -.288, -.023), .0125), .014); d = smin(d, sph(p, (.0165, -.506, -.006), .0068), .012)
    w = ell(p, (0, -.515, 0), (.0195, .034, .0265)); d = smin(d, w, .012); return smin(d, hand(tohand(p)), .013)
@part
def arm():
    v, t = grid(armsolid, (-.06, -.70, -.075), (.06, .055, .125), .00125); f = armsolid; hp = tohand(v); ish = ss(.045, .02, hp[:, 1]) * (v[:, 1] < -.48); v2, t2 = thin(v, t, 9500, .35 + .65 * ish, 2); v2 = relax(f, v2, t2); hp = tohand(v2)
    B = 11; W = np.zeros((len(v2), B)); y = v2[:, 1]; e = ss(-.315, -.245, y); W[:, 0] = e; ho = ss(-.485, -.525, y); W[:, 1] = (1 - e) * (1 - ho); W[:, 2] = (1 - e) * ho                                                       # shoulder, elbow, hand, 4 fingers and 4 tips, thumb, thumb tip follow
    o, M, o2, M2 = thumb(); L1 = (hp - o) @ M; L2 = (hp - o2) @ M2; dth = np.minimum(cone(hp, o, o2, .012, .011), cone(hp, o2, o2 + M2 @ A(0, -.028, 0), .011, .008)); FW = np.zeros((len(v2), 12)); df = np.stack([cone(hp, ((i - 1.5) * .0195, -.046, 0), ((i - 1.5) * .0195, -.046 - fl(i) * 2.05, 0), .0095, .007) for i in range(4)], -1); w = np.zeros((len(v2), 10)); near = df.argmin(-1)
    for i in range(4):
        me = (near == i) & (dth > df[:, i]); a = ss(-.040, -.058, hp[:, 1]) * me; b = ss(-.046 - fl(i) * 1.15 + .006, -.046 - fl(i) * 1.15 - .006, hp[:, 1]); w[:, i] = a * (1 - b); w[:, 4 + i] = a * b
    tme = (dth < df.min(-1)) * ss(.008, -.002, dth) * ss(-.002, -.016, L1[:, 1]); tb = ss(.006, -.006, L2[:, 1]); w[:, 8] = tme * (1 - tb); w[:, 9] = tme * tb; s = cl(w.sum(1)); W12 = np.concatenate([W[:, :2], (W[:, 2] - W[:, 2] * s)[:, None], w * W[:, 2:3]], 1); W12 /= W12.sum(1, keepdims=True)
    nail = np.zeros(len(v2))
    for i in range(4): c = A((i - 1.5) * .0195 + (i - 1.5) * .0012, -.046 - fl(i) * 1.98, -.0062); nail = np.maximum(nail, ss(1.1, .85, nrm((hp - c) / A(.0056, .0078, .0045))))
    nail = np.maximum(nail, ss(1.1, .85, nrm(((hp - o2 - M2 @ A(0, -.024, 0)) @ M2 - A(.0, 0, -.0065)) / A(.0068, .0092, .006)))); palm = ss(.001, .009, hp[:, 2]) * ish_(hp, v2)
    c = v2[t2].mean(1); g = np.where(c[:, 1] > -.262, 0, np.where(tohand(c)[:, 1] > .034, 1, 2)); ao = occlusion([(v2, t2)], dist=.05)[0]; a = np.arctan2(v2[:, 0], v2[:, 2]); uv = np.stack([a / (2 * np.pi) * 3, v2[:, 1] * 11], -1)
    keep('arm', v2, t2, [(n, t2[g == i]) for i, n in enumerate(('upper', 'fore', 'hand'))], w=W12, ao=ao, m=np.stack([nail, palm], -1), uv=uv)
ish_ = lambda hp, v: ss(.04, .015, hp[:, 1]) * (v[:, 1] < -.48)

# ================================================================ head (head space: 0,0,0 is the middle of the head)
EY = A(.034, .0125, .0722); ER = .0184; ML = -.0605
P0 = dict(jaw=.4, nose=1., lips=1., cheek=1., brow=1., age=0.)
def head(p, open=0, jaw=.4, nose=1., lips=1., cheek=1., brow=1., age=0., lid=None):
    X = np.abs(p[:, 0]); q = np.stack([X, p[:, 1], p[:, 2]], -1); y, z = p[:, 1], p[:, 2]; dr = .036 * open
    low = q + np.stack([0 * y, dr * ss(-.045, -.075, y) * ss(-.045, .055, z), .008 * open * ss(-.05, -.1, y) * ss(-.02, .05, z)], -1) if open else q                        # the jaw drops
    d = ell(q, (0, .030, -.012), (.0835, .092, .0975)); d = smin(d, ell(q, (0, -.012, .012), (.0735, .078, .0785)), .03); d = smin(d, ell(low, (0, -.055, .024), (.047, .052, .062)), .03)
    jx = .0445 + .0125 * jaw; d = smin(d, path(low, [A(jx, -.036, -.010), A(jx - .004, -.064, .006), A(.019 + .008 * jaw, -.098, .055), A(0, -.103, .064)], [.018, .0165 + .002 * jaw, .0155, .0165], .012), .030)
    d = smin(d, ell(low, (0, -.1025, .0675), (.0165 + .0055 * jaw, .0145, .0175)), .016); d = smin(d, ell(q, (.0465, -.0155, .0565), (.0215, .0165, .0225 + .0055 * (cheek - 1))), .022); d = smin(d, ell(q, (.036, -.036, .064), (.018, .019, .0165)), .020)
    d = smax(d, -ell(q, (.103, .028, .050), (.024, .034, .038)), .030)                                                                    # temples
    d = smin(d, path(q, [A(0, .031, .0855), A(.020, .0375, .0855), A(.042, .0375, .0755), A(.058, .028, .056)], [.0065, .0078 * brow, .0074 * brow, .006], .006), .018)
    c = q - EY; d = smax(d, -ell(q, (.0335, .0110, .1025), (.0225, .0150, .0150)), .014); d = smax(d, -sph(q, EY, ER + .0030), .005)       # sockets
    r = nrm(c); a = c[:, 0] / ER; b = c[:, 1] / ER - a * .06; lu, ll = lid if lid else ((.43, .34) if not open else (.80, .56)); th = np.where(a > 0, a / .98, a / .94); al = np.sqrt(cl(1 - th * th)); up = lu * al ** (.9) * (1 + .10 * -a); lo = -ll * al ** 1.15; gap = np.maximum(b - up, lo - b); gap = np.where(np.abs(th) < 1, gap, np.maximum(gap, .02) + (np.abs(th) - 1)) * ER
    shell = np.maximum(r - (ER + .0026), -(c[:, 2] + .004)); shell = shell - .0007 * gauss(gap, .0022) * (b > 0); lids = smax(shell, -(gap) + .0002, .0016); d = smin(d, lids, .0055); d = d + .0011 * gauss(b * ER - (up * ER + .0052 + .001 * open), .0013) * ss(1.25, .8, np.abs(th)) * (c[:, 2] > 0)      # crease above the eye
    d = smax(d, -np.maximum(r - (ER + .006), gap), .0010); d = np.maximum(d, -(r - (ER + .0004)))
    d = smin(d, sph(q, EY + A(-.0168, -.0012, .0118), .0030), .005)                                                                        # tear duct
    nw = nose; br = path(q, [A(0, .030, .0835), A(0, .010, .0905), A(0, -.012, .1005), A(0, -.0245, .1065)], [.0068, .0066 * (.6 + .4 * nw), .0080 * (.6 + .4 * nw), .0098 * (.55 + .45 * nw)], .008); n = smin(br, ell(q, (.0138 * nw, -.0300, .0955), (.0080 * nw, .0076, .0105)), .0055); n = smin(n, ell(q, (0, -.0350, .1035), (.0052, .0048, .0092)), .005); n = smax(n, -ell(q, (.0074 * nw, -.0405, .0995), (.0041 * nw, .0050, .0062)), .0030); d = smin(d, n, .0105); d = smax(d, -ell(q, (.0074 * nw, -.0385, .1000), (.0037 * nw, .0052, .0056)), .0020)
    d = d + .0005 * gauss(nrm((q - A(.0235 * nw, -.0315, .094)) / A(1, 1.6, 1.4)), .005)                                               # fold beside the nostril
    # mouth
    d = smin(d, ell(q, (0, -.052, .0660), (.0330, .0265, .0245)), .020); d = d + .0012 * gauss(X, .0030) * ss(-.0385, -.043, y) * ss(-.054, -.050, y) * (z > .07)
    lp = lips
    if not open:
        cy = ML + .0032 * (X / .026) ** 2 + .0004; ux = [A(0, -.0538, .0920), A(.0065, -.0520, .0920), A(.0160, -.0555, .0868), A(.0265, -.0583, .0748)]; lx = [A(0, -.0690, .0905), A(.0095, -.0682, .0890), A(.0190, -.0640, .0835), A(.0262, -.0590, .0750)]
        U_ = path(q, ux, [.0043 + .0012 * lp, .0046 + .0014 * lp, .0036 + .0012 * lp, .0018], .003); L_ = path(q, lx, [.0052 + .0020 * lp, .0052 + .0019 * lp, .0040 + .0012 * lp, .0018], .003); d = smin(d, U_, .0060); d = smin(d, L_, .0060); d = d + .0030 * gauss(y - cy, .00125) * ss(.0285, .0245, X) * (z > .06); d = d + .0016 * gauss(nrm((q - A(.0285, -.0585, .0740)) / A(1, 1.3, 2)), .0032)
        d = smax(d, -ell(q, (0, -.0842, .1015), (.0165, .0055, .0125)), .012)
    else:
        m = A(0, -.0815, .0800); rx, ry = .0232, .0285; qx = X / rx; qy = (y - m[1]) / ry; rr = np.sqrt(qx ** 2 + np.abs(qy) ** 2.4 + 1e-9); zf = .0875 - (X / .026) ** 2 * .0105 - ss(-.075, -.11, y) * .008; ring = np.sqrt(((rr - 1.10) * .0245) ** 2 + (z - zf) ** 2) - (.0044 + .0014 * lp) * np.where(qy < 0, 1.12, .95); d = smin(d, ring, .0085); cav = np.maximum((rr - .97) * .0235, -(z - .028)); cav = np.maximum(cav, -(z - .028)); d = smax(d, -cav, .0040)
    d = d + (.0007 + .0021 * age) * gauss((X - (.0265 + .30 * (-.030 - y))) / 1.1, .0034) * ss(-.024, -.034, y) * ss(-.066, -.052, y) * (z > .04) * (1 + open)
    if age: d = d + .0013 * age * (gauss((y - .066) - .003 * np.cos(X * 60), .0016) + gauss((y - .078) - .002 * np.cos(X * 70), .0015) + gauss(y - .089, .0015)) * ss(.055, .035, X) * (z > .03) + .0012 * age * (gauss(y - .017 - (X - .055) * .5, .0011) + gauss(y - .0105, .0011) + gauss(y - .004 + (X - .055) * .5, .0011)) * ss(.0525, .056, X) * ss(.069, .063, X) + .0013 * age * gauss(c[:, 1] + .0195 - .10 * a * a * .01, .0018) * ss(1.1, .6, np.abs(a))
    return d
def masks(v, open, lips=1.):
    X = np.abs(v[:, 0]); y, z = v[:, 1], v[:, 2]; q = np.stack([X, y, z], -1)
    if not open: d = np.minimum(path(q, [A(0, -.0538, .0920), A(.0065, -.0520, .0920), A(.0160, -.0555, .0868), A(.0265, -.0583, .0748)], [.0056, .0061, .0049, .0020]), path(q, [A(0, -.0690, .0905), A(.0095, -.0682, .0890), A(.0190, -.0640, .0835), A(.0262, -.0590, .0750)], [.0074, .0073, .0054, .0022])); lip = ss(.0014, -.0002, d); ins = gauss(y - (ML + .0032 * (X / .026) ** 2 + .0004), .0011) * ss(.0275, .024, X) * (z > .06)
    else: rr = np.sqrt((X / .0232) ** 2 + np.abs((y + .0815) / .0285) ** 2.4); lip = ss(1.36, 1.26, rr) * (z > .05); ins = np.maximum(ss(1.02, .93, rr) * (z < .086) * (z > .02), 0) * (np.abs(y + .0815) < .035)
    c = q - EY; lid = ss(.0225, .0195, nrm(c)) * (c[:, 2] > 0); nos = ss(1.25, .8, nrm((q - A(.0072, -.0415, .0990)) / A(.0036, .0042, .0060))); return np.stack([lip, ins, lid, nos], -1)
def headpart(name, open):
    f = lambda p, **k: head(p, open, **{**P0, **k}); v, t = grid(f, (-.1, -.165, -.12), (.1, .135, .125), .0017); comp = biggest(v, t); v, t = comp
    c = np.stack([np.abs(v[:, 0]), v[:, 1], v[:, 2]], -1); face = (v[:, 2] > .02) * ss(.075, .055, v[:, 1]); eye = ss(.030, .022, nrm(c - EY)); mo = ss(1.6, 1.0, nrm((c - A(0, -.062 - .018 * open, .085)) / A(.032, .024 + .016 * open, .03))); no = ss(1.7, 1.1, nrm((c - A(0, -.030, .1)) / A(.022, .016, .018))); k = .05 + .30 * face + .65 * np.maximum(np.maximum(eye, mo), no)
    v, t = thin(v, t, 15500, k, 1); v = relax(f, v, t); D = {}
    for n, a in dict(jaw=1., nose=1.4, lips=1.5, cheek=1.6, brow=1.6, age=1.).items(): w = onto(lambda p: f(p, **{n: a}), v, 10, .7); w = v + np.clip(w - v, -.012, .012); D[n] = (w - v) / (a - P0[n])
    ao = occlusion([(v, t)], hide=[ball(EY * A(s, 1, 1), ER) for s in (1, -1)], dist=.045, spp=96)[0]; a = np.arctan2(v[:, 0], v[:, 2]); uv = np.stack([a / (2 * np.pi) * 6, v[:, 1] * 11], -1); keep(name, v, t, m=masks(v, open), ao=ao, uv=uv, **{'d_' + n: d for n, d in D.items()})
def ball(c, r, n=24): th, ph = np.mgrid[0:n // 2 + 1, 0:n]; th = th / (n // 2) * np.pi; ph = ph / n * 2 * np.pi; v = np.stack([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)], -1).reshape(-1, 3) * r + c; return orient(v, tri(rows(n, n // 2 + 1)))
def biggest(v, t):                                                  # drop loose bits and inner shells
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    n, l = cc(coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (len(v),) * 2)); k = np.bincount(l).argmax(); m = l == k; i = np.cumsum(m) - 1; return v[m], i[t[m[t[:, 0]]]]
@part
def calm(): headpart('calm', 0)
@part
def scared(): headpart('scared', 1)
@part
def ear():                                                          # ear space: out along +x
    def f(p):
        x, y, z = p.T; e = nrm(np.stack([(y - .002) / 1.42, z + (y - .002) * .16], -1)); th = np.arctan2(z, y); bowl = .0045 + .35 * e; d = np.maximum(np.abs(x - bowl + .004) - .0016, e - .0152); rim = np.sqrt((e - .0142) ** 2 + (x - bowl - .0002) ** 2) - .0024 * (1 - .5 * ss(-.004, -.016, y)); d = smin(d, rim, .003); an = np.sqrt((e - .0092) ** 2 + (x - .0052) ** 2) - .0017 * (z < .004); d = smin(d, an + .003 * ss(-.002, .004, z), .003); d = smin(d, ell(p, (.0035, -.0185, .002), (.0030, .0062, .0056)), .005); d = smin(d, ell(p, (.0035, -.002, .0105), (.0032, .0050, .0036)), .003); return smin(d, ell(p, (-.004, 0, .002), (.0075, .0165, .0095)), .004)
    v, t = grid(f, (-.016, -.032, -.024), (.018, .032, .024), .0008); v, t = biggest(v, t); v, t = thin(v, t, 1500, None, 2); ao = occlusion([(v, t)], dist=.02)[0]; keep('ear', v, t, ao=ao, uv=v[:, [2, 1]] * 11)
@part
def neck():                                                         # neck space, joins head to collar
    n, m = 40, 14; Y = np.linspace(.098, -.075, m); v = []
    for y in Y:
        a = np.arange(n) / n * 2 * np.pi; r = .0495 + .020 * ss(-.005, -.075, y) + .004 * ss(.05, .098, y); st = .0036 * gauss(np.abs(np.abs(((a + np.pi) % (2 * np.pi)) - np.pi) - mix(.35, 1.25, ss(-.05, .09, y))), .26); ad = .0035 * gauss(((a + np.pi) % (2 * np.pi)) - np.pi, .16) * gauss(y - .022, .014); q = r + st + ad; v.append(np.stack([np.sin(a) * q * (1 + .25 * ss(-.03, -.075, y)), np.full(n, y), np.cos(a) * q * .98 - .006], -1))
    v = np.concatenate(v); v, t = orient(v, tri(rows(n, m))); a = np.arctan2(v[:, 0], v[:, 2]); keep('neck', v, t, ao=mix(.45, 1, ss(.085, .03, v[:, 1])), uv=np.stack([a / (2 * np.pi) * 4, v[:, 1] * 11], -1))

# ================================================================ clothes (root space for the trousers, joint space for the rest)
def leg(p):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1); d = path(q, [A(.082, .86, 0), A(.086, .70, .006), A(.088, .47, .004), A(.088, .36, -.008), A(.088, .12, -.004)], [.078, .068, .050, .051, .036], .02); d = smin(d, ell(q, (0, .905, -.002), (.150, .115, .112)), .05); return smin(d, ell(q, (.068, .845, -.055), (.066, .072, .058)), .04)
def bodymesh(f, lo, hi, h=.006): return grid(f, lo, hi, h)
@part
def pants():
    n = 72; hw = n // 2; top, crotch, hem = .990, .772, .118; a = np.arange(n) / n * 2 * np.pi; pr, lr = 11, 58; P = []
    for i in range(pr): y = mix(top, crotch + .020, i / (pr - 1)); w = np.interp(y, [.77, .82, .88, .93, .99], [.176, .1765, .1735, .163, .153]); dz = np.interp(y, [.77, .82, .88, .93, .99], [.122, .131, .134, .128, .124]); P.append(np.stack([np.sin(a) * w, np.full(n, y), np.cos(a) * dz - .004 + .004 * ss(.93, .84, y) * -1], -1))
    P = np.concatenate(P); nb = hw - 1; b = np.linspace(0, 1, nb + 2)[1:-1]; f0, b0 = P[(pr - 1) * n], P[(pr - 1) * n + hw]; br = f0[None] * (1 - b[:, None]) + b0[None] * b[:, None]; br[:, 1] -= .030 * np.sin(b * np.pi) ** .6; base = len(P); V = [P, br]; Q = [rows(n, pr)]; o = base + nb
    for s in (1, -1):
        ring = [(pr - 1) * n + (j if s > 0 else (n - j) % n) for j in range(hw + 1)] + [base + nb - 1 - j for j in range(nb)]; r0 = np.concatenate([P, br])[ring]; L = []
        for i in range(1, lr):
            t = i / (lr - 1); y = mix(crotch, hem, t); r = np.interp(y, [hem, .30, .46, .62, crotch], [.0585, .0590, .0615, .0705, .0815]); c = np.stack([s * (.088 + np.sin(a) * r), np.full(n, y), np.cos(a) * r * 1.03 + .001 - .004 * ss(.5, .3, y)], -1); k = ss(0, .16, t); sh = r0 + (c.mean(0) - r0.mean(0)) * A(0, 1, 0); L.append(mix(sh * A(1, 0, 1) + A(0, 1, 0) * (r0[:, 1:2] * (1 - k) + y * k - (1 - k) * t * .5 * .3), c, k))
        L = np.concatenate(L); idx = np.concatenate([np.array(ring), o + np.arange(len(L))]).reshape(lr, n); q = np.stack([idx[:-1], np.roll(idx, -1, 1)[:-1], np.roll(idx, -1, 1)[1:], idx[1:]], -1).reshape(-1, 4); Q.append(q if s > 0 else q[:, ::-1]); V.append(L); o += len(L)
    v = np.concatenate(V); q = np.concatenate(Q); v, t = orient(v, tri(q)); q = q if (t[0] == q[0, [0, 1, 2]]).all() else q[:, ::-1]; pin = np.where(v[:, 1] > .955, 1., 0); pin = np.maximum(pin, np.where(v[:, 1] < hem + .006, 1., 0)); mv = v.copy(); lo = v[:, 1] < .3; mv[lo, 1] += .006; w0 = cut(v, .95, [.118, .2, .32, .46, .60, .76, .9], [.07, .13, .08, .13, .06, .05, .0])
    s = drape(np.where(pin[:, None] > 0, v, jit(v, .0015)), q, pin, bodymesh(leg, (-.2, .08, -.16), (.2, 1.04, .16)), mv, 74, 26, stiff=14, bend=.8, mass=.35, grav=.8, rest=w0); s = smooth(s, q, 1, .35); W = np.zeros((len(s), 5)); x, y = s[:, 0], s[:, 1]                                       # hips, left thigh, left shin, right thigh, right shin
    th = ss(.905, .745, y + np.abs(x) * -.10 + .0); kn = ss(.515, .405, y); L = ss(-.020, .020, x) * th; R = (1 - ss(-.020, .020, x)) * th; W[:, 0] = 1 - th; W[:, 1] = L * (1 - kn); W[:, 2] = L * kn; W[:, 3] = R * (1 - kn); W[:, 4] = R * kn
    rest = v; ao = occlusion([(s, tri(q))], dist=.05)[0]; sd = np.sign(rest[:, 0]) ; ang = np.where(rest[:, 1] > crotch, np.arctan2(rest[:, 0], rest[:, 2]) / (2 * np.pi) * 2.2, np.arctan2(rest[:, 0] - np.where(rest[:, 0] > 0, .088, -.088), rest[:, 2]) / (2 * np.pi)); uv = np.stack([np.arctan2(np.sin(ang * 2 * np.pi), np.cos(ang * 2 * np.pi)) / (2 * np.pi) * 2, rest[:, 1] * 3.4], -1); keep('pants', s, tri(q), w=W, ao=ao, uv=uv)
def tube(prof, n, m, cap=0):                                        # rows of ellipses: prof(t) -> y, rx, rz, cx, cz
    a = np.arange(n) / n * 2 * np.pi; V = []
    for i in range(m): y, rx, rz, cx, cz = prof(i / (m - 1)); V.append(np.stack([np.sin(a) * rx + cx, np.full(n, y), np.cos(a) * rz + cz], -1))
    return np.concatenate(V), rows(n, m)
def sleevepart(name, end, n=44, m=58, lift=.026):
    def prof(t):
        y = mix(.050, end, t); dome = np.sqrt(cl(1 - (cl(y + .004) / .055) ** 2)) if y > -.004 else 1; r = np.interp(y, [end, -.40 if end < -.4 else end + .01, -.28, -.12, 0], [.0395 if end < -.4 else .0475, .0435 if end < -.4 else .0475, .0470, .0500, .0545]); return y, r * dome + 1e-4, r * dome * 1.0 + 1e-4, .002 * (y > -.1), 0
    v, q = tube(prof, n, m); v, t = orient(v, tri(q)); q = q if (t[0] == q[0, [0, 1, 2]]).all() else q[:, ::-1]; pin = np.where(v[:, 1] > -.030, 1., 0) + np.where(v[:, 1] < end + .007, 1., 0); w0 = cut(v, -.025, [-.52, -.46, -.36, -.27, -.18, -.06], [.12, .16, .15, .22, .13, .05] if end < -.4 else [.1, .1, .16, .20, .13, .05]); tw = np.interp(v[:, 1], [end, 0], [.35, 0]); w0 = np.stack([w0[:, 0] * np.cos(tw) + w0[:, 2] * np.sin(tw), w0[:, 1], -w0[:, 0] * np.sin(tw) + w0[:, 2] * np.cos(tw)], -1) * A(1.03, 1, 1.03); f = lambda p: smax(armsolid(p) , -(p[:, 1] + .56), .002) - .001
    s = drape(np.where(pin[:, None] > 0, v, jit(v)), q, pin, bodymesh(f, (-.07, -.6, -.08), (.07, .06, .08), .005), None, 60, 24, stiff=14, bend=.5, mass=.3, grav=.35, rest=w0); s = smooth(s, q, 1, .3); y = s[:, 1]; e = ss(-.33, -.23, y); uv = np.stack([np.arctan2(v[:, 0], v[:, 2]) / (2 * np.pi) * 1, v[:, 1] * 3.4], -1); ao = occlusion([(s, tri(q))], dist=.04)[0]; keep(name, s, tri(q), w=np.stack([e, 1 - e], -1), ao=ao, uv=uv)
@part
def sleeve(): sleevepart('sleeve', -.520)
@part
def sleeve_rolled(): sleevepart('sleeve_rolled', -.352, 44, 42, .014)
@part
def cuff():                                                         # a rolled cuff, elbow space
    n, k = 44, 14; a = np.arange(n) / n * 2 * np.pi; V = []
    for j in range(k): u = j / k * 2 * np.pi; r = .0480 + np.cos(u) * .0052 + .0011 * np.sin(a * 5 + 1) + .0008 * np.sin(a * 11 + u); y = -.050 + np.sin(u) * .0165 * np.abs(np.sin(u)) ** -.35 + .0016 * np.sin(a * 3 + .5) if abs(math.sin(u)) > 1e-6 else np.full(n, -.050) + .0016 * np.sin(a * 3 + .5); V.append(np.stack([np.sin(a) * r, y, np.cos(a) * r], -1))
    v = np.concatenate(V); i = np.arange(k * n).reshape(k, n); q = np.stack([i, np.roll(i, -1, 1), np.roll(np.roll(i, -1, 1), -1, 0), np.roll(i, -1, 0)], -1).reshape(-1, 4); v, t = orient(v, tri(q)); keep('cuff', v, t, ao=occlusion([(v, t)], dist=.02)[0], uv=np.stack([np.arctan2(v[:, 0], v[:, 2]) / (2 * np.pi), v[:, 1] * 3.4], -1))
SH = lambda y, k=0: (np.interp(y, [-.05, -.02, .06, .19, .27, .325, .365, .40, .425, .45], [.158, .158, .162, .176, .183, .178, .152, .108, .075, .060]) + k, np.interp(y, [-.05, -.02, .06, .19, .27, .325, .365, .40, .425, .45], [.123, .123, .125, .136, .137, .124, .099, .080, .068, .058]) + k * .9)
def torso(p):                                                       # chest space
    y = p[:, 1]; d = path(p, [A(0, -.10, 0), A(0, .06, 0), A(0, .20, .002), A(0, .27, .0)], [.112, .108, .121, .115], .04, (1.32, 1, 1)); d = smin(d, path(p, [A(-.112, .318, -.004), A(.112, .318, -.004)], [.044, .044], .02), .05); return smin(d, path(p, [A(0, .33, -.006), A(0, .47, -.002)], [.062, .046], .02), .05)
@part
def shirt():
    n, m = 84, 56; Y = np.linspace(-.055, .452, m); a = np.arange(n) / n * 2 * np.pi; V = []
    for y in Y: rx, rz = SH(y); e = np.interp(y, [.0, .25, .36], [2.2, 2.35, 2.]); c, s_ = np.cos(a), np.sin(a); V.append(np.stack([np.sign(s_) * np.abs(s_) ** (2 / e) * rx, np.full(n, y), np.sign(c) * np.abs(c) ** (2 / e) * rz - .003], -1))
    v = np.concatenate(V); q = rows(n, m); v, t = orient(v, tri(q)); q = q if (t[0] == q[0, [0, 1, 2]]).all() else q[:, ::-1]; pin = np.where(v[:, 1] > .352, 1., 0); pin = np.maximum(pin, np.where(v[:, 1] < -.040, 1., 0)); w0 = cut(v, .355, [-.05, .05, .15, .25, .35], [.16, .18, .12, .07, .03]) * A(1.02, 1, 1.02)
    s = drape(np.where(pin[:, None] > 0, v, jit(v, .002)), q, pin, bodymesh(torso, (-.22, -.2, -.17), (.22, .47, .17), .006), None, 64, 24, stiff=14, bend=1.0, mass=.3, grav=.4, rest=w0); s = smooth(s, q, 1, .35); W = np.stack([ss(-.05, .03, s[:, 1])], -1); ao = occlusion([(s, tri(q))], dist=.05)[0]; keep('shirt', s, tri(q), ao=ao, uv=np.stack([np.arctan2(v[:, 0], v[:, 2]) / (2 * np.pi) * 3, v[:, 1] * 3.4], -1))
OP = .40
def sheet(n, Y, f):                                                 # open at the front: angle runs from OP round the back to 2pi - OP
    a = np.linspace(OP, 2 * np.pi - OP, n); V = []
    for y in Y: V.append(f(a, y))
    v = np.concatenate(V); q = rows(n, len(Y), False); c = np.cross(v[q[:, 1]] - v[q[:, 0]], v[q[:, 2]] - v[q[:, 0]]); m = v[q].mean(1); return v, (q if (c * m * A(1, 0, 1)).sum() > 0 else q[:, ::-1]), a     # faces outwards
@part
def coat_top():                                                     # chest space, with a turned lapel along each front edge and a collar
    n, m = 90, 46; Y = np.linspace(-.075, .425, m)
    def f(a, y): rx, rz = SH(y, .0125 + .004 * ss(.3, .0, y)); e = 2.25; c, s_ = np.cos(a), np.sin(a); return np.stack([np.sign(s_) * np.abs(s_) ** (2 / e) * rx, np.full(len(a), y), np.sign(c) * np.abs(c) ** (2 / e) * rz * 1.03 - .003], -1)
    v, q, a = sheet(n, Y, f); pin = np.where(v[:, 1] > .352, 1., 0) + np.where(v[:, 1] < -.062, 1., 0); w0 = cut(v, .355, [-.07, .1, .2, .35], [.10, .10, .06, .02]) * A(1.02, 1, 1.02)
    b = bodymesh(lambda p: torso(p) - .016, (-.24, -.2, -.19), (.24, .47, .19), .006); s = drape(np.where(pin[:, None] > 0, v, jit(v, .002)), q, pin, b, None, 64, 24, stiff=14, bend=1.4, mass=.35, grav=.4, rest=w0); s = smooth(s, q, 1, .35); G = s.reshape(m, n, 3); e1 = np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1)); e1 /= nrm(e1)[..., None] + 1e-9; e1 *= np.sign((e1 * (G * A(1, 0, 1))).sum(-1).mean())
    V = [s]; Q = [q]; o = len(s); aa = np.linspace(OP, 2 * np.pi - OP, n); uv = [np.stack([np.repeat(aa[None], m, 0).ravel() / (2 * np.pi) * 3, v[:, 1] * 3.4], -1)]
    for side in (0, 1):                                              # lapel: the front edge folded back over the chest, widest near the collarbone
        r0 = np.searchsorted(Y, .03); R = np.arange(r0, m); K = 9; lap = []; 
        for r in R:
            y = Y[r]; w = .058 * ss(.03, .27, y) * (1 - .35 * ss(.285, .30, y) * ss(.345, .325, y)) * mix(1, .75, ss(.34, .42, y)); seg = nrm(np.diff(G[r], axis=0)).mean(); idx = np.linspace(0, w / seg, K); idx = idx if side == 0 else n - 1 - idx; i0 = np.clip(np.floor(idx).astype(int), 0, n - 2); fr = (idx - i0)[:, None]; pt = G[r, i0] * (1 - fr) + G[r, i0 + 1] * fr; nn = e1[r, i0]; lf = .0035 + .0050 * np.sin(np.linspace(.0, 1, K) * np.pi * .75) ** .7 * ss(.03, .10, y); lf[0] = .0012; lap.append(pt + nn * lf[:, None])
        L = np.concatenate(lap); V.append(L); qq = rows(K, len(R), False, o); Q.append(qq[:, ::-1] if side == 0 else qq); o += len(L); uv.append(np.stack([np.tile(np.linspace(0, .06, K), len(R)) * 3, np.repeat(Y[R], K) * 3.4], -1))
    K = 9; col = []; top = G[-1]; base = np.concatenate([top]); 
    for j in range(K): u = j / (K - 1); h = np.sin(u * np.pi * .5) * .030 if u < .5 else .0212 + (.030 - .0212) * np.sin((u - .5) * 2 * np.pi * .5) - (u - .5) * 2 * .048; out = -.004 + .020 * u ** 1.6; ax = base * A(1, 0, 1); ax /= nrm(ax)[:, None]; endf = ss(0, 6, np.minimum(np.arange(n), n - 1 - np.arange(n)))[:, None]; col.append(base + ax * out + A(0, 1, 0) * h * (.55 + .45 * endf))
    col = np.concatenate(col); V.append(col); Q.append(rows(n, K, False, o)); uv.append(np.stack([np.tile(aa, K) / (2 * np.pi) * 3, np.repeat(np.linspace(0, .08, K), n) * 3.4], -1)); v = np.concatenate(V); t = tri(np.concatenate(Q)); keep('coat_top', v, t, ao=np.maximum(occlusion([(v, t)], hide=[bodymesh(torso, (-.22, -.2, -.17), (.22, .47, .17), .01)], dist=.05)[0], .35), uv=np.concatenate(uv))
@part
def skirt():                                                        # hangs from the waist; skirt space is .06 above the hips
    n, m = 110, 46; Y = np.linspace(.03, -.46, m); f = lambda a, y: np.stack([np.sin(a) * (np.interp(y, [-.46, -.15, .03], [.270, .232, .188])), np.full(len(a), y), np.cos(a) * np.interp(y, [-.46, -.15, .03], [.228, .188, .152])], -1); v, q, a = sheet(n, Y, f)
    v = v * (1 + .0) ; w = ss(.0, -.2, v[:, 1])[:, None] * (np.sin(np.tile(a, m) * 9 + 1)[:, None] * .010 + np.sin(np.tile(a, m) * 15)[:, None] * .004); v = v + w * v * A(1, 0, 1) / .2; pin = np.where(v[:, 1] > .008, 1., 0); mv = v.copy(); top = v[:, 1] > .008; mv[top] *= A(1.0, 1, 1.0)
    b = bodymesh(lambda p: leg(p + A(0, .94, 0)) - .027, (-.23, -.7, -.2), (.23, .12, .2), .007); s = drape(v, q, pin, b, mv, 90, 40, stiff=7, bend=.35, mass=.4, grav=1.4); s = smooth(s, q, 1, .35); s[:, 1] = s[:, 1] * (.46 / -s[:, 1].min()); t = tri(q); keep('skirt', s, t, ao=np.maximum(occlusion([(s, t)], hide=[b], dist=.07)[0], .3), uv=np.stack([np.tile(a, m) / (2 * np.pi) * 3, v[:, 1] * 3.4], -1))

# ================================================================ shoes (ankle space: the sole is .09 below)
def last(p, k=0): x, y, z = p.T; X = x - .006 * ss(.02, .11, z) * 1; q = np.stack([X, y, z], -1); d = ell(q, (0, -.050, .092), (.0465, .034, .068)); d = smin(d, ell(q, (0, -.046, -.012), (.0385, .044, .050)), .03); return smin(d, path(q, [A(0, -.028, .080), A(0, .002, .026), A(0, .030, .0)], [.030, .037, .0385], .02), .035) - k
outline = lambda x, z: np.sqrt((np.abs(x - .006 * ss(.02, .11, z)) / np.interp(z, [-.064, -.03, .03, .09, .165], [.0395, .041, .0385, .0505, .040])) ** 2.4 + np.abs((z - .049) / .1135) ** 2.6 * 1.) - 1
def shoe(name, boot):
    top = .135 if boot else .040
    def up(p):
        x, y, z = p.T; d = last(p)
        if boot: d = smin(d, path(p, [A(0, -.02, -.004), A(0, .05, -.006), A(0, top, -.008)], [.044, .0475, .0515], .02), .03)
        d = np.maximum(d, -(y + .083)); inn = path(p, [A(0, .0, .0), A(0, top + .03, -.006)], [.030, .045 if boot else .034], .01); d = smax(d, y - top + .004 * np.sin(z * 40) * (not boot) - .010 * gauss(z + .035, .022) * (not boot), .006); d = smax(d, -inn, .005) ; d = d - .0030 * gauss(nrm(np.stack([(y - top + .006), 0 * y], -1)), .008)       # padded collar
        ln = lambda f, w=.0011: .0013 * gauss(f, w); toe = z - .118 - .012 * np.abs(x) / .04; d = d + ln(toe) * (y > -.07); d = d - .0010 * ss(.0, .004, toe) + ln(z + .018 - (y + .03) * .55) * (y < .02) + ln(np.abs(x) - (.016 + .10 * (.075 - z) * .12)) * (z > .022) * (z < .10) * (y > -.03) * (1 if not boot else .8); d = d + .0020 * (gauss(y + .004 - (.055 - z) * .25, .004) + gauss(y + .016 - (.085 - z) * .2, .004)) * ss(.0, .006, np.abs(x) - .012) * gauss(z - .055, .03) * .5; return d
    def so(p): x, y, z = p.T; e = outline(x, z) * .042; b = -.0905 + .012 * ss(.12, .17, z) ** 2 + .004 * ss(-.045, -.066, z); h = np.maximum(y + (.062 if not boot else .060) + .004 * ss(.05, -.02, z) * -1, b - y); d = smax(e - .0015, h, .005); d = d + .0016 * gauss(y + .0745, .0012) ; tread = .0035 * (np.cos(z * 420) > .25) * (y < b + .004); return d + tread * (e < -.002)
    U_, tu = grid(up, (-.065, -.095, -.075), (.07, top + .02, .18), .0019); U_, tu = biggest(U_, tu); U_, tu = thin(U_, tu, 4600 if boot else 4200, None, 1); S_, ts = grid(so, (-.065, -.1, -.08), (.07, -.045, .185), .0019); S_, ts = thin(*biggest(S_, ts), 2200, None, 1); LV = []; LT = []; o = 0; nl = 7 if boot else 5; zz = np.linspace(.083, .034, nl) if not boot else None
    for i in range(nl):                                             # laces lie on the tongue
        if boot: yy = mix(-.012, .118, i / (nl - 1)); z0 = .075 - .055 * ss(-.012, .04, yy)
        else: z0 = zz[i]; yy = None
        for s in ((1, -1) if i < nl - 1 else (1,)):
            t = np.linspace(-1, 1, 15); x = t * (.0195 if not boot else .021); P = np.stack([x, np.full(15, .05 if yy is None else yy), np.full(15, z0)], -1); 
            if yy is None: P[:, 2] += s * t * .0055
            else: P[:, 1] += s * t * .0075
            g = A(0, .55, 1.) if boot and yy > .02 else A(0, 1., .35); P = P + g / np.linalg.norm(g) * .05; g = g / np.linalg.norm(g)
            for _ in range(40): P = P - g * (up(P)[:, None] - .0012) * .8
            tg = np.gradient(P, axis=0); tg /= nrm(tg)[:, None]; sd = np.cross(tg, g); sd /= nrm(sd)[:, None]; u_ = np.cross(sd, tg); an = np.arange(6) / 6 * 2 * np.pi; ring = P[:, None] + np.cos(an)[None, :, None] * sd[:, None] * .0030 + np.sin(an)[None, :, None] * u_[:, None] * .0016 + (u_ * .0008 * (s + 1))[:, None]; lv, lt = orient(ring.reshape(-1, 3), tri(rows(6, 15))); LV.append(lv); LT.append(lt + o); o += len(lv)
    LV = np.concatenate(LV); LT = np.concatenate(LT); a1, a2, a3 = occlusion([(U_, tu), (S_, ts), (LV, LT)], dist=.03); v = np.concatenate([U_, S_, LV]); t = [tu, ts + len(U_), LT + len(U_) + len(S_)]; keep(name, v, None, [('upper', t[0]), ('sole', t[1]), ('lace', t[2])], ao=np.concatenate([a1, a2, a3]), uv=np.stack([v[:, 0] * 4 + v[:, 1] * 2, v[:, 2] * 4 + v[:, 1] * 2], -1))
@part
def sneaker(): shoe('sneaker', 0)
@part
def boot(): shoe('boot', 1)

# ================================================================ pack everything into one small file
def pack():
    hdr = {}; buf = bytearray()
    def put(a, ty): 
        while len(buf) % 4: buf.append(0)
        o = len(buf); buf.extend(a.astype(ty).tobytes()); return o
    for n in PART:
        z = np.load(f'{TMP}/{n}.npz'); v, t = z['v'], z['t']; e = {'n': len(v), 'i': [put(t.ravel(), '<u2'), t.size], 'g': json.loads(str(z['r']))}; assert len(v) < 65536
        c = (v.max(0) + v.min(0)) / 2; s = float(np.abs(v - c).max()) * 1.0001; e['p'] = [put(np.round((v - c) / s * 32767), '<i2'), s, *[round(float(x), 7) for x in c]]; uv = z['uv']; us = float(np.abs(uv).max()) * 1.0001; e['uv'] = [put(np.round(uv / us * 32767), '<i2'), us]; e['ao'] = put(np.round(cl(z['ao']) * 255), 'u1')
        if 'm' in z: e['m'] = [put(np.round(cl(z['m']) * 255), 'u1'), z['m'].shape[1]]
        if 'w' in z:
            w = z['w']; k = np.argsort(-w, 1)[:, :4]; k = np.pad(k, ((0, 0), (0, 4 - k.shape[1]))) if k.shape[1] < 4 else k; q = np.take_along_axis(w, k, 1); 
            if w.shape[1] < 4: q[:, w.shape[1]:] = 0
            q /= q.sum(1, keepdims=True); e['w'] = [put(k, 'u1'), put(np.round(q * 255), 'u1')]
        D = [x for x in z.files if x.startswith('d_')]
        if D: e['d'] = {x[2:]: (lambda d, s: [put(np.round(d / s * 32767), '<i2'), s])(z[x], float(np.abs(z[x]).max()) * 1.0001) for x in D}
        hdr[n] = e
    h = json.dumps(hdr, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(HERE + '/../body.bin', 'wb').write(len(h).to_bytes(4, 'little') + h + bytes(buf)); print('body.bin', len(h) + len(buf))
if __name__ == '__main__':
    for n in sys.argv[1:] or PART:
        if n != 'pack': PART[n]()
    if len(sys.argv) < 2 or 'pack' in sys.argv: pack()
