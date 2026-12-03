"""Cover art for Hold the Block, Dream City Takeover and Glitch Beam (2400x1500 JPGs in games/).
Illustrated backgrounds drawn here + the series' own Perci / ChatGPT drawings (charkit) + BROKE-pilot portrait.
Run from the repo root: python3 games/art/make_new_art.py"""
import sys, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
KIT = '/home/claude/charkit/perci_shorti_characters'
sys.path.insert(0, KIT)
from perci_engine import perci, WIDE
ANTON, POP = KIT + '/fonts/Anton-Regular.ttf', KIT + '/fonts/Poppins-Bold.ttf'
W, H = 2400, 1500
src = open(KIT + '/chatgpt_figure.py').read().replace('p = Pen(W, H, ox, oy)', 'p = Pen(W, H, ox, oy, f)')
ns = {'__name__': 'gf'}; exec(compile(src, 'gf', 'exec'), ns); gpt_fig = ns['gpt_fig']
trim = lambda im: im.crop(im.getbbox())
F = lambda p, s: ImageFont.truetype(p, int(s))
INK = (16, 8, 20, 255)

def vgrad(w, h, stops):
    im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / (h - 1)
        for i in range(len(stops) - 1):
            (t0, c0), (t1, c1) = stops[i], stops[i + 1]
            if t0 <= t <= t1:
                k = (t - t0) / (t1 - t0); d.line([(0, y), (w, y)], fill=tuple(int(c0[j] + (c1[j] - c0[j]) * k) for j in range(3)) + (255,)); break
    return im
def glow(size, col, r, a=200):
    im = Image.new('RGBA', size, (0, 0, 0, 0)); d = ImageDraw.Draw(im); cx, cy = size[0] / 2, size[1] / 2
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col + (a,)); return im.filter(ImageFilter.GaussianBlur(r * 0.45))
def title(im, top, big, tag, big_col=(255, 214, 10), y=170, size=250):
    d = ImageDraw.Draw(im)
    def txt(xy, s, sz, fill, stroke):
        f = F(ANTON, sz); d.text((xy[0] + 14, xy[1] + 16), s, font=f, fill=INK, anchor='mm', stroke_width=stroke, stroke_fill=INK); d.text(xy, s, font=f, fill=fill, anchor='mm', stroke_width=stroke, stroke_fill=INK)
    if top: txt((W / 2, y - 150), top, 110, (255, 255, 255, 255), 8)
    f = F(ANTON, size)
    while f.getlength(big) > W - 160: size -= 10; f = F(ANTON, size)
    txt((W / 2, y + 30), big, size, big_col + (255,), 14)
    if tag: txt((W / 2, H - 110), tag, 92, (255, 255, 255, 255), 8)
def skyline(im, base, cols, seed, lit=(255, 214, 140), n=26, hmin=250, hmax=700, alpha=255):
    r = random.Random(seed); d = ImageDraw.Draw(im); x = -40
    while x < W + 40:
        w = r.randint(110, 230); h = r.randint(hmin, hmax); c = r.choice(cols)
        d.rectangle([x, base - h, x + w, base], fill=c + (alpha,))
        for wy in range(base - h + 30, base - 30, 46):
            for wx in range(x + 18, x + w - 30, 40):
                if r.random() < 0.55: d.rectangle([wx, wy, wx + 20, wy + 26], fill=lit + (int(alpha * r.uniform(0.5, 1)),))
        x += w + r.randint(4, 30)
def palm(d, x, base, h, col, lean=0.15):
    tx, ty = x + lean * h, base - h
    d.line([(x, base), (x + lean * h * 0.5, base - h * 0.5), (tx, ty)], fill=col, width=int(h * 0.05), joint='curve')
    for k in range(8):
        a = -math.pi / 2 + (k - 3.5) * 0.42; L = h * 0.42
        pts = [(tx, ty)] + [(tx + math.cos(a) * L * s + (s ** 2) * 0, ty + math.sin(a) * L * s + (s ** 2) * L * 0.45) for s in (0.35, 0.7, 1.0)]
        d.line(pts, fill=col, width=int(h * 0.04), joint='curve')
def beam(im, pts, col, w=26):
    lay = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for ww, a in ((w * 3.2, 70), (w * 1.8, 140)): d.line(pts, fill=col + (a,), width=int(ww), joint='curve')
    lay = lay.filter(ImageFilter.GaussianBlur(w * 0.6)); d = ImageDraw.Draw(lay)
    d.line(pts, fill=col + (255,), width=int(w * 0.7), joint='curve'); d.line(pts, fill=(255, 255, 255, 255), width=max(3, int(w * 0.25)), joint='curve')
    im.alpha_composite(lay)
def waist_up(im, frac=0.62):
    return im.crop((0, 0, int(im.width * 0.64), int(im.height * frac)))
def broke(size, ring=(255, 120, 40)):
    b = Image.open('perci-game/assets/brokepilot.png').convert('RGBA').resize((size, size), Image.LANCZOS)
    m = Image.new('L', (size, size)); ImageDraw.Draw(m).ellipse([0, 0, size - 1, size - 1], fill=255); o = Image.new('RGBA', (size, size)); o.paste(b, (0, 0), m)
    ImageDraw.Draw(o).ellipse([4, 4, size - 5, size - 5], outline=ring + (255,), width=max(6, size // 40)); return o
def wm(im):
    w = Image.open('perci-game/assets/zev_wm.png').convert('RGBA'); w = w.resize((260, int(260 * w.height / w.width)), Image.LANCZOS); im.alpha_composite(w, (W - 300, H - w.height - 40))
def bot(d, x, base, s, col=(30, 26, 40)):
    d.rounded_rectangle([x - 60 * s, base - 330 * s, x + 60 * s, base - 120 * s], 40 * s, fill=col + (255,))
    d.rectangle([x - 70 * s, base - 440 * s, x + 70 * s, base - 330 * s], fill=col + (255,))
    d.rectangle([x - 62 * s, base - 410 * s, x + 62 * s, base - 385 * s], fill=(255, 40, 60, 255))
    for k in (-1, 1): d.rectangle([x + k * 35 * s - 14 * s, base - 130 * s, x + k * 35 * s + 14 * s, base], fill=col + (255,))
    d.rectangle([x - 130 * s, base - 300 * s, x - 50 * s, base - 270 * s], fill=col + (255,)); d.ellipse([x - 150 * s, base - 300 * s, x - 120 * s, base - 270 * s], fill=(255, 40, 60, 255))

# ---------------- HOLD THE BLOCK ----------------
def hold_the_block():
    im = vgrad(W, H, [(0, (40, 20, 90)), (0.45, (230, 90, 110)), (0.72, (255, 170, 90)), (1, (255, 200, 120))])
    im.alpha_composite(glow((1400, 1400), (255, 220, 140), 330, 230), (1400 - 700, 900 - 700))
    sea = Image.new('RGBA', (W, 120), (60, 110, 170, 255)); im.alpha_composite(sea, (0, 1000))
    skyline(im, 1040, [(70, 30, 80), (90, 40, 100), (60, 30, 70)], 4, (255, 190, 120), alpha=255)
    d = ImageDraw.Draw(im)
    d.rectangle([0, 1040, W, H], fill=(70, 40, 60, 255))
    for x in range(0, W, 120): d.line([(x, 1040), (x - 300, H)], fill=(90, 55, 75, 255), width=6)
    for x, h in ((160, 760), (2260, 820), (1900, 600)): palm(d, x, 1060, h, (40, 15, 40, 255), 0.12 if x < 1200 else -0.12)
    # BROKE-pilot looms in the sky with his bots on the street
    im.alpha_composite(glow((1000, 1000), (255, 30, 50), 320, 220), (1700 - 500, 560 - 500))
    im.alpha_composite(broke(560), (1700 - 280, 560 - 280))
    d = ImageDraw.Draw(im)
    for i, (x, s) in enumerate(((1450, 0.9), (1640, 1.05), (1880, 1.2), (2080, 0.95))): bot(d, x, 1180 + i * 10, s)
    beam(im, [(2000, 870), (1250, 1010), (760, 1060)], (255, 40, 60), 18)
    # ChatGPT firing, Perci hyped
    g = trim(gpt_fig(arm=1.0)); g = g.resize((int(g.width * 1.85), int(g.height * 1.85)), Image.LANCZOS)
    im.alpha_composite(glow((1100, 1100), (0, 220, 255), 330, 160), (-80, 520))
    im.alpha_composite(g, (-120, H - g.height + 40))
    beam(im, [(-120 + int(g.width * 0.985), H - g.height + 40 + int(g.height * 0.33)), (1340, 720), (1560, 640)], (0, 230, 255), 30)
    p = waist_up(trim(perci('up', ('happy', 'teeth', 'cocky'), WIDE, 2.2, couch=False, table=False)))
    p = p.resize((int(p.width * 0.95), int(p.height * 0.95)), Image.LANCZOS)
    im.alpha_composite(p, (760, H - p.height + 30))
    band = Image.new('RGBA', (W, 170), (14, 8, 26, 200)); im.alpha_composite(band, (0, H - 170))
    title(im, 'PERCI SHORTI', 'HOLD THE BLOCK', None, y=200); dd = ImageDraw.Draw(im); f = F(ANTON, 96)
    dd.text((W / 2 + 8, H - 85 + 10), 'BROKE-PILOT WANTS YOUR BLOCK', font=f, fill=INK, anchor='mm', stroke_width=8, stroke_fill=INK); dd.text((W / 2, H - 85), 'BROKE-PILOT WANTS YOUR BLOCK', font=f, fill=(255, 255, 255), anchor='mm', stroke_width=8, stroke_fill=INK)
    wm(im); im.convert('RGB').save('games/block-art.jpg', quality=86, optimize=True)

# ---------------- DREAM CITY TAKEOVER ----------------
def car(d, x, y, s, col, dark):
    d.rounded_rectangle([x, y - 120 * s, x + 640 * s, y], 50 * s, fill=col)
    d.polygon([(x + 150 * s, y - 115 * s), (x + 250 * s, y - 210 * s), (x + 440 * s, y - 210 * s), (x + 540 * s, y - 115 * s)], fill=col)
    d.polygon([(x + 180 * s, y - 118 * s), (x + 262 * s, y - 192 * s), (x + 340 * s, y - 192 * s), (x + 340 * s, y - 118 * s)], fill=(30, 50, 80))
    d.polygon([(x + 355 * s, y - 118 * s), (x + 355 * s, y - 192 * s), (x + 430 * s, y - 192 * s), (x + 505 * s, y - 118 * s)], fill=(30, 50, 80))
    d.line([(x + 40 * s, y - 70 * s), (x + 600 * s, y - 70 * s)], fill=dark, width=int(6 * s))
    d.rectangle([x + 600 * s, y - 100 * s, x + 640 * s, y - 70 * s], fill=(255, 245, 200))
    for wx in (x + 140 * s, x + 500 * s):
        d.ellipse([wx - 72 * s, y - 72 * s, wx + 72 * s, y + 72 * s], fill=(20, 20, 24)); d.ellipse([wx - 40 * s, y - 40 * s, wx + 40 * s, y + 40 * s], fill=(200, 205, 215))
def dream_city():
    im = vgrad(W, H, [(0, (20, 10, 60)), (0.5, (120, 40, 140)), (0.8, (255, 110, 120)), (1, (255, 170, 110))])
    d = ImageDraw.Draw(im); r = random.Random(3)
    for _ in range(160): x, y = r.randint(0, W), r.randint(0, 600); d.ellipse([x, y, x + 4, y + 4], fill=(255, 255, 255, r.randint(80, 220)))
    skyline(im, 1080, [(50, 20, 80), (40, 20, 70)], 9, (255, 120, 220), hmin=380, hmax=900, alpha=255)
    skyline(im, 1100, [(25, 12, 45), (30, 14, 55)], 12, (120, 230, 255), hmin=200, hmax=560, alpha=255)
    d = ImageDraw.Draw(im)
    d.rectangle([0, 1100, W, H], fill=(30, 26, 40))
    for x in range(-200, W, 260): d.polygon([(x, 1300), (x + 140, 1300), (x + 150, 1316), (x + 10, 1316)], fill=(240, 210, 80))
    # crew flags
    for i, c in enumerate(((255, 214, 10), (255, 120, 200), (34, 230, 255), (125, 255, 106), (255, 90, 58))):
        x = 120 + i * 520; d.line([(x, 1100), (x, 560 - (i % 2) * 70)], fill=(20, 20, 26), width=14)
        y0 = 560 - (i % 2) * 70; d.polygon([(x, y0), (x + 260, y0 + 30), (x + 230, y0 + 90), (x + 270, y0 + 150), (x, y0 + 150)], fill=c)
    car(d, 60, 1380, 1.05, (255, 179, 0), (180, 120, 0)); car(d, 1560, 1400, 1.15, (155, 89, 255), (100, 50, 180))
    im.alpha_composite(glow((1300, 1300), (255, 214, 10), 380, 140), (W // 2 - 650, 500))
    p = waist_up(trim(perci('rest', ('half', 'grin', 'cocky'), WIDE, 2.2, couch=False, table=False)))
    p = p.resize((int(p.width * 1.0), int(p.height * 1.0)), Image.LANCZOS)
    im.alpha_composite(p, (W // 2 - p.width // 2 + 40, H - p.height - 170))
    title(im, None, 'DREAM CITY', None, y=150, size=270)
    dd = ImageDraw.Draw(im); f = F(ANTON, 170); dd.text((W / 2 + 12, 430 + 14), 'TAKEOVER', font=f, fill=INK, anchor='mm', stroke_width=12, stroke_fill=INK); dd.text((W / 2, 430), 'TAKEOVER', font=f, fill=(255, 120, 200, 255), anchor='mm', stroke_width=12, stroke_fill=INK)
    band = Image.new('RGBA', (W, 170), (14, 8, 26, 200)); im.alpha_composite(band, (0, H - 170)); dd = ImageDraw.Draw(im); f = F(ANTON, 96)
    dd.text((W / 2 + 8, H - 85 + 10), 'MAKE A CREW. TAKE THE CITY.', font=f, fill=INK, anchor='mm', stroke_width=8, stroke_fill=INK); dd.text((W / 2, H - 85), 'MAKE A CREW. TAKE THE CITY.', font=f, fill=(255, 255, 255), anchor='mm', stroke_width=8, stroke_fill=INK)
    wm(im); im.convert('RGB').save('games/dream-art.jpg', quality=86, optimize=True)

# ---------------- GLITCH BEAM ----------------
def phone(d, x, y, s, on):
    d.rounded_rectangle([x - 60 * s, y - 100 * s, x + 60 * s, y + 100 * s], 18 * s, fill=(20, 20, 28), outline=INK, width=6)
    d.rounded_rectangle([x - 48 * s, y - 84 * s, x + 48 * s, y + 74 * s], 8 * s, fill=(125, 255, 106) if on else (50, 50, 66))
    if on: d.rectangle([x - 26 * s, y - 10 * s, x + 26 * s, y + 14 * s], fill=(10, 60, 20))
def mirror(im, x, y, s, slash):
    lay = Image.new('RGBA', (int(260 * s), int(260 * s)), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.rounded_rectangle([20 * s, 110 * s, 240 * s, 150 * s], 16 * s, fill=(220, 240, 255), outline=(20, 40, 60), width=5)
    lay = lay.rotate(45 if slash == '/' else -45, resample=Image.BICUBIC); im.alpha_composite(lay, (int(x - 130 * s), int(y - 130 * s)))
def glitch_beam():
    im = vgrad(W, H, [(0, (58, 26, 90)), (1, (14, 6, 26))]); d = ImageDraw.Draw(im)
    gx0, gy0, c = 520, 420, 190
    tiles = Image.new('RGBA', (W, H), (0, 0, 0, 0)); td = ImageDraw.Draw(tiles)
    td.rounded_rectangle([gx0 - 20, gy0 - 20, gx0 + 8 * c + 20, gy0 + 6 * c + 20], 30, fill=(20, 10, 34, 230), outline=(255, 214, 10, 120), width=5)
    for i in range(8):
        for j in range(6):
            td.rounded_rectangle([gx0 + i * c + 4, gy0 + j * c + 4, gx0 + (i + 1) * c - 4, gy0 + (j + 1) * c - 4], 16, fill=(255, 255, 255, 14 if (i + j) % 2 else 28))
    im.alpha_composite(tiles); d = ImageDraw.Draw(im)
    cell = lambda i, j: (gx0 + (i + 0.5) * c, gy0 + (j + 0.5) * c)
    path = [(-0.5, 1), (2, 1), (2, 4), (5, 4), (5, 2), (7, 2), (7, 5.6)]
    pts = [cell(i, j) for i, j in path]
    beam(im, [(430, cell(0, 1)[1])] + pts, (0, 230, 255), 34)
    for (i, j), sl in zip(path[1:-1], ['\\', '/', '/', '\\', '\\']): mirror(im, *cell(i, j), 0.75, sl)
    for i, j in ((3, 3), (4, 1), (6, 4), (1, 5)): mirror(im, *cell(i, j), 0.75, '/' if (i + j) % 2 else '\\')
    d = ImageDraw.Draw(im)
    for (i, j), on in (((1, 1), True), ((2, 2.5), True), ((4, 4), True), ((6, 2), True), ((3, 0), False)): phone(d, *cell(i, j), 0.75, on)
    for (i, j) in ((5, 0), (3, 5)):
        x, y = cell(i, j); im.alpha_composite(glow((400, 400), (255, 30, 50), 110, 220), (int(x - 200), int(y - 200))); im.alpha_composite(broke(170), (int(x - 85), int(y - 85)))
    g = trim(gpt_fig(arm=1.0)); g = g.resize((int(g.width * 1.25), int(g.height * 1.25)), Image.LANCZOS)
    im.alpha_composite(glow((900, 900), (0, 220, 255), 260, 150), (-200, 300)); im.alpha_composite(g, (-100, 760))
    p = waist_up(trim(perci('phone', ('open', 'shout', 'flat'), WIDE, 2.2, couch=False, table=False)))
    p = p.resize((int(p.width * 0.5), int(p.height * 0.5)), Image.LANCZOS); im.alpha_composite(p, (W - p.width + 60, H - p.height - 150))
    title(im, 'PERCI SHORTI', 'GLITCH BEAM', None, big_col=(0, 230, 255), y=215, size=230)
    d = ImageDraw.Draw(im); f = F(ANTON, 84); s = 'FLIP THE MIRRORS. CHARGE THE PHONES.'
    d.text((W / 2 + 8, H - 80 + 10), s, font=f, fill=INK, anchor='mm', stroke_width=8, stroke_fill=INK); d.text((W / 2, H - 80), s, font=f, fill=(255, 255, 255), anchor='mm', stroke_width=8, stroke_fill=INK)
    wm(im); im.convert('RGB').save('games/beam-art.jpg', quality=86, optimize=True)

if __name__ == '__main__':
    hold_the_block(); dream_city(); glitch_beam(); print('saved block-art.jpg, dream-art.jpg, beam-art.jpg')
