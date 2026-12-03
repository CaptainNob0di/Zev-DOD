"""Glitch Beam cover (v3): bright isometric puzzle board, nothing like the Hold the Block street scene.
Run from the repo root: python3 games/art/make_beam_art.py"""
import math, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont
KIT = '/home/claude/charkit/perci_shorti_characters'
POPB = KIT + '/fonts/Poppins-Bold.ttf'
import glob
XB = (glob.glob('/home/claude/**/Poppins-ExtraBold.ttf', recursive=True) + glob.glob('/home/claude/**/Poppins-Black.ttf', recursive=True) + [POPB])[0]
W, H = 2400, 1500
R = random.Random(8)
def F(p, s): return ImageFont.truetype(p, int(s))
def vgrad(w, h, a, b):
    im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im)
    for y in range(h): k = y / (h - 1); d.line([(0, y), (w, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3)) + (255,))
    return im
def glow(size, col, r, a):
    g = Image.new('RGBA', size, (0, 0, 0, 0)); ImageDraw.Draw(g).ellipse([size[0] / 2 - r, size[1] / 2 - r, size[0] / 2 + r, size[1] / 2 + r], fill=col + (a,)); return g.filter(ImageFilter.GaussianBlur(r * 0.45))

im = vgrad(W, H, (255, 236, 210), (255, 190, 200))
# soft sunburst + confetti dots for a bright, playful look
d = ImageDraw.Draw(im)
cx0, cy0 = 1760, 820
burst = Image.new('RGBA', (W, H), (0, 0, 0, 0)); bd = ImageDraw.Draw(burst)
for k in range(24):
    a0 = k * math.pi / 12; bd.polygon([(cx0, cy0), (cx0 + 3000 * math.cos(a0), cy0 + 3000 * math.sin(a0)), (cx0 + 3000 * math.cos(a0 + 0.13), cy0 + 3000 * math.sin(a0 + 0.13))], fill=(255, 255, 255, 70))
im.alpha_composite(burst)
for k in range(70):
    x, y, r = R.randint(0, W), R.randint(0, H), R.randint(6, 18); c = R.choice([(0, 200, 230), (255, 90, 160), (255, 200, 40), (120, 220, 120)])
    ImageDraw.Draw(im).ellipse([x - r, y - r, x + r, y + r], fill=c + (150,))

# isometric board
N = 6; TW, TH = 250, 125; OX, OY = 1760, 470   # top corner of the board
def iso(i, j, z=0): return (OX + (i - j) * TW / 2, OY + (i + j) * TH / 2 - z)
def cube(i, j, top, left, right, h=60):
    a, b, c, e = iso(i, j), iso(i + 1, j), iso(i + 1, j + 1), iso(i, j + 1)
    dd = ImageDraw.Draw(im)
    dd.polygon([e, c, (c[0], c[1] + h), (e[0], e[1] + h)], fill=left)
    dd.polygon([c, b, (b[0], b[1] + h), (c[0], c[1] + h)], fill=right)
    dd.polygon([a, b, c, e], fill=top, outline=(255, 255, 255, 255), width=3)
# shadow under the board
sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse([OX - 860, OY + 760, OX + 860, OY + 920], fill=(120, 40, 80, 120)); im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(40)))
for s in range(N * 2):
    for i in range(N):
        j = s - i
        if 0 <= j < N: cube(i, j, (46, 40, 92) if (i + j) % 2 else (62, 54, 120), (30, 24, 64), (40, 32, 80), 70)

# pieces
def center(i, j, z=0): a = iso(i + 0.5, j + 0.5, z); return a
def mirror(i, j, slash):
    cx, cy = center(i, j)
    # upright glass panel along a tile diagonal
    if slash == '/': p, q = iso(i + 0.15, j + 0.85), iso(i + 0.85, j + 0.15)
    else: p, q = iso(i + 0.15, j + 0.15), iso(i + 0.85, j + 0.85)
    hgt = 150; lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
    ld.polygon([p, q, (q[0], q[1] - hgt), (p[0], p[1] - hgt)], fill=(200, 245, 255, 215), outline=(255, 255, 255, 255), width=5)
    ld.line([(p[0] + (q[0] - p[0]) * 0.2, p[1] + (q[1] - p[1]) * 0.2 - hgt * 0.8), (p[0] + (q[0] - p[0]) * 0.45, p[1] + (q[1] - p[1]) * 0.45 - hgt * 0.2)], fill=(255, 255, 255, 230), width=8)
    im.alpha_composite(lay)
def phone(i, j, lit=True):
    cx, cy = center(i, j)
    if lit: im.alpha_composite(glow((420, 420), (120, 255, 120), 120, 220), (int(cx - 210), int(cy - 300)))
    dd = ImageDraw.Draw(im); dd.rounded_rectangle([cx - 42, cy - 190, cx + 42, cy - 20], 16, fill=(24, 24, 34), outline=(255, 255, 255), width=4)
    dd.rounded_rectangle([cx - 32, cy - 176, cx + 32, cy - 36], 8, fill=(125, 255, 106) if lit else (70, 70, 90))
    if lit: dd.polygon([(cx + 6, cy - 150), (cx - 16, cy - 100), (cx + 2, cy - 100), (cx - 6, cy - 62), (cx + 18, cy - 116), (cx, cy - 116)], fill=(20, 90, 30))
def emitter(i, j):
    cx, cy = center(i, j); dd = ImageDraw.Draw(im)
    dd.rounded_rectangle([cx - 95, cy - 220, cx + 95, cy - 40], 26, fill=(20, 22, 32), outline=(0, 230, 255), width=8)
    for ex in (-40, 40): dd.rounded_rectangle([cx + ex - 16, cy - 175, cx + ex + 16, cy - 135], 8, fill=(34, 230, 255))
    dd.rectangle([cx - 24, cy - 100, cx + 24, cy - 88], fill=(34, 230, 255))
def broke(i, j):
    cx, cy = center(i, j)
    im.alpha_composite(glow((460, 460), (255, 40, 70), 130, 200), (int(cx - 230), int(cy - 260)))
    b = Image.open('perci-game/assets/brokepilot.png').convert('RGBA').resize((190, 190))
    m = Image.new('L', (190, 190)); ImageDraw.Draw(m).ellipse([0, 0, 189, 189], fill=255); o = Image.new('RGBA', (190, 190)); o.paste(b, (0, 0), m)
    ImageDraw.Draw(o).ellipse([3, 3, 186, 186], outline=(255, 60, 80), width=10)
    im.alpha_composite(o, (int(cx - 95), int(cy - 230)))
    dd = ImageDraw.Draw(im); dd.text((cx + 90, cy - 230), 'F', font=F(POPB, 110), fill=(235, 30, 50), anchor='mm', stroke_width=8, stroke_fill=(255, 255, 255))

# solution path (tile coords), beam height 90 above tiles
path = [(-0.5, 1.5), (2.5, 1.5), (2.5, 4.5), (4.5, 4.5), (4.5, 0.5), (6.6, 0.5)]
BZ = 95
pts = [iso(i, j, BZ) for i, j in path]
lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
for w, a in ((90, 70), (46, 150)): ld.line(pts, fill=(0, 220, 255, a), width=w, joint='curve')
lay = lay.filter(ImageFilter.GaussianBlur(18)); ld = ImageDraw.Draw(lay)
ld.line(pts, fill=(0, 230, 255, 255), width=20, joint='curve'); ld.line(pts, fill=(255, 255, 255, 255), width=7, joint='curve')

# draw back-to-front: pieces by depth, beam once in the middle
pieces = [((2, 1), 'm\\'), ((2, 4), 'm/'), ((4, 4), 'm\\'), ((4, 0), 'm/'), ((1, 1), 'p'), ((2, 3), 'p'), ((3, 4), 'p'), ((4, 2), 'p'), ((5, 0), 'p0'),
          ((0, 3), 'b'), ((3, 2), 'b'), ((0, 0), 'm/'), ((5, 3), 'm\\'), ((1, 5), 'm/')]
pieces.sort(key=lambda t: t[0][0] + t[0][1])
half = len(pieces) // 2
for k, ((i, j), kind) in enumerate(pieces):
    if k == half: im.alpha_composite(lay)
    if kind.startswith('m'): mirror(i, j, kind[1])
    elif kind == 'p': phone(i, j, True)
    elif kind == 'p0': phone(i, j, False)
    elif kind == 'b': broke(i, j)
# ChatGPT's screen-face emitter floating off the board's left edge
ex, ey = iso(-0.5, 1.5, BZ)
dd = ImageDraw.Draw(im)
im.alpha_composite(glow((600, 600), (0, 220, 255), 170, 200), (int(ex - 300), int(ey - 300)))
dd = ImageDraw.Draw(im); dd.rounded_rectangle([ex - 150, ey - 120, ex + 30, ey + 60], 34, fill=(20, 22, 32), outline=(0, 230, 255), width=10)
for o in (-95, -25): dd.rounded_rectangle([o + ex - 14, ey - 70, o + ex + 14, ey - 30], 8, fill=(34, 230, 255))
dd.rectangle([ex - 80, ey + 10, ex - 40, ey + 20], fill=(34, 230, 255))

# title block on the left: rounded heavy type, navy + pink, completely different from the Anton titles
d = ImageDraw.Draw(im)
d.rounded_rectangle([90, 120, 820, 200], 40, fill=(30, 22, 70)); d.text((455, 160), 'PERCI SHORTI PUZZLE', font=F(POPB, 40), fill=(255, 214, 10), anchor='mm')
for k, (word, col) in enumerate((('GLITCH', (30, 22, 70)), ('BEAM', (255, 70, 150)))):
    y = 330 + k * 230; f = F(XB, 250)
    d.text((100 + 10, y + 12), word, font=f, fill=(255, 255, 255), anchor='lm')
    d.text((100, y), word, font=f, fill=col, anchor='lm')
d.text((106, 840), 'Flip the mirrors.', font=F(POPB, 64), fill=(30, 22, 70), anchor='lm')
d.text((106, 920), 'Charge every phone.', font=F(POPB, 64), fill=(30, 22, 70), anchor='lm')
d.text((106, 1000), "Don't feed BROKE-pilot.", font=F(POPB, 64), fill=(235, 30, 80), anchor='lm')
d.rounded_rectangle([100, 1110, 700, 1220], 55, fill=(0, 200, 230)); d.text((400, 1165), '60 LEVELS + ONLINE RACES', font=F(POPB, 40), fill=(255, 255, 255), anchor='mm')
w = Image.open('perci-game/assets/zev_wm.png').convert('RGBA'); w = w.resize((260, int(260 * w.height / w.width))); im.alpha_composite(w, (W - 300, H - w.height - 40))
im.convert('RGB').save('games/beam-art.jpg', quality=88, optimize=True); print('saved games/beam-art.jpg')
