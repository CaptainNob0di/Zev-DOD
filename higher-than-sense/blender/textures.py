"""Surface textures for Higher Than Sense, modelled and rendered in Blender (Cycles).
   python3 textures.py [name ...]      needs: pip install bpy scipy pillow
Each surface is a real relief (and for sugar, knit, canvas and denim real objects) one tile wide, wrapped at the edges.
Cycles renders the true surface normals and ambient occlusion from straight above; colour and roughness are painted from the same relief.
Output: ../tex/1k and ../tex/512, <name>_a (colour) _n (normal) _r (occlusion, roughness) .webp. Row 0 is v = 0."""
import sys, os, math, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as gf, map_coordinates
from PIL import Image
import bpy
N = int(os.environ.get('N', 1024)); HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('OUT', HERE + '/../tex')
V, U = np.mgrid[0:N, 0:N] / N
cl = lambda x: np.clip(x, 0, 1); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(cl((x - a) / (b - a))); mix = lambda a, b, t: a + (b - a) * t
g = lambda x, s: gf(x, s * N / 1024, mode='wrap')
def gn(pu, pv=None, seed=0, u=U, v=V):                          # periodic gradient noise, about -1..1
    pv = pv or pu; r = np.random.RandomState(seed + 17); a = r.rand(pv, pu) * 2 * np.pi; gx, gy = np.cos(a), np.sin(a); x, y = (u % 1) * pu, (v % 1) * pv; xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - xi, y - yi
    d = lambda i, j: gx[(yi + j) % pv, (xi + i) % pu] * (fx - i) + gy[(yi + j) % pv, (xi + i) % pu] * (fy - j); s = lambda t: t ** 3 * (t * (t * 6 - 15) + 10); p, q = s(fx), s(fy)
    return mix(mix(d(0, 0), d(1, 0), p), mix(d(0, 1), d(1, 1), p), q) * 1.5
def fb(pu, pv=None, n=5, seed=0, gain=.5, ridge=False, u=U, v=V):
    pv = pv or pu; t = 0; a = 1; w = 0
    for i in range(n):
        if pu > N / 2 or pv > N / 2: break
        q = gn(pu, pv, seed + i * 7, u, v); t = t + a * ((1 - 2 * abs(q)) if ridge else q); w += a; a *= gain; pu *= 2; pv *= 2
    return t / w
def pts(n, seed, relax=0):                                         # wrapped random points, optionally evened out
    p = np.random.RandomState(seed).rand(n, 2)
    for _ in range(relax):
        q = np.random.RandomState(seed + 5).rand(n * 40, 2); i = cKDTree(p, boxsize=1).query(q)[1]; o = q - p[i]; o -= np.round(o); c = np.maximum(np.bincount(i, minlength=n), 1); p = (p + np.stack([np.bincount(i, o[:, k], n) / c for k in (0, 1)], 1)) % 1
    return p
def near(p, k=2, u=U, v=V): d, i = cKDTree(p % 1, boxsize=1).query(np.stack([u % 1, v % 1], -1), k=k, workers=-1); return d, i
warp = lambda s, p=4, n=4, seed=50: (U + fb(p, n=n, seed=seed) * s, V + fb(p, n=n, seed=seed + 31) * s)
gray = lambda c, t=(1, 1, 1): np.stack([c * t[0], c * t[1], c * t[2]], -1)
def cracks(p, seed, w, lo=.05, hi=.25, wv=.05):                    # sparse, tapering hairline cracks
    u, v = warp(wv, 5, 6, seed); d, i = near(pts(p, seed, 2), 2, u, v); e = d[..., 1] - d[..., 0]; m = sm(lo, hi, fb(3, n=3, seed=seed + 3)); return (1 - sm(0, w, e)) * m, (1 - sm(0, w * 7, e)) * m
def scratches(n, seed, lmin=.03, lmax=.25, ang=None, w=.7):
    r = np.random.RandomState(seed); im = np.zeros((N, N))
    for _ in range(n):
        x, y = r.rand(2); a = r.rand() * 6.28 if ang is None else ang + r.randn() * .12; L = r.uniform(lmin, lmax); k = int(L * N * 2); t = np.linspace(0, 1, k); b = r.randn() * .15; px = (x + np.cos(a + b * t) * L * t) * N; py = (y + np.sin(a + b * t) * L * t) * N; s = r.uniform(.3, 1) * np.sin(t * np.pi) ** .5
        np.maximum.at(im, (py.astype(int) % N, px.astype(int) % N), s)
    return cl(g(im, w) * 2.2)

S = {}
def surf(f): S[f.__name__.strip('_')] = f; return f
# each returns height (tile widths), colour, roughness, and options
@surf
def conc():
    f = fb(3, n=7, seed=1); sand = fb(180, n=2, seed=4); lift = fb(5, 40, 4, 9); d, i = near(pts(900, 3), 1); r = np.random.RandomState(8).rand(900) ** 5 * .011 + .0012; hole = np.sqrt(cl(1 - (d / r[i]) ** 2)) * (fb(4, n=2, seed=70)[...] > -.25); ck, soft = cracks(9, 12, .0022, .12, .4); d2, i2 = near(pts(5200, 6), 1); ag = sm(.0075, .004, d2) * sm(.1, .45, fb(5, n=5, seed=22)); tone = np.random.RandomState(3).rand(5200)[i2]
    trow = fb(4, 14, 5, 40, u=U + V * 1, v=V); h = f * .008 + sand * .0008 + lift * .0012 + trow * .0012 - hole * .008 * r[i] / .008 - ck * .006 + ag * .0008
    c = .76 + f * .16 + trow * .07 + sand * .05 - hole * .2 - ck * .34 - soft * .07 + ag * (tone - .5) * .26 - cl(fb(16, 2, 4, 60)) * .12
    return h, np.stack([c, c * (.985 + f * .01), c * (.955 + f * .035)], -1), .84 + sand * .08 - trow * .08, {}
@surf
def rust():
    u, v = warp(.03, 8, 5); m = fb(3, n=7, seed=5, gain=.62, u=u, v=v); edge = m + .12 * fb(40, n=3, seed=9); chip = sm(.3, .325, edge); bloom = sm(.13, .32, edge); fl = fb(60, n=4, seed=14); layer = fb(12, n=6, seed=15, ridge=True); orange = fb(24, n=3, seed=2); sc = scratches(70, 3); d, i = near(pts(260, 31), 1); blis = sm(.007, .0, d) * sm(.0, .2, m) * (1 - chip)
    drip = np.zeros((N, N)); src = cl(bloom - .1)
    for k in range(70): drip = np.maximum(drip * .972, np.roll(src, -k * N // 512, 0) * (1 - k / 70)) # rust washed downwards
    drip = g(drip * (.5 + .5 * fb(70, 2, 2, 8)), 1.5) * (1 - chip)
    h = orange * .0004 + blis * .003 + (1 - chip) * .0045 + chip * (fl * .0022 + layer * .0022) - sc * .001 + fb(3, n=3, seed=77) * .004
    p = .93 + orange * .025 - cl(fb(24, 2, 4, 20)) * .09 + sc * .05; k = .34 + fl * .16 + layer * .13; pc = np.stack([p * (1 - bloom * .05 - drip * .14), p * (1 - bloom * .2 - drip * .36), p * (1 - bloom * .3 - drip * .52)], -1); rc = np.stack([k * 1.25 + .04, k * .7 + .01, k * .4], -1)
    return h, mix(pc, rc, chip[..., None]), mix(.36 + cl(fb(24, 2, 4, 20)) * .3 + sc * .2 + drip * .35 + orange * .03, .93, chip), {'ao': .02}
@surf
def wood():
    n = 5; pl = np.floor(V * n).astype(int); fy = (V * n) % 1; R = np.random.RandomState(4); off = R.rand(n)[pl]; tint = R.rand(n)[pl]; U2 = U + off; e = np.minimum(fy, 1 - fy) / n; joint = np.abs(((U + off * 1.7) % 1) - .5); e = np.minimum(e, joint)
    col = h = 0; wv = fb(2, 5, 4, 11, u=U2, v=V + off); kp = np.array([[R.rand(), (j + .3 + .4 * R.rand()) / n] for j in range(n) for _ in range(2)]); d, i = near(kp, 1, U, V); a = np.array([0, 1, 0, 0, 0, 0, .8, 0, 0, 1.])[i]; kn = np.exp(-(d / .024) ** 2) * a; bend = np.exp(-(d / .055) ** 2) * a
    ph = (V * 26 + wv * .75 + off * 9) + bend * 1.15; ring = (ph % 1); late = sm(.35, .93, ring) * (1 - sm(.94, 1, ring)); fib = fb(7, 220, 3, 21, u=U2 + V * 0); pore = sm(.42, .7, gn(26, 380, 5, u=U2)) ; fine = gn(12, 480, 9, u=U2); split = sm(.6, .72, fb(3, 60, 3, 33, u=U2)) * sm(.0, .3, fb(3, 5, 2, 35))
    edge = 1 - sm(.0, .0055, e); gap = 1 - sm(.0012, .0026, e); nx = np.abs(((U + off * 1.7) % 1) - .5) - .018; nail = 1e9
    for q in (.25, .75): nail = np.minimum(nail, np.hypot(nx, (fy - q) / n))
    nl = sm(.0062, .0052, nail)
    h = late * .0011 + fib * .0008 - pore * .0011 - split * .004 - edge ** 2 * .006 - gap * .02 + kn * .0012 + fb(3, 12, 3, 3, u=U2) * .002 - nl * .0018 + (off - .5) * .003
    c = .66 + (tint - .5) * .16 - late * .17 + fib * .12 + fine * .035 - pore * .13 - split * .3 + fb(4, n=5, seed=41) * .09 - kn * .34 - (1 - sm(.0, .013, abs(d - .026))) * a * .12
    c *= (1 - gap * .8) * (1 - edge * .22); rgb = np.stack([c, c * (.79 - late * .05 - kn * .1), c * (.6 - late * .08 - kn * .14)], -1); rgb = mix(rgb, gray(np.full((N, N), .22), (1, .94, .9)), nl[..., None])
    return h, rgb, .68 - late * .1 + fib * .12 + pore * .1 + gap * .2 - nl * .2, {'ao': .02}
@surf
def brush():
    a = fb(3, 300, 2, 1); b = gn(7, 480, 5); f = fb(5, n=6, seed=8); sm1 = sm(.05, .5, fb(4, n=5, seed=18)); sc = scratches(130, 5, .02, .2, 0, .6) * .8 + scratches(26, 6); dent = -np.exp(-(near(pts(14, 9), 1)[0] / .02) ** 2); spot = sm(.32, .42, fb(26, n=4, seed=12)) * sm(.1, .4, f)
    return a * .0005 + b * .00035 - sc * .0011 + dent * .0014 + f * .002 - spot * .0004, gray(.85 + a * .05 + b * .035 + f * .05 - spot * .16 + sc * .07 - sm1 * .03, (1, .997, .99)), .5 + a * .09 + b * .07 + sm1 * .17 + spot * .24 + sc * .08 - f * .1, {}
@surf
def toast():
    f = fb(4, n=6, seed=1); h = f * .012 + fb(50, n=3, seed=3) * .0022; hole = 0; R = np.random.RandomState(6)
    for n, r0, r1, s in ((260, .012, .03, 1), (1500, .005, .012, 2), (6500, .002, .0052, 3)):
        p = pts(n, s, 1); r = r0 + (r1 - r0) * R.rand(n) ** 2.2; el = 1 + R.rand(n) * .7; d, i = near(p, 3, *warp(.006, 24, 3, 90 + s))
        for k in range(3): rr = r[i[..., k]]; q = cl(1 - (d[..., k] / rr) ** 2); hole = np.maximum(hole, np.sqrt(q) * rr)
    wall = fb(120, n=2, seed=44); h = h - hole * 1.05; br = sm(-.12, .42, f + fb(14, n=4, seed=7) * .3) * sm(.02, .0, hole); c = 1 - br * .3 + wall * .05 - cl(hole / .02) * .16; k = cl(hole / .012)
    return h, np.stack([c, c * (.915 - br * .14 - k * .07), c * (.775 - br * .2 - k * .16)], -1), .9 - br * .12, {'ao': .035}
@surf
def paper():
    fbr = np.zeros((N, N)); R = np.random.RandomState(2)
    fbr = scratches(2600, 7, .01, .06, None, .8); f = fb(5, n=6, seed=4); pulp = fb(60, n=4, seed=5); u, v = warp(.05, 3, 3, 61); d, _ = near(pts(16, 21, 1), 2, u, v); fold = (d[..., 1] - d[..., 0]); cre = 1 - sm(0, .012, fold); fox = sm(.34, .55, fb(9, n=5, seed=14)); laid = np.sin(V * 2 * np.pi * 90) * .5
    return fbr * .0005 + pulp * .0011 - cre * .0006 * sm(-.1, .3, fb(3, n=2, seed=66)) + d[..., 0] * .008 + laid * .00018, (lambda c: np.stack([c, c * (.975 - fox * .05), c * (.905 - fox * .14)], -1))(.87 + fbr * .03 + pulp * .035 + f * .04 - cre * .012 - fox * .07 + laid * .008), .9 + pulp * .05, {}
@surf
def stone():
    u, v = warp(.09, 3, 5, 5); base = fb(3, n=7, seed=1, u=u, v=v); d, i = near(pts(26, 8, 1), 2, *warp(.07, 5, 6, 15)); R = np.random.RandomState(9); k = i[..., 0]; tilt = (R.randn(26)[k] * ((U - pts(26, 8, 1)[k][..., 0] + .5) % 1 - .5) + R.randn(26)[k] * ((V - pts(26, 8, 1)[k][..., 1] + .5) % 1 - .5)); e = d[..., 1] - d[..., 0]; fac = (1 - sm(0, .03, e)) * sm(-.05, .3, fb(3, n=3, seed=91)) * .55; ter = base * 5; st = (np.floor(ter) + sm(.55, 1, ter % 1)) / 5
    gr = fb(70, n=4, seed=22); pit = near(pts(2600, 4), 1); pt = sm(.006, .001, pit[0]) * (np.random.RandomState(1).rand(2600)[pit[1]] > .55); ck, soft = cracks(11, 33, .0024, -.05, .3); q = sm(.26, .32, fb(90, n=2, seed=71)); li = sm(.3, .36, fb(10, n=6, seed=83, gain=.62)) * sm(.0, .3, fb(3, n=2, seed=86))
    h = base * .014 + st * .012 + tilt * .03 + g(fb(5, 9, 6, 61, ridge=True), 1) * .012 - fac * .004 + gr * .0028 - pt * .003 - ck * .007; c = .66 + base * .15 + (st - base) * .2 + gr * .14 + fb(5, 9, 6, 61, ridge=True) * .1 - fac * .05 - pt * .13 - ck * .28 - soft * .05 + q * .1 + li * .13
    return h, np.stack([c, c * (.985 + li * .02), c * (.95 - li * .06 + base * .03)], -1), .86 + gr * .1 + li * .06, {'ao': .06}
@surf
def ice():
    f = fb(3, n=6, seed=2); lay = 0; halo = 0
    for p, s, w in ((7, 3, .0035), (13, 8, .002), (24, 15, .0012)):
        d, _ = near(pts(p, s), 2, *warp(.03, 6, 4, s)); e = d[..., 1] - d[..., 0]; m = sm(-.15, .25, fb(4, n=3, seed=s + 60)); lay = np.maximum(lay, (1 - sm(0, w, e)) * m); halo = np.maximum(halo, (1 - sm(0, .035, e)) * m * (.5 + .5 * fb(30, n=3, seed=s)))
    d, i = near(pts(1500, 9), 1); r = np.random.RandomState(4).rand(1500)[i] ** 3 * .0075 + .0008; bub = np.sqrt(cl(1 - (d / r) ** 2)) * (fb(5, n=3, seed=31) > 0); fr = sm(.12, .5, fb(7, n=7, seed=21, gain=.6)); nd = fb(26, n=5, seed=51, ridge=True) * fr
    h = f * .009 + fb(9, n=3, seed=5) * .003 - lay * .0025 + fr * .0012 + nd * .0014 + bub * .0008; c = .75 + f * .1 + lay * .2 + halo * .13 + bub * .15 + fr * .13 + nd * .05
    return h, np.stack([c * (.86 + fr * .1 + lay * .05), c * (.955 + fr * .02), c * 1.02], -1), .09 + fr * .5 + lay * .3 + nd * .1, {}
@surf
def coral():
    n = 420; p = pts(n, 6, 5); u, v = warp(.012, 7, 3, 3); d, i = near(p, 2, u, v); R = np.random.RandomState(3); k = i[..., 0]; r = d[..., 0] / (d[..., 0] + d[..., 1]) * 2; dx = (u - p[k][..., 0] + .5) % 1 - .5; dy = (v - p[k][..., 1] + .5) % 1 - .5; a = np.arctan2(dy, dx); nn = R.randint(9, 14, n)[k]; sep = np.cos(a * nn + R.rand(n)[k] * 6) * .5 + .5; rim = np.exp(-((r - .74) / .13) ** 2); cup = sm(.7, .15, r); size = cl(d[..., 1] / .03)
    ridge = sep ** 2 * sm(.12, .4, r) * sm(1, .7, r); f = fb(4, n=5, seed=4); gr = fb(150, n=2, seed=8); col = np.exp(-(r / .13) ** 2); wall = sm(.88, 1, r)
    h = (rim * .013 - cup * .014 + ridge * .006 + col * .006 - wall * .008) * size + f * .016 + gr * .0012; c = .76 + f * .13 + rim * .12 - cup * .14 + ridge * .13 + col * .1 + gr * .07 - wall * .09
    return h, np.stack([c, c * (.97 - cup * .06), c * (.98 - cup * .02)], -1), .7 + gr * .1 - cup * .1, {'ao': .03}
@surf
def brick():
    ny, nx = 12, 5; row = np.floor(V * ny).astype(int); wu, wv = fb(30, n=3, seed=3) * .0022, fb(30, n=3, seed=4) * .0022; x = (U + wu) * nx + (row % 2) * .5; kx = np.floor(x).astype(int) % nx; R = np.random.RandomState(7); t = lambda s: np.random.RandomState(s).rand(ny, nx)[row, kx]
    ex = (np.minimum(x % 1, 1 - x % 1)) / nx; yy = (V * ny) % 1; ey = np.minimum(yy, 1 - yy) / ny + wv; m = .0062; q = np.hypot(cl(1 - (ex - m) / .008), cl(1 - (ey - m) / .008)); cn = .0045 * cl(fb(26, n=4, seed=12)); inside = np.minimum(ex, ey) - m - cn * 2.2; b = sm(0, .0045, inside); mort = 1 - sm(-.0008, .0012, inside)
    gg = fb(70, n=4, seed=22); drag = fb(6, 110, 3, 25); pit = near(pts(3800, 5), 1); pr = np.random.RandomState(6).rand(3800)[pit[1]]; pt = sm(1, .3, pit[0] / (.0014 + .0046 * pr ** 3)) * (pr > .45); ck, _ = cracks(30, 41, .0014, .25, .5); sag = fb(8, n=4, seed=31)
    tx = ((x % 1) - .5) * (t(1) - .5) + (yy - .5) * (t(2) - .5); h = b * (.0125 + t(3) * .0035 + tx * .009) + (gg * .0013 + drag * .0009 - pt * .0032 - ck * .004) * b + mort * (gg * .002 + sag * .0015); burn = sm(.72, .95, t(4)); ef = cl(fb(4, n=6, seed=51) - .08) * .55
    c = .66 + (t(5) - .5) * .2 + gg * .13 + drag * .06 - pt * .16 - ck * .2 - burn * .2 + sag * .05; hue = t(6) - .5; bc = np.stack([c, c * (.51 + hue * .08 + burn * .1), c * (.385 + hue * .05 + burn * .16)], -1); mc = .63 + gg * .14 + sag * .07; bc = bc + ef[..., None] * (.8 - bc)
    return h, mix(bc, np.stack([mc, mc * .955, mc * .89], -1), mort[..., None]), .87 + gg * .08 - burn * .12, {'ao': .02}
@surf
def skin():
    f = fb(3, n=6, seed=3); wr = fb(4, 46, 4, 11, u=U, v=V + fb(4, n=2, seed=5) * .03); po = near(pts(5200, 9, 1), 1)[0]; pore = sm(.0045, .001, po); sc = scratches(46, 12, .06, .4, .3, 1.1); nb = 170; p = pts(nb, 14); cx = pts(5, 77); keep = near(cx, 1, p[:, 0], p[:, 1])[0] < .15; p = p[keep]; d, i = near(p, 1, *warp(.003, 30, 2, 9)); r = (.007 + .012 * np.random.RandomState(4).rand(len(p)))[i]; q = d / r; bar = sm(1.12, .72, q); crat = sm(.36, .18, q); dx = (U - p[i][..., 0] + .5) % 1 - .5; dy = (V - p[i][..., 1] + .5) % 1 - .5; rib = np.cos(np.arctan2(dy, dx) * 6) * .5 + .5; mott = sm(.0, .4, fb(9, n=5, seed=41))
    h = f * .008 + wr * .0022 - pore * .0007 - sc * .0012 + bar * r * (.75 + rib * .25) * .9 - crat * r * .9; c = .76 + f * .15 + wr * .05 - pore * .05 + sc * .17 + mott * .07 + bar * (.13 + rib * .06) - crat * .42 - sm(1.5, 1.05, q) * (1 - bar) * .14
    return h, np.stack([c, c * (1 + bar * .0), c * (.995 - bar * .07)], -1), .34 + f * .1 + bar * .5 + sc * .12 - wr * .08, {'ao': .03}
@surf
def salt():
    d, i = near(pts(46, 5, 3), 2, *warp(.035, 6, 6, 5)); e = d[..., 1] - d[..., 0]; w = .012 + .008 * fb(9, n=2, seed=3); rg = 1 - sm(.0, w, e); rg2 = 1 - sm(0, .05, e); f = fb(3, n=5, seed=2); gg = fb(70, n=4, seed=8); crust = fb(24, n=5, seed=12, ridge=True); wet = 1 - sm(-.14, .06, f + rg2 * .28); fl = cracks(210, 19, .0016, -.1, .2, .015)[0] * (1 - rg2)
    h = (rg * .011 * (.7 + crust * .5) + rg2 * .006 + gg * .0026 + crust * .0022 * rg2 - fl * .002) * (1 - wet * .93); c = .77 + rg * .15 + gg * .09 + crust * rg2 * .07 - wet * .15 + f * .08 - fl * .1 * (1 - wet)
    return h, np.stack([c, c * (.972 - wet * .01), c * (.945 - wet * .02)], -1), mix(.62 + gg * .16, .05, wet), {'ao': .03}
@surf
def drape():                                                      # soft garment cloth: fine weave plus wrinkles that pull and relax
    u, v = warp(.12, 3, 3, 3); w1 = fb(4, 7, 3, 11, ridge=True, u=u, v=v); w2 = fb(9, 14, 3, 21, ridge=True, u=u, v=v); f = fb(5, n=4, seed=8); T = 128; x, y = U * T, V * T; tw = np.cos((x + y) * np.pi) * .5; th = np.abs(np.sin(x * np.pi)) ** .6 * (.5 + tw) + np.abs(np.sin(y * np.pi)) ** .6 * (.5 - tw); fz = fb(256, n=1, seed=7); wr = np.maximum(w1, 0) ** 1.4 * .5 + np.maximum(w2, 0) ** 1.5 * .2
    return g(wr, 3) * .017 + th * .0009 + f * .004 + fz * .0002, gray(.84 + th * .045 + f * .04 + g(wr, 3) * .06 + fz * .03), .93 + fz * .05, {'ao': .03}
@surf
def leather():
    d, _ = near(pts(5200, 2, 2), 2, *warp(.012, 14, 4, 6)); e = (d[..., 1] - d[..., 0]) / (d[..., 1] + 1e-6); peb = sm(0, .42, e); f = fb(4, n=5, seed=3); cr = 1 - sm(.0, .05, np.abs(fb(5, 9, 5, 21, u=U + fb(4, n=2, seed=1) * .05))); sc = scratches(60, 4, .02, .12); wear = sm(.05, .5, fb(5, n=5, seed=31))
    return peb * .0016 - cr * .0016 + f * .004 - sc * .0006, gray(.84 + peb * .06 - cr * .1 + f * .06 + wear * .06 + sc * .06, (1, .985, .965)), .5 - peb * .07 + cr * .12 + wear * .14 + sc * .1, {'ao': .012}
@surf
def pores():                                                      # human skin, near enough neutral in colour so every tone keeps its own
    d, _ = near(pts(3600, 2, 3), 2, *warp(.01, 16, 3, 6)); e = (d[..., 1] - d[..., 0]) / (d[..., 1] + 1e-6); cell = sm(0, .5, e); po = sm(.0052, .0012, near(pts(2300, 7, 2), 1)[0]); f = fb(6, n=5, seed=9); line = 1 - sm(0, .09, np.abs(fb(14, n=3, seed=15)))
    return cell * .0009 - po * .0016 - line * .0005 + f * .0012, np.stack([.965 + f * .035 - po * .05 + cell * .01, .955 + f * .05 - po * .075 + cell * .01, .95 + f * .05 - po * .08 + cell * .01], -1), .5 + po * .16 - cell * .05 + f * .12, {'ao': .008}
@surf
def hair():
    x = U + fb(3, 4, 3, 5) * .02; cl1 = gn(26, 3, 2, u=x); s1 = fb(150, 3, 2, 8, u=x); s2 = gn(420, 4, 12, u=x); lock = np.abs(np.sin((x * 14 + cl1 * .25) * np.pi)) ** .7
    return lock * .006 + s1 * .0032 + s2 * .0012, gray(.74 + s1 * .24 + s2 * .13 + lock * .12), .5 + s1 * .12 - lock * .05, {'ao': .015}

@surf
def coils():                                                      # short coily hair: layer on layer of small loose rings
    h = np.zeros((N, N)) - .02; R = np.random.RandomState(5); f = fb(6, n=3, seed=3)
    for n, s in ((900, 1), (900, 2), (900, 3), (900, 4), (900, 6)):
        p = pts(n, s); d, i = near(p, 4, *warp(.006, 20, 2, 70 + s)); rr = .010 + .008 * R.rand(n); lift = R.rand(n) * .012; tl = R.rand(n) * 6.28
        for k in range(4): j = i[..., k]; r = rr[j]; t = cl(1 - ((d[..., k] - r) / .0036) ** 2); dx = (U - p[j][..., 0] + .5) % 1 - .5; dy = (V - p[j][..., 1] + .5) % 1 - .5; z = lift[j] + np.sqrt(t) * .0036 + (dx * np.cos(tl[j]) + dy * np.sin(tl[j])) * .35; h = np.where(t > 0, np.maximum(h, z), h)
    t = cl((h + .004) / .018); return h, gray(.42 + t * .5 + f * .06), .62 - t * .1, {'ao': .02}

# ---------------------------------------------------------------- surfaces made of separate objects
def tube_mesh(paths, r, sides=8, flat=1.0):                        # paths: list of (k,3) arrays
    vs, fs, ci, o = [], [], [], 0; a = np.arange(sides) / sides * 2 * np.pi
    for n, p in enumerate(paths):
        t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; up = np.array([0, 0, 1.]); s = np.cross(t, up); s /= np.linalg.norm(s, axis=1)[:, None] + 1e-9; b = np.cross(s, t); ring = p[:, None] + r * (np.cos(a)[None, :, None] * s[:, None] + flat * np.sin(a)[None, :, None] * b[:, None]); k = len(p); vs.append(ring.reshape(-1, 3)); i, j = np.mgrid[0:k - 1, 0:sides]; q = o + i * sides; fs.append(np.stack([q + j, q + (j + 1) % sides, q + sides + (j + 1) % sides, q + sides + j], -1).reshape(-1, 4)); ci.append(np.full(k * sides, n)); o += k * sides
    return np.concatenate(vs), np.concatenate(fs), np.concatenate(ci)
def weave(T, over, seed, amp, r, warpcol, weftcol):
    R = np.random.RandomState(seed); s = np.linspace(-.06, 1.06, int(T * 1.12 * 8) + 1); P = []; col = []
    for axis in (0, 1):
        for k in range(-5, T + 5):
            c = (k + .5) / T; j = s * T; cell = np.floor(j).astype(int); up = np.array([over(k % T, int(q) % T) if axis == 0 else not over(int(q) % T, k % T) for q in cell], float) * 2 - 1; z = gf(up, 3.2, mode='nearest') * amp; w = np.interp(s % 1, np.linspace(0, 1, 17), np.r_[R.randn(16), 0]) * .0006 * 0; z = z + np.random.RandomState(k % T + axis * 999).randn() * amp * .12
            P.append(np.stack([s, np.full_like(s, c), z], -1) if axis == 0 else np.stack([np.full_like(s, c), s, z], -1)); t = np.random.RandomState(k % T + axis * 777).rand() - .5; col.append((warpcol if axis == 0 else weftcol) + t * .1)
    v, f, i = tube_mesh(P, r, 7, .7); return v, f, np.array(col)[i]
@surf
def cloth():
    v, f, c = weave(128, lambda a, b: (a + b) % 2 == 0, 2, .0014, .0035, .83, .79); u = fb(4, n=5, seed=4); fz = fb(200, n=1, seed=6); slub = fb(6, 160, 2, 9) + fb(160, 6, 2, 19); return None, lambda c: gray(c + u * .07 + fz * .09 + slub * .05), .93 + fz * .06, {'mesh': (v, f, c), 'ao': .012, 'bump': u * .006}
@surf
def denim():
    v, f, c = weave(110, lambda a, b: (a + b) % 3 != 0, 5, .0017, .0042, .86, .98); u = fb(4, n=5, seed=4); fz = fb(220, n=1, seed=6); st = fb(150, 3, 3, 9); wh = cl(fb(5, n=5, seed=33)); return None, lambda c: gray(c - .07 + u * .06 + fz * .08 + st * .04 + wh * .05), .92 + fz * .06, {'mesh': (v, f, c), 'ao': .01, 'bump': u * .004}
@surf
def knit():
    nx, ny = 22, 26; P = []; t = np.linspace(-1.5 / nx, 1 + 1.5 / nx, (nx + 3) * 26); th = t * nx * 2 * np.pi
    for j in range(-3, ny + 3): P.append(np.stack([t + .30 / nx * np.sin(2 * th) * 1.0, (j + .5) / ny + .72 / ny * np.cos(th), .0085 * np.cos(2 * th)], -1))
    v, f, i = tube_mesh(P, .0118, 9, .9); fz = fb(220, n=2, seed=6); u = fb(4, n=4, seed=4); R = np.random.RandomState(2).rand(ny)[(i - 3) % ny]; ply = np.sin(v[:, 0] * nx * 2 * np.pi * 7 + v[:, 2] * 900) * .03; return None, lambda c: gray(c + u * .05 + fz * .13), .95 + fz * .04, {'mesh': (v, f, .85 + (R - .5) * .06 + ply), 'ao': .03, 'bump': u * .003}
@surf
def sugar():
    R = np.random.RandomState(3); n = 9000; b = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float); bv = []; 
    for q in b:
        for k in range(3): w = q.copy(); w[k] *= .74; bv.append(w)
    bv = np.array(bv); from scipy.spatial import ConvexHull; hull = ConvexHull(bv).simplices; m = bv.mean(0); hull = np.array([t if np.dot(np.cross(bv[t[1]] - bv[t[0]], bv[t[2]] - bv[t[0]]), bv[t].mean(0) - m) > 0 else t[::-1] for t in hull]); V_, F_, C_ = [], [], []; o = 0; f = fb(5, n=4, seed=3)
    for _ in range(n):
        x, y = R.rand(2); s = R.uniform(.0042, .0085); z = f[int(y * N) % N, int(x * N) % N] * .012 + R.uniform(-.011, .003); q = R.randn(4); q /= np.linalg.norm(q); w, a, bb, c = q; M = np.array([[1 - 2 * (bb * bb + c * c), 2 * (a * bb - c * w), 2 * (a * c + bb * w)], [2 * (a * bb + c * w), 1 - 2 * (a * a + c * c), 2 * (bb * c - a * w)], [2 * (a * c - bb * w), 2 * (bb * c + a * w), 1 - 2 * (a * a + bb * bb)]]); p = bv @ M.T * s * R.uniform(.8, 1.15, 3); cc = R.uniform(.9, 1.0)
        for dx in ([0] + ([1] if x < .06 else []) + ([-1] if x > .94 else [])):
            for dy in ([0] + ([1] if y < .06 else []) + ([-1] if y > .94 else [])): V_.append(p + [x + dx, y + dy, z]); F_.append(hull + o); C_.append(np.full(len(p), cc)); o += len(p)
    gg = fb(120, n=2, seed=7); return f * .012 - .01, lambda c: np.stack([c + gg * .04, (c + gg * .04) * .992, (c + gg * .04) * .97], -1), .32 + gg * .16, {'mesh': (np.concatenate(V_), np.concatenate(F_), np.concatenate(C_)), 'flat': 1, 'ao': .02}

# ---------------------------------------------------------------- Blender
def mesh(name, v, f, c=None, smooth=True):
    me = bpy.data.meshes.new(name); k = f.shape[1]; me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.full(len(f), smooth))
    a = me.attributes.new('tone', 'FLOAT', 'POINT'); a.data.foreach_set('value', (np.full(len(v), -1.) if c is None else c).astype(np.float32)); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob
def relief(h):
    M = N // 14; n = N + 2 * M; H = np.pad(h, M, mode='wrap'); y, x = np.mgrid[0:n, 0:n]; v = np.stack([(x - M + .5) / N, (y - M + .5) / N, H], -1).reshape(-1, 3); i = (y[:-1, :-1] * n + x[:-1, :-1]).ravel(); return mesh('relief', v, np.stack([i, i + 1, i + n + 1, i + n], -1))
def render(objs, ao, spp=48):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = False; cy.max_bounces = 0; sc.render.resolution_x = sc.render.resolution_y = N; sc.render.resolution_percentage = 100; cy.pixel_filter_type = 'BLACKMAN_HARRIS'; sc.render.filter_size = 1.1; sc.render.film_transparent = False
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); nn = nt.nodes.new; o = nn('ShaderNodeOutputMaterial'); em = nn('ShaderNodeEmission'); co = nn('ShaderNodeCombineColor'); an = nn('ShaderNodeAmbientOcclusion'); an.samples = 4; an.inputs['Distance'].default_value = ao; at = nn('ShaderNodeAttribute'); at.attribute_name = 'tone'; nt.links.new(an.outputs['AO'], co.inputs[0]); nt.links.new(at.outputs['Fac'], co.inputs[1]); nt.links.new(co.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], o.inputs[0])
    for q in objs: q.data.materials.append(m)
    w = bpy.data.worlds.new('w'); sc.world = w; cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 1; cam.clip_end = 5; c = bpy.data.objects.new('c', cam); c.location = (.5, .5, 1); sc.collection.objects.link(c); sc.camera = c; vl = sc.view_layers[0]; vl.use_pass_normal = True
    sc.view_settings.view_transform = 'Raw'
    return sc
def grab(sc):                                                      # render, then read combined + normal back through an EXR
    try: sc.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    except Exception: pass
    sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; sc.render.image_settings.color_depth = '16'; f = '/tmp/b/pass.exr'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); import OpenEXR; ch = {}
    with OpenEXR.File(f) as e:
        for part in e.parts:
            for k, q in part.channels.items(): ch[(part.name() + '.' + k) if len(e.parts) > 1 else k] = q.pixels
    get = lambda s: next(np.asarray(v) for k, v in ch.items() if s(k)); comb = get(lambda k: 'Combined' in k and (k.endswith('.RGBA') or k.endswith('Combined') or k.endswith('.RGB'))) if any('Combined' in k and np.asarray(v).ndim == 3 for k, v in ch.items()) else None
    if comb is None: comb = np.stack([get(lambda k, q=q: 'Combined' in k and k.endswith(q)) for q in ('.R', '.G')], -1)
    nm = next((np.asarray(v) for k, v in ch.items() if 'Normal' in k and np.asarray(v).ndim == 3), None)
    if nm is None: nm = np.stack([get(lambda k, q=q: 'Normal' in k and k.endswith(q)) for q in ('.X', '.Y', '.Z')], -1)
    return comb[::-1].astype(np.float32), nm[::-1].astype(np.float32)                    # row 0 = v 0
def make(k):
    bpy.ops.wm.read_factory_settings(use_empty=True); h, col, ro, o = S[k](); obs = []
    if h is not None: obs.append(relief(h - h.mean() if 'mesh' not in o else h))
    if 'mesh' in o:
        v, f, c = o['mesh']; b = o.get('bump')
        if b is not None: v = v.copy(); v[:, 2] += map_coordinates(b, [v[:, 1] * N, v[:, 0] * N], order=1, mode='grid-wrap')
        obs.append(mesh('objects', v, f, c, not o.get('flat')))
    comb, n = grab(render(obs, o.get('ao', .02))); ao = cl(comb[..., 0]); tone = comb[..., 1]
    if callable(col): col = col(np.where(tone > .02, cl(tone), .8))
    n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-9; n[..., 2] = np.maximum(n[..., 2], .15); return col, n, ao, np.broadcast_to(ro, (N, N))
def save(k, col, n, ao, ro):
    ref = f'/tmp/b/old/{k}_a.png'                                 # keep each surface's overall colour where the game's art direction put it
    a = cl(col) * (.80 + .20 * ao)[..., None]
    if os.path.exists(ref): a = a * (np.asarray(Image.open(ref)).mean((0, 1)) / 255 / a.mean((0, 1)))
    a = np.where(a > .92, .92 + .08 * np.tanh((a - .92) / .08), a)
    im = {'a': (cl(a), 82), 'n': (n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5, 90), 'r': (np.stack([ao ** .6, cl(ro), np.zeros_like(ao)], -1), 80)}
    for d, s in (('1k', 1024), ('512', 512)):
        os.makedirs(f'{OUT}/{d}', exist_ok=True)
        for t, (x, q) in im.items(): i = Image.fromarray((x * 255 + .5).astype(np.uint8)); i = i if s == N else i.resize((s, s), Image.LANCZOS); i.save(f'{OUT}/{d}/{k}_{t}.webp', quality=q, method=6)
    print(k, 'colour', a.mean((0, 1)).round(2), 'rough', ro.mean().round(2), 'ao', ao.mean().round(2), 'slope', np.abs(n[..., :2]).mean().round(3), flush=True)
if __name__ == '__main__':
    for k in sys.argv[1:] or S: save(k, *make(k))
