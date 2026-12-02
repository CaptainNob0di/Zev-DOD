"""Cover art for Perci Shorti Blackjack (games/blackjack-art.jpg, 2400x1500, same format as the other game covers).
Casino-night look so it doesn't read like Solitaire: crimson felt table with a gold rail, ChatGPT dealing under a
spotlight, Perci's hand of A + K = 21, chip stacks, comic starbursts. Run: python3 games/art/make_blackjack_art.py"""
import math, random, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
A = os.path.join(ROOT, 'perci-game', 'assets')
OUT = os.path.join(ROOT, 'games', 'blackjack-art.jpg')
FONT = '/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf'
W, H = 2400, 1500
random.seed(21)
anton = lambda s: ImageFont.truetype(FONT, s)


def radial(size, inner, outer, center=None, radius=None):
    w, h = size; cx, cy = center or (w / 2, h / 2); r = radius or math.hypot(w, h) / 2
    m = Image.new('L', (w // 4, h // 4)); px = m.load()
    for y in range(h // 4):
        for x in range(w // 4):
            px[x, y] = int(255 * min(1, math.hypot(x * 4 - cx, y * 4 - cy) / r))
    m = m.resize(size, Image.BILINEAR)
    return Image.composite(Image.new('RGB', size, outer), Image.new('RGB', size, inner), m)


# ---------- background: dark casino with a red spotlight and light rays ----------
img = radial((W, H), (92, 14, 40), (14, 6, 22), center=(W / 2, 430), radius=1500).convert('RGBA')
rays = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(rays)
for i in range(28):
    a0 = i * (2 * math.pi / 28); a1 = a0 + math.pi / 28
    pts = [(W / 2, 430), (W / 2 + 3000 * math.cos(a0), 430 + 3000 * math.sin(a0)), (W / 2 + 3000 * math.cos(a1), 430 + 3000 * math.sin(a1))]
    d.polygon(pts, fill=(255, 60, 110, 26 if i % 2 else 12))
img = Image.alpha_composite(img, rays)
# diamond wallpaper
pat = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(pat)
for y in range(-60, H, 120):
    for x in range(-60 + (y // 120 % 2) * 60, W, 120):
        d.polygon([(x, y - 22), (x + 22, y), (x, y + 22), (x - 22, y)], outline=(255, 214, 10, 22), width=2)
img = Image.alpha_composite(img, pat)

# ---------- sparkles + confetti ----------
sp = Image.new('RGBA', (W, H)); sd = ImageDraw.Draw(sp)
for _ in range(70):
    x, y = random.randint(0, W), random.randint(0, 760); s = random.randint(8, 26); c = random.choice([(255, 214, 10), (255, 255, 255), (0, 230, 255), (255, 46, 136)])
    sd.polygon([(x, y - s), (x + s * .25, y - s * .25), (x + s, y), (x + s * .25, y + s * .25), (x, y + s), (x - s * .25, y + s * .25), (x - s, y), (x - s * .25, y - s * .25)], fill=c + (230,))
for _ in range(90):
    x, y = random.randint(0, W), random.randint(0, 760); c = random.choice([(255, 214, 10), (255, 46, 136), (106, 200, 255), (94, 224, 74), (217, 144, 255)])
    sd.rectangle((x, y, x + random.randint(8, 18), y + random.randint(4, 9)), fill=c + (200,))
img = Image.alpha_composite(img, sp)

# ---------- dealer: ChatGPT under a spotlight, cyan glow ----------
dealer = Image.open(os.path.join(A, 'chatgpt.png')).convert('RGBA').resize((560, 560), Image.LANCZOS)
glow = Image.new('RGBA', (W, H)); gd = ImageDraw.Draw(glow)
gd.ellipse((W / 2 - 360, 70, W / 2 + 360, 790), fill=(0, 230, 255, 120))
img = Image.alpha_composite(img, glow.filter(ImageFilter.GaussianBlur(70)))
ring = Image.new('RGBA', (W, H)); rd = ImageDraw.Draw(ring)
rd.ellipse((W / 2 - 300, 130, W / 2 + 300, 730), outline=(0, 230, 255, 255), width=14)
img = Image.alpha_composite(img, ring.filter(ImageFilter.GaussianBlur(6)))
img = Image.alpha_composite(img, ring)
img.alpha_composite(dealer, (W // 2 - 280, 150))

# ---------- table: crimson felt half-oval with a gold rail and printed arcs ----------
tab = Image.new('RGBA', (W, H)); td = ImageDraw.Draw(tab)
box = (-420, 700, W + 420, 2500)
td.ellipse((box[0] - 40, box[1] - 40, box[2] + 40, box[3] + 40), fill=(60, 30, 8, 255))      # rail shadow
td.ellipse((box[0] - 34, box[1] - 34, box[2] + 34, box[3] + 34), fill=(222, 170, 40, 255))   # gold rail
td.ellipse((box[0] - 8, box[1] - 8, box[2] + 8, box[3] + 8), fill=(120, 78, 10, 255))
felt = radial((W, H), (176, 22, 48), (96, 6, 26), center=(W / 2, 1100), radius=1500).convert('RGBA')
m = Image.new('L', (W, H)); ImageDraw.Draw(m).ellipse(box, fill=255)
tab.paste(felt, (0, 0), m)
img = Image.alpha_composite(img, tab)


# ---------- cards ----------
def card(rank, suit, red, face=None, w=330, h=470):
    c = Image.new('RGBA', (w + 40, h + 40)); cd = ImageDraw.Draw(c)
    cd.rounded_rectangle((26, 30, w + 26, h + 30), 30, fill=(0, 0, 0, 110))
    c = c.filter(ImageFilter.GaussianBlur(8)); cd = ImageDraw.Draw(c)
    cd.rounded_rectangle((14, 14, w + 14, h + 14), 28, fill=(252, 249, 240, 255), outline=(30, 20, 40, 255), width=6)
    col = (214, 20, 40) if red else (24, 20, 30)
    cd.text((44, 26), rank, font=anton(96), fill=col); cd.text((48, 130), suit, font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 70), fill=col)
    if face:
        fc = Image.open(os.path.join(A, face)).convert('RGBA').resize((230, 230), Image.LANCZOS)
        c.alpha_composite(fc, (14 + w // 2 - 115 + 20, 14 + h // 2 - 115 + 40))
    else:
        cd.text((14 + w // 2 + 16, 14 + h // 2 + 50), suit, font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 240), fill=col, anchor='mm')
    return c


def place(c, x, y, angle):
    r = c.rotate(angle, resample=Image.BICUBIC, expand=True)
    img.alpha_composite(r, (int(x - r.width / 2), int(y - r.height / 2)))


# dealer's hand: one up, one face down (purple Perci Shorti back)
back = Image.new('RGBA', (300, 420)); bd = ImageDraw.Draw(back)
bd.rounded_rectangle((0, 0, 299, 419), 26, fill=(250, 248, 240, 255))
stripes = Image.new('RGBA', (300, 420), (106, 44, 200, 255)); sd = ImageDraw.Draw(stripes)
for k in range(-420, 420, 36): sd.line((k, 0, k + 420, 420), fill=(74, 28, 152, 255), width=16)
mk = Image.new('L', (300, 420)); ImageDraw.Draw(mk).rounded_rectangle((14, 14, 285, 405), 18, fill=255)
back.paste(stripes, (0, 0), mk)
logo = Image.open(os.path.join(A, 'title.png')).convert('RGBA'); lg = logo.resize((230, int(230 * logo.height / logo.width)), Image.LANCZOS)
back.alpha_composite(lg, (35, 210 - lg.height // 2))
place(back, W / 2 + 190, 830, -8)
place(card('7', '♣', False, w=300, h=420), W / 2 - 150, 840, 7)

# Perci's hand: A + K = 21
place(card('A', '♠', False), 900, 1060, 12)
place(card('K', '♥', True, face='perci.png'), 1180, 1030, -6)

# ---------- chips ----------
CHIPS = [((214, 20, 40), (255, 255, 255)), ((106, 44, 200), (255, 214, 10)), ((24, 20, 30), (255, 214, 10)), ((255, 214, 10), (24, 20, 30)), ((0, 170, 200), (255, 255, 255))]


def chip(x, y, col, edge, r=92, label=None):
    l = Image.new('RGBA', (W, H)); cd = ImageDraw.Draw(l)
    cd.ellipse((x - r, y - r * .45 + 16, x + r, y + r * .45 + 16), fill=(0, 0, 0, 120))
    cd.ellipse((x - r, y - r * .45 + 10, x + r, y + r * .45 + 10), fill=tuple(int(v * .6) for v in col))
    cd.ellipse((x - r, y - r * .45, x + r, y + r * .45), fill=col)
    for k in range(8):
        a = k * math.pi / 4
        cd.ellipse((x + r * .82 * math.cos(a) - 14, y + r * .37 * math.sin(a) - 7, x + r * .82 * math.cos(a) + 14, y + r * .37 * math.sin(a) + 7), fill=edge)
    cd.ellipse((x - r * .58, y - r * .26, x + r * .58, y + r * .26), outline=edge, width=5)
    if label: cd.text((x, y), label, font=anton(40), fill=edge, anchor='mm')
    img.alpha_composite(l)


for (sx, sy, n, s0) in [(420, 1270, 7, 0), (600, 1330, 5, 2), (1850, 1250, 8, 1), (2050, 1330, 4, 3), (1560, 1380, 3, 4)]:
    for k in range(n):
        col, edge = CHIPS[(s0 + k) % len(CHIPS)]
        chip(sx, sy - k * 22, col, edge, label='1M' if k == n - 1 else None)

# ---------- title ----------
def outlined(text, size, cx, cy, fill, stroke=(24, 8, 36), sw=18, shadow=True):
    f = anton(size); l = Image.new('RGBA', (W, H)); ld = ImageDraw.Draw(l)
    if shadow: ld.text((cx + 14, cy + 18), text, font=f, fill=(0, 0, 0, 170), anchor='mm', stroke_width=sw, stroke_fill=(0, 0, 0, 170))
    ld.text((cx, cy), text, font=f, fill=fill, anchor='mm', stroke_width=sw, stroke_fill=stroke)
    img.alpha_composite(l)


outlined('BLACKJACK', 330, W / 2, 1290, (255, 214, 10))
img.alpha_composite(logo.resize((440, int(440 * logo.height / logo.width)), Image.LANCZOS), (60, 40))


# ---------- comic starbursts ----------
def burst(cx, cy, r, col, text, size, rot=0, tcol=(255, 255, 255)):
    l = Image.new('RGBA', (W, H)); ld = ImageDraw.Draw(l); pts = []
    for k in range(28):
        rr = r if k % 2 == 0 else r * .68; a = k * math.pi / 14 + rot
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    ld.polygon([(x + 10, y + 12) for x, y in pts], fill=(0, 0, 0, 150))
    ld.polygon(pts, fill=col, outline=(24, 8, 36), width=10)
    ld.text((cx, cy), text, font=anton(size), fill=tcol, anchor='mm', stroke_width=8, stroke_fill=(24, 8, 36))
    img.alpha_composite(l)


burst(620, 760, 170, (255, 46, 136), '21!', 120, .1)
burst(1950, 640, 150, (255, 140, 40), 'HIT!', 92, .3)
burst(2130, 980, 118, (106, 44, 200), '3:2', 76, .2, (255, 214, 10))

# frame like the Solitaire cover: thin gold inset border
fr = Image.new('RGBA', (W, H)); ImageDraw.Draw(fr).rounded_rectangle((30, 30, W - 30, H - 30), 40, outline=(255, 214, 10, 200), width=8)
img = Image.alpha_composite(img, fr)
img.convert('RGB').save(OUT, quality=88, optimize=True, progressive=True)
print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')
