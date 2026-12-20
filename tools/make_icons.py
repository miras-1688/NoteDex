#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NoteDex 动漫卡通风图标生成（Pillow）。
输出 assets/icon-1024.png / icon-512.png / icon-192.png / icon-64.png / apple-touch-icon.png / app.ico，
以及 desktop/NoteDex.ico。"""
import math
import os
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "assets")
S = 1024
INK = (43, 45, 91, 255)
SUN = (255, 210, 63, 255)
CORAL = (255, 122, 107, 255)
CREAM = (255, 250, 240, 255)
WHITE = (255, 255, 255, 255)

img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
px = img.load()
# 三段天空渐变底：天蓝 → 浅蓝 → 樱粉
stops = [(0.0, (109, 196, 255)), (0.55, (176, 226, 255)), (1.0, (255, 226, 241))]
for y in range(S):
    t = y / (S - 1)
    for i in range(len(stops) - 1):
        t0, c0 = stops[i]
        t1, c1 = stops[i + 1]
        if t0 <= t <= t1:
            k = (t - t0) / (t1 - t0)
            px_row = (
                int(c0[0] + (c1[0] - c0[0]) * k),
                int(c0[1] + (c1[1] - c0[1]) * k),
                int(c0[2] + (c1[2] - c0[2]) * k),
                255,
            )
            break
    for x in range(S):
        px[x, y] = px_row

d = ImageDraw.Draw(img)

# 柔和的白色光斑（背景装饰，替代原来一大团云）
glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([40, 40, 460, 420], fill=(255, 255, 255, 90))
gd.ellipse([640, 690, 990, 1010], fill=(255, 255, 255, 105))
glow = glow.filter(ImageFilter.GaussianBlur(26))
img.alpha_composite(glow)
d = ImageDraw.Draw(img)


def star_pts(cx, cy, r, inner=0.46):
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * inner
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    return pts


def star(cx, cy, r, fill, outline=INK, w=14, inner=0.46):
    pts = star_pts(cx, cy, r, inner)
    d.polygon(pts, fill=fill)
    if outline:
        d.line(pts + [pts[0]], fill=outline, width=w, joint="curve")
        # 补一下五个外角，让描边转角圆润
        for x, y in pts + [pts[0]]:
            rr = w / 2
            d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=outline)
        pts2 = star_pts(cx, cy, r, inner)
        d.polygon(pts2, fill=fill)


def sparkle(cx, cy, r, fill=WHITE):
    """四角星闪光"""
    pts = []
    for i in range(8):
        ang = -math.pi / 2 + i * math.pi / 4
        rr = r if i % 2 == 0 else r * 0.32
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    d.polygon(pts, fill=fill)


# 背景小闪光
sparkle(140, 150, 46, (255, 255, 255, 235))
sparkle(900, 880, 38, (255, 255, 255, 235))
sparkle(112, 800, 28, (255, 255, 255, 200))

# 右上角主星（品牌点缀）
star(836, 206, 76, CORAL, w=16)

# 背后第二张钞票（薄荷绿，向左上错开露出边，暗示一叠卡册）
d.rounded_rectangle([88, 236, 832, 720], radius=92, fill=(61, 220, 151, 255), outline=INK, width=30)

# 主钞票：明黄底
bx0, by0, bx1, by1 = 160, 300, 924, 792
# 投影
shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
sd = ImageDraw.Draw(shadow)
sd.rounded_rectangle([bx0 + 22, by0 + 36, bx1 + 22, by1 + 36], radius=96, fill=(43, 45, 91, 95))
shadow = shadow.filter(ImageFilter.GaussianBlur(10))
img.alpha_composite(shadow)
d = ImageDraw.Draw(img)

d.rounded_rectangle([bx0, by0, bx1, by1], radius=96, fill=SUN, outline=INK, width=36)

# 内框
ix0, iy0, ix1, iy1 = bx0 + 80, by0 + 80, bx1 - 80, by1 - 80
d.rounded_rectangle([ix0, iy0, ix1, iy1], radius=50, fill=CREAM, outline=INK, width=24)
cx, cy = (bx0 + bx1) // 2, (by0 + by1) // 2
# 中间的珊瑚星（品牌主记号）
star(cx, cy, 92, CORAL, w=16, inner=0.48)
# 左右小圆点
for x in (ix0 + 58, ix1 - 58):
    d.ellipse([x - 27, cy - 27, x + 27, cy + 27], fill=INK)

big = img.resize((512, 512), Image.LANCZOS)
img.save(os.path.join(OUT, "icon-1024.png"), optimize=True)
big.save(os.path.join(OUT, "icon-512.png"), optimize=True)
img.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, "icon-192.png"), optimize=True)
img.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, "apple-touch-icon.png"), optimize=True)
img.resize((64, 64), Image.LANCZOS).save(os.path.join(OUT, "icon-64.png"), optimize=True)
img.resize((256, 256), Image.LANCZOS).save(os.path.join(OUT, "app.ico"), sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
desktop = os.path.join(ROOT, "desktop")
if os.path.isdir(desktop):
    img.resize((256, 256), Image.LANCZOS).save(os.path.join(desktop, "NoteDex.ico"), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print("icons done")
