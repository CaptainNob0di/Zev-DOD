"""Cover art for Crutch Dash: a staged gameplay frame + title. Run from the repo root after capturing /tmp/eps/cd_art_raw.png."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ANTON = '/home/claude/ep3/fonts/Anton-Regular.ttf'
import glob, os
if not os.path.exists(ANTON): ANTON = (glob.glob('/home/claude/**/Anton*.ttf', recursive=True) + glob.glob('/usr/share/fonts/**/Anton*.ttf', recursive=True))[0]
POP = (glob.glob('/home/claude/**/Poppins-Bold.ttf', recursive=True) + glob.glob('/usr/share/fonts/**/Poppins-Bold.ttf', recursive=True))[0]
im = Image.open('/tmp/eps/cd_art_raw.png').convert('RGBA').resize((2400, 1500), Image.LANCZOS)
ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
for y in range(560): d.line([(0, y), (2400, y)], fill=(20, 8, 30, int(190 * (1 - y / 560))))
im.alpha_composite(ov); d = ImageDraw.Draw(im)
def txt(xy, s, size, fill, stroke=10, anchor='mm', font=ANTON):
    f = ImageFont.truetype(font, size)
    d.text((xy[0] + 14, xy[1] + 16), s, font=f, fill=(16, 8, 20, 255), anchor=anchor, stroke_width=stroke, stroke_fill=(16, 8, 20, 255))
    d.text(xy, s, font=f, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=(16, 8, 20, 255))
txt((1200, 150), 'PERCI SHORTI', 120, (255, 255, 255, 255), 8)
txt((1200, 330), 'CRUTCH DASH', 270, (255, 214, 10, 255), 14)
txt((1200, 1400), 'BROKEN LEG. NO BRAKES.', 96, (255, 255, 255, 255), 8, font=ANTON)
im.convert('RGB').save('games/crutch-art.jpg', quality=86, optimize=True)
print('saved games/crutch-art.jpg')
