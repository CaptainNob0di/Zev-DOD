"""Hold the Block cover (v3): comic-book action poster. Split panels (Perci / ChatGPT), a BROKE-bot charge, starburst title.
Different from Dream City (neon skyline) and Glitch Beam (bright isometric board). Run from the repo root."""
import sys, math, random, importlib.util
from PIL import Image, ImageDraw, ImageFilter, ImageFont
spec = importlib.util.spec_from_file_location('mna', 'games/art/make_new_art.py'); M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M)
W, H, F, ANTON, INK = M.W, M.H, M.F, M.ANTON, (16, 8, 20, 255)
R = random.Random(21)

def halftone(size, col, bg, step=26, grow=(0.15, 0.55), axis='x'):
    im = Image.new('RGBA', size, bg + (255,)); d = ImageDraw.Draw(im)
    for y in range(0, size[1] + step, step):
        for x in range(0, size[0] + step, step):
            t = (x / size[0]) if axis == 'x' else (y / size[1]); r = step * (grow[0] + (grow[1] - grow[0]) * t)
            ox = step / 2 if (y // step) % 2 else 0
            d.ellipse([x + ox - r, y - r, x + ox + r, y + r], fill=col + (255,))
    return im
def speedlines(size, cx, cy, col, n=90):
    im = Image.new('RGBA', size, (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for k in range(n):
        a = R.uniform(0, 2 * math.pi); w = R.uniform(0.004, 0.018); r0 = R.uniform(260, 520)
        d.polygon([(cx + r0 * math.cos(a), cy + r0 * math.sin(a)), (cx + 3000 * math.cos(a - w), cy + 3000 * math.sin(a - w)), (cx + 3000 * math.cos(a + w), cy + 3000 * math.sin(a + w))], fill=col)
    return im
def panel_mask(poly):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=255); return m
def bot(im, x, base, s, lean=0.0):
    """BROKE-bot with ink outlines and BROKE-pilot's face for a head."""
    lay = Image.new('RGBA', (int(520 * s), int(900 * s)), (0, 0, 0, 0)); d = ImageDraw.Draw(lay); c = 260 * s
    ow = max(4, int(9 * s)); metal, dark = (70, 66, 84, 255), (40, 36, 52, 255)
    # legs mid-stride
    d.polygon([(c - 70 * s, 560 * s), (c - 20 * s, 560 * s), (c - 90 * s, 880 * s), (c - 150 * s, 880 * s)], fill=dark, outline=INK, width=ow)
    d.polygon([(c + 20 * s, 560 * s), (c + 70 * s, 560 * s), (c + 150 * s, 860 * s), (c + 95 * s, 880 * s)], fill=dark, outline=INK, width=ow)
    # torso
    d.rounded_rectangle([c - 120 * s, 300 * s, c + 120 * s, 600 * s], int(50 * s), fill=metal, outline=INK, width=ow)
    d.rounded_rectangle([c - 70 * s, 360 * s, c + 70 * s, 440 * s], int(16 * s), fill=(255, 40, 60, 255), outline=INK, width=ow)
    # blaster arm pointing forward-left
    d.polygon([(c - 110 * s, 340 * s), (c - 250 * s, 420 * s), (c - 240 * s, 470 * s), (c - 100 * s, 400 * s)], fill=dark, outline=INK, width=ow)
    d.ellipse([c - 270 * s, 420 * s, c - 220 * s, 470 * s], fill=(255, 60, 80, 255), outline=INK, width=ow)
    # head: BROKE-pilot portrait
    hd = M.broke(int(230 * s), ring=(255, 60, 80)); lay.alpha_composite(hd, (int(c - 115 * s), int(70 * s)))
    lay = lay.rotate(lean * 57, resample=Image.BICUBIC, center=(c, 880 * s))
    im.alpha_composite(lay, (int(x - c), int(base - 880 * s)))
def sfx(im, text, x, y, size, col, rot):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay); f = F(ANTON, size)
    d.text((x + 10, y + 12), text, font=f, fill=INK, anchor='mm', stroke_width=12, stroke_fill=INK); d.text((x, y), text, font=f, fill=col + (255,), anchor='mm', stroke_width=12, stroke_fill=INK)
    im.alpha_composite(lay.rotate(rot, center=(x, y), resample=Image.BICUBIC))
def burst(d, cx, cy, r0, r1, n, fill):
    pts = []
    for k in range(n * 2):
        a = k * math.pi / n; r = r1 if k % 2 == 0 else r0; r *= R.uniform(0.92, 1.08)
        pts.append((cx + r * math.cos(a) * 1.9, cy + r * math.sin(a)))
    d.polygon(pts, fill=fill, outline=INK, width=14)

im = Image.new('RGBA', (W, H), (20, 10, 20, 255))
# --- panel geometry: two top panels split by a diagonal, a bottom strip slanted the other way
G = 26   # gutter
P1 = [(0, 0), (1260, 0), (1020, 880), (0, 980)]
P2 = [(1260 + G, 0), (W, 0), (W, 820), (1020 + G, 880 - 6)]
P3 = [(0, 980 + G), (1020 - 6, 880 + G), (W, 820 + G), (W, H), (0, H)]
# panel 1: Perci on red halftone
bg1 = halftone((W, H), (255, 70, 60), (200, 20, 40), 30, (0.1, 0.5)); bg1.alpha_composite(speedlines((W, H), 520, 520, (255, 230, 200, 90)))
p = M.waist_up(M.trim(M.perci('phone', ('squint', 'teeth', 'flat'), M.WIDE, 2.2, couch=False, table=False)), 0.66)
p = p.resize((int(p.width * 0.86), int(p.height * 0.86)), Image.LANCZOS); bg1.alpha_composite(p, (60, 980 - p.height + 40))
im.paste(bg1, (0, 0), panel_mask(P1))
# panel 2: ChatGPT firing on cyan halftone
bg2 = halftone((W, H), (40, 220, 255), (0, 110, 170), 30, (0.5, 0.1)); bg2.alpha_composite(speedlines((W, H), 1900, 420, (220, 255, 255, 90)))
g = M.trim(M.gpt_fig(arm=1.0)).transpose(Image.FLIP_LEFT_RIGHT); g = g.resize((int(g.width * 1.55), int(g.height * 1.55)), Image.LANCZOS)
bx, by = W - g.width + 120, 820 - g.height + 60
bg2.alpha_composite(g, (bx, by))
M.beam(bg2, [(bx + int(g.width * 0.02), by + int(g.height * 0.33)), (1100, 760)], (255, 255, 255), 34)
im.paste(bg2, (0, 0), panel_mask(P2))
# panel 3: the BROKE-bot charge on a burning street
bg3 = M.vgrad(W, H, [(0, (255, 120, 40)), (0.55, (200, 30, 40)), (1, (40, 8, 20))]); d3 = ImageDraw.Draw(bg3)
for k in range(12): x = k * 230 - 60; h = R.randint(120, 320); d3.rectangle([x, 900 - h + 120, x + 200, 1100], fill=(60, 14, 30, 255))
d3.rectangle([0, 1180, W, H], fill=(40, 14, 24, 255))
bg3.alpha_composite(speedlines((W, H), 2600, 1250, (255, 200, 120, 60), 60))
for k, (x, s, lean) in enumerate(((2250, 0.78, 0.06), (1950, 0.62, 0.1), (1700, 0.72, 0.04), (1430, 0.58, 0.12), (1180, 0.66, 0.08), (900, 0.52, 0.1))):
    bot(bg3, x, 1480 - (1 - s) * 140, s, lean)
for k in range(6): x = R.randint(700, 2200); y = R.randint(1150, 1300); M.beam(bg3, [(x, y), (x - R.randint(250, 450), y + R.randint(-60, 40))], (255, 40, 60), 14)
sfx(bg3, 'ZAP!', 540, 1260, 190, (40, 230, 255), 10); sfx(bg3, 'BOOM!', 2180, 1060, 150, (255, 214, 10), -12)
im.paste(bg3, (0, 0), panel_mask(P3))
# ink borders around panels
d = ImageDraw.Draw(im)
for P in (P1, P2, P3): d.line(P + [P[0]], fill=INK, width=16, joint='curve')
# --- centre starburst title
burst(d, W / 2 + 30, 700, 170, 300, 18, (255, 214, 10, 255))
lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
for k, (word, size, col) in enumerate((('HOLD', 230, (255, 255, 255)), ('THE BLOCK', 200, (255, 60, 70)))):
    f = F(ANTON, size); y = 610 + k * 200
    ld.text((W / 2 + 30 + 12, y + 14), word, font=f, fill=INK, anchor='mm', stroke_width=16, stroke_fill=INK)
    ld.text((W / 2 + 30, y), word, font=f, fill=col + (255,), anchor='mm', stroke_width=16, stroke_fill=INK)
im.alpha_composite(lay.rotate(-6, center=(W / 2, 700), resample=Image.BICUBIC))
# caption boxes, comic style
d = ImageDraw.Draw(im)
def capbox(x, y, text, size, fill=(255, 214, 10), rot=-3):
    f = F(ANTON, size); w = f.getlength(text) + 60; lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
    ld.rectangle([x, y, x + w, y + size * 1.35], fill=fill + (255,), outline=INK, width=10); ld.text((x + 30, y + size * 0.68), text, font=f, fill=INK, anchor='lm')
    im.alpha_composite(lay.rotate(rot, center=(x + w / 2, y), resample=Image.BICUBIC))
capbox(60, 50, 'PERCI SHORTI', 80)
capbox(1500, 60, 'ONLINE SQUADS · UP TO 8', 62, (255, 255, 255), 2)
capbox(820, 1370, 'BROKE-PILOT WANTS YOUR BLOCK.', 70, (255, 255, 255), 0)
M.wm(im); im.convert('RGB').save('games/block-art.jpg', quality=88, optimize=True); print('saved games/block-art.jpg')
