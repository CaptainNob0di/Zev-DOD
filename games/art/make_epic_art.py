"""Epic cover art for Hold the Block and Glitch Beam (replaces the first versions from make_new_art.py, which still makes Dream City). Run from the repo root."""
import sys, math, random
sys.path.insert(0, '/home/claude/zev-dod/games/art'); sys.argv = ['x']
import importlib.util
spec = importlib.util.spec_from_file_location('mna', 'games/art/make_new_art.py'); M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M)
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance
import numpy as np
W, H, F, ANTON, INK = M.W, M.H, M.F, M.ANTON, M.INK
R = random.Random(5)

def rays(cx, cy, col, n=28, a=90, spread=1.0):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for k in range(n):
        ang = k / n * 2 * math.pi + R.uniform(-0.05, 0.05); w = R.uniform(0.02, 0.06) * spread
        d.polygon([(cx, cy), (cx + 4000 * math.cos(ang - w), cy + 4000 * math.sin(ang - w)), (cx + 4000 * math.cos(ang + w), cy + 4000 * math.sin(ang + w))], fill=col + (R.randint(a // 3, a),))
    return lay.filter(ImageFilter.GaussianBlur(14))
def metal_title(im, text, y, size, top=(255, 240, 150), bot=(255, 140, 0), stroke=16, shadow=(16, 8, 20)):
    f = F(ANTON, size)
    while f.getlength(text) > W - 140: size -= 8; f = F(ANTON, size)
    mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).text((W / 2, y), text, font=f, anchor='mm', fill=255)
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
    for dy in range(22, 0, -2): sd.text((W / 2 + dy * 0.6, y + dy), text, font=f, anchor='mm', fill=shadow + (255,), stroke_width=stroke, stroke_fill=shadow + (255,))
    im.alpha_composite(sh)
    ol = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(ol).text((W / 2, y), text, font=f, anchor='mm', fill=INK, stroke_width=stroke, stroke_fill=INK); im.alpha_composite(ol)
    bb = mask.getbbox(); g = M.vgrad(W, bb[3] - bb[1] + 2, [(0, top), (0.5, (255, 255, 255) if top[0] > 200 else top), (0.55, bot), (1, bot)])
    fill = Image.new('RGBA', (W, H), (0, 0, 0, 0)); fill.paste(g, (0, bb[1])); fill.putalpha(mask); im.alpha_composite(fill)
def chroma(im, px):
    a = np.array(im); out = a.copy(); out[:, :, 0] = np.roll(a[:, :, 0], px, 1); out[:, :, 2] = np.roll(a[:, :, 2], -px, 1); return Image.fromarray(out)

# ================= HOLD THE BLOCK: siege on the block =================
def block():
    im = M.vgrad(W, H, [(0, (25, 4, 18)), (0.35, (120, 14, 30)), (0.62, (255, 90, 40)), (0.75, (255, 170, 80)), (1, (60, 20, 30))])
    VX, VY = W * 0.55, 860   # vanishing point
    im.alpha_composite(rays(VX, VY, (255, 140, 60), 34, 110))
    im.alpha_composite(M.glow((1600, 1600), (255, 160, 80), 420, 255), (int(VX - 800), VY - 800))
    # giant BROKE-pilot in the burning sky + lightning
    im.alpha_composite(M.glow((1600, 1600), (255, 0, 40), 480, 220), (int(VX - 800), 610 - 800))
    b = M.broke(560); im.alpha_composite(b, (int(VX - 280), 610 - 280))
    d = ImageDraw.Draw(im)
    for k in range(5):
        x = R.randint(100, W - 100); pts = [(x, 0)]
        for s in range(8): pts.append((pts[-1][0] + R.randint(-90, 90), pts[-1][1] + R.randint(60, 110)))
        lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay); ld.line(pts, fill=(255, 80, 120, 200), width=16); lay = lay.filter(ImageFilter.GaussianBlur(10)); ImageDraw.Draw(lay).line(pts, fill=(255, 230, 240, 255), width=4); im.alpha_composite(lay)
    # buildings in one-point perspective on both sides
    d = ImageDraw.Draw(im)
    for side in (-1, 1):
        for k in range(7):
            x0 = VX + side * (180 + k * k * 34); x1 = VX + side * (180 + (k + 1) ** 2 * 34)
            top0 = VY - 140 - k * 62; top1 = VY - 140 - (k + 1) * 62
            col = (30 + k * 4, 10 + k * 2, 30 + k * 3)
            d.polygon([(x0, top0), (x1, top1), (x1, H), (x0, H)], fill=col + (255,))
            for wy in range(0, 10):
                for wx in range(0, 3):
                    t0 = (wx + 0.2) / 3; t1 = (wx + 0.7) / 3; fy = wy / 10
                    xa, xb = x0 + (x1 - x0) * t0, x0 + (x1 - x0) * t1
                    ya = lambda t, f: (top0 + (top1 - top0) * t) + (H - (top0 + (top1 - top0) * t)) * f
                    if R.random() < 0.32: d.polygon([(xa, ya(t0, fy)), (xb, ya(t1, fy)), (xb, ya(t1, fy + 0.05)), (xa, ya(t0, fy + 0.05))], fill=(255, 130 + R.randint(0, 70), 50, 190))
    # street
    d.polygon([(VX - 180, VY), (VX + 180, VY), (W + 600, H), (-600, H)], fill=(40, 18, 28, 255))
    for k in range(10):
        t0 = (k / 10) ** 2; t1 = ((k + 0.5) / 10) ** 2
        d.polygon([(VX - 6 - 30 * t0, VY + (H - VY) * t0), (VX + 6 + 30 * t0, VY + (H - VY) * t0), (VX + 6 + 30 * t1, VY + (H - VY) * t1), (VX - 6 - 30 * t1, VY + (H - VY) * t1)], fill=(255, 200, 60, 255))
    im.alpha_composite(M.glow((2000, 900), (255, 150, 70), 420, 160), (int(VX - 1000), VY - 300)); d = ImageDraw.Draw(im)
    # bot army marching out of the glow
    for k in range(40):
        t = R.uniform(0.02, 0.42); x = VX + R.uniform(-1, 1) * (180 + 900 * t); base = VY + (H - VY) * t; s = 0.12 + t * 0.9
        M.bot(d, x, base, s, (20, 10, 18))
    # drones
    for k in range(26):
        x, y, r = R.randint(200, W - 200), R.randint(380, 820), R.randint(8, 22)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(20, 10, 18, 255)); d.ellipse([x - r * 0.4, y - r * 0.4, x + r * 0.4, y + r * 0.4], fill=(255, 40, 60, 255))
    # red bolts raining in, cyan beams answering
    for k in range(9):
        x = R.randint(500, W - 300); y = R.randint(700, 1000); M.beam(im, [(x, y), (x - R.randint(200, 500), y + R.randint(120, 300))], (255, 40, 60), 12)
    # smoke + embers
    sm = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(sm)
    for k in range(40): x, y, r = R.randint(-100, W), R.randint(900, H), R.randint(80, 260); sd.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(30, 10, 20, R.randint(40, 110)))
    im.alpha_composite(sm.filter(ImageFilter.GaussianBlur(40)))
    d = ImageDraw.Draw(im)
    for k in range(260): x, y = R.randint(0, W), R.randint(200, H); s = R.uniform(2, 7); d.ellipse([x, y, x + s, y + s], fill=(255, R.randint(150, 230), 80, R.randint(120, 255)))
    # heroes: ChatGPT and Perci back to back in front, rim lit
    g = M.trim(M.gpt_fig(arm=1.0)); g = g.transpose(Image.FLIP_LEFT_RIGHT); g = g.resize((int(g.width * 1.25), int(g.height * 1.25)), Image.LANCZOS)
    p = M.waist_up(M.trim(M.perci('up', ('open', 'shout', 'flat'), M.WIDE, 2.2, couch=False, table=False))); p = p.resize((int(p.width * 0.72), int(p.height * 0.72)), Image.LANCZOS)
    for spr, x, col in ((g, W - g.width + 160, (0, 230, 255)), (p, 30, (255, 150, 60))):
        a = spr.split()[3]; rim = Image.new('RGBA', spr.size, col + (0,)); rim.putalpha(a.filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(14)))
        im.alpha_composite(rim, (x, H - spr.height + 30)); im.alpha_composite(spr, (x, H - spr.height + 30))
    # ChatGPT blaster beam straight into the bot army
    gx = W - g.width + 160; M.beam(im, [(gx + int(g.width * 0.015), H - g.height + 30 + int(g.height * 0.33)), (VX + 120, VY + 60)], (0, 230, 255), 40)
    im.alpha_composite(M.glow((500, 500), (200, 255, 255), 120, 255), (int(VX + 120 - 250), VY + 60 - 250))
    # vignette + grade
    vg = Image.new('L', (W, H), 0); ImageDraw.Draw(vg).ellipse([-500, -400, W + 500, H + 400], fill=255); vg = vg.filter(ImageFilter.GaussianBlur(200))
    dark = Image.new('RGBA', (W, H), (10, 0, 6, 255)); dark.putalpha(Image.eval(vg, lambda v: int((255 - v) * 0.6))); im.alpha_composite(dark)
    # title
    d = ImageDraw.Draw(im); f = F(ANTON, 96)
    d.text((W / 2 + 8, 118 + 8), 'PERCI SHORTI', font=f, fill=INK, anchor='mm', stroke_width=8, stroke_fill=INK); d.text((W / 2, 118), 'PERCI SHORTI', font=f, fill=(255, 255, 255), anchor='mm', stroke_width=8, stroke_fill=INK)
    metal_title(im, 'HOLD THE BLOCK', 290, 290)
    band = Image.new('RGBA', (W, 150), (10, 0, 6, 0)); bd = ImageDraw.Draw(band)
    f = F(ANTON, 84); txt = 'ONE BLOCK. ONE SQUAD. NO RETREAT.'
    im.alpha_composite(band, (0, H - 150)); d = ImageDraw.Draw(im)
    d.text((W / 2 + 6, H - 80 + 8), txt, font=f, fill=INK, anchor='mm', stroke_width=8, stroke_fill=INK); d.text((W / 2, H - 80), txt, font=f, fill=(255, 214, 10), anchor='mm', stroke_width=8, stroke_fill=INK)
    M.wm(im); im.convert('RGB').save('games/block-art.jpg', quality=88, optimize=True)

# ================= GLITCH BEAM: inside the glitch =================
def beam():
    im = M.vgrad(W, H, [(0, (4, 2, 20)), (0.5, (20, 6, 50)), (1, (2, 30, 40))])
    d = ImageDraw.Draw(im)
    # perspective neon grid floor
    HZ = 900; grid = Image.new('RGBA', (W, H), (0, 0, 0, 0)); gd = ImageDraw.Draw(grid)
    for k in range(-24, 25): gd.line([(W / 2 + k * 30, HZ), (W / 2 + k * 420, H)], fill=(255, 60, 220, 160), width=3)
    for k in range(1, 16): t = (k / 15) ** 2.2; y = HZ + (H - HZ) * t; gd.line([(0, y), (W, y)], fill=(255, 60, 220, int(60 + 140 * t)), width=3)
    im.alpha_composite(grid.filter(ImageFilter.GaussianBlur(3))); im.alpha_composite(grid)
    # stars + data rain
    for k in range(300): x, y = R.randint(0, W), R.randint(0, HZ); s = R.uniform(1, 3.5); d.ellipse([x, y, x + s, y + s], fill=(200, 255, 255, R.randint(60, 220)))
    fr = Image.new('RGBA', (W, H), (0, 0, 0, 0)); fd = ImageDraw.Draw(fr); f = F(M.POP, 26)
    for k in range(60):
        x = R.randint(0, W); y = R.randint(-200, HZ)
        for j in range(R.randint(4, 12)): fd.text((x, y + j * 30), R.choice('01▮/\\'), font=f, fill=(0, 255, 200, max(20, 200 - j * 18)))
    im.alpha_composite(fr)
    # ChatGPT's giant screen face as the beam source, top-left, half glitched
    sc = Image.new('RGBA', (900, 700), (0, 0, 0, 0)); sd = ImageDraw.Draw(sc)
    sd.rounded_rectangle([20, 20, 880, 680], 70, fill=(10, 14, 22, 255), outline=(0, 230, 255, 255), width=14)
    sd.rounded_rectangle([70, 70, 830, 630], 40, fill=(4, 18, 28, 255))
    for ex in (300, 600): sd.rounded_rectangle([ex - 55, 210, ex + 55, 330], 26, fill=(34, 230, 255, 255))
    sd.rectangle([380, 470, 520, 500], fill=(34, 230, 255, 255))
    sc = sc.rotate(10, resample=Image.BICUBIC, expand=True)
    im.alpha_composite(M.glow((1500, 1500), (0, 200, 255), 460, 170), (-450, -380)); im.alpha_composite(sc, (-60, 40))
    # mirror shards floating in 3D, beam ricochets through them into phones
    shards = [(960, 560, 0.55, 30), (1540, 860, 0.7, -35), (1150, 1180, 0.85, 20), (1700, 520, 0.6, 50), (2150, 1050, 0.75, -15)]
    pts = [(700, 430)] + [(x, y) for x, y, s, r in shards]
    # split into rainbow at the last shard
    M.beam(im, pts, (0, 230, 255), 40)
    last = pts[-1]
    for col, end in (((255, 60, 220), (W + 100, 1250)), ((125, 255, 106), (W + 100, 1450)), ((255, 214, 10), (2000, H + 100))): M.beam(im, [last, end], col, 26)
    for x, y, s, r in shards:
        sh = Image.new('RGBA', (int(520 * s), int(520 * s)), (0, 0, 0, 0)); hd = ImageDraw.Draw(sh); c = 260 * s
        poly = [(c - 210 * s, c - 40 * s), (c + 200 * s, c - 90 * s), (c + 220 * s, c + 30 * s), (c - 180 * s, c + 80 * s)]
        hd.polygon(poly, fill=(200, 240, 255, 230), outline=(255, 255, 255, 255)); hd.line([poly[0], poly[2]], fill=(255, 255, 255, 180), width=4)
        sh = sh.rotate(r, resample=Image.BICUBIC); im.alpha_composite(M.glow(sh.size, (120, 240, 255), 160 * s, 120), (int(x - 260 * s), int(y - 260 * s))); im.alpha_composite(sh, (int(x - 260 * s), int(y - 260 * s)))
    # glowing phones caught in the beam
    d = ImageDraw.Draw(im)
    for (x, y, s) in ((1240, 690, 1.0), (1350, 1030, 1.2), (1720, 650, 0.9)):
        im.alpha_composite(M.glow((500, 500), (125, 255, 106), 140, 200), (int(x - 250), int(y - 250))); d = ImageDraw.Draw(im); M.phone(d, x, y, s, True)
    # BROKE-pilot cracked + glitching on the right
    b = M.broke(520); im.alpha_composite(M.glow((1200, 1200), (255, 30, 60), 360, 190), (2020 - 600, 600 - 600))
    for k, off in enumerate((-26, 0, 26)):
        t = b.copy(); a = np.array(t); 
        if k == 0: a[:, :, 1:] = 0
        if k == 2: a[:, :, :2] = 0
        a[:, :, 3] = (a[:, :, 3] * (0.55 if k != 1 else 1)).astype('uint8'); im.alpha_composite(Image.fromarray(a), (2020 - 260 + off, 600 - 260))
    d = ImageDraw.Draw(im)
    d.line([(1860, 430), (1960, 560), (1920, 640), (2040, 780)], fill=(255, 255, 255, 255), width=8)
    # Perci in the corner, shocked, phone in hand
    p = M.waist_up(M.trim(M.perci('phone', ('open', 'shout', 'flat'), M.WIDE, 2.2, couch=False, table=False))); p = p.resize((int(p.width * 0.72), int(p.height * 0.72)), Image.LANCZOS)
    a = p.split()[3]; rim = Image.new('RGBA', p.size, (255, 60, 220, 0)); rim.putalpha(a.filter(ImageFilter.MaxFilter(21)).filter(ImageFilter.GaussianBlur(12)))
    im.alpha_composite(rim, (40, H - p.height + 20)); im.alpha_composite(p, (40, H - p.height + 20))
    # glitch slices across the whole frame
    arr = np.array(im)
    for k in range(14):
        y = R.randint(0, H - 40); h = R.randint(4, 26); arr[y:y + h] = np.roll(arr[y:y + h], R.randint(-60, 60), axis=1)
    im = Image.fromarray(arr)
    # title with RGB split
    t = Image.new('RGBA', (W, H), (0, 0, 0, 0)); metal_title(t, 'GLITCH BEAM', 250, 300, top=(180, 255, 255), bot=(0, 200, 255))
    for col, dx in (((255, 0, 200), -14), ((0, 255, 160), 14)):
        ghost = Image.new('RGBA', (W, H), col + (0,)); ghost.putalpha(t.split()[3].point(lambda v: int(v * 0.6))); im.alpha_composite(ghost, (dx, 0))
    im.alpha_composite(t)
    d = ImageDraw.Draw(im); f = F(ANTON, 92)
    d.text((W / 2 + 6, 80 + 8), 'PERCI SHORTI', font=f, fill=INK, anchor='mm', stroke_width=8, stroke_fill=INK); d.text((W / 2, 80), 'PERCI SHORTI', font=f, fill=(255, 255, 255), anchor='mm', stroke_width=8, stroke_fill=INK)
    f = F(ANTON, 84); txt = 'BEND THE BEAM. BEAT THE BOT.'
    d.text((W / 2 + 300 + 6, H - 80 + 8), txt, font=f, fill=INK, anchor='mm', stroke_width=8, stroke_fill=INK); d.text((W / 2 + 300, H - 80), txt, font=f, fill=(255, 255, 255), anchor='mm', stroke_width=8, stroke_fill=INK)
    M.wm(im); im.convert('RGB').save('games/beam-art.jpg', quality=88, optimize=True)

if __name__ == '__main__':
    block(); beam(); print('ok')
