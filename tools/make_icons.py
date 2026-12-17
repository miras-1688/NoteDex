#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NoteDex 动漫卡通风图标生成（Pillow）。输出 assets/icon-512.png / icon-192.png / apple-touch-icon.png / app.ico"""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "assets")
S = 1024
INK = (43, 45, 91, 255)
SUN = (255, 210, 63, 255)
SUN_D = (217, 154, 0, 255)
CORAL = (255, 122, 107, 255)
CREAM = (255, 250, 240, 255)

img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
px = img.load()
# 天空渐变底
top, bot = (176, 224, 255), (255, 232, 243)
for y in range(S):
    t = y / (S - 1)
    for x in range(S):
        px[x, y] = (
            int(top[0] + (bot[0] - top[0]) * t),
            int(top[1] + (bot[1] - top[1]) * t),
            int(top[2] + (bot[2] - top[2]) * t),
            255,
        )
d = ImageDraw.Draw(img)
# 白云
for (x, y, r) in [(150, 190, 90), (250, 150, 70), (890, 840, 110), (800, 900, 80), (120, 860, 70)]:
    d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, 235))
# 小星星
def star(cx, cy, r, fill, outline=INK, w=10):
    import math
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * 0.45
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    d.polygon(pts, fill=fill)
    if outline:
        d.line(pts + [pts[0]], fill=outline, width=w, joint="curve")

star(820, 200, 78, CORAL)

# 钞票
bx0, by0, bx1, by1 = 132, 272, 892, 772
d.rounded_rectangle([bx0 + 16, by0 + 26, bx1 + 16, by1 + 26], radius=96, fill=(43, 45, 91, 70))
d.rounded_rectangle([bx0, by0, bx1, by1], radius=96, fill=SUN, outline=INK, width=34)
# 内框
d.rounded_rectangle([bx0 + 96, by0 + 92, bx1 - 96, by1 - 92], radius=54, fill=CREAM, outline=INK, width=24)
# 中间的星
star((bx0 + bx1) // 2, (by0 + by1) // 2, 104, CORAL, w=14)
# 左右小圆点
for cx in (bx0 + 178, bx1 - 178):
    d.ellipse([cx - 30, (by0 + by1) // 2 - 30, cx + 30, (by0 + by1) // 2 + 30], fill=INK)
# 高光
d.arc([bx0 + 60, by0 + 56, bx1 - 60, by1 - 60], start=200, end=250, fill=(255, 255, 255, 170), width=20)

big = img.resize((512, 512), Image.LANCZOS)
big.save(os.path.join(OUT, "icon-512.png"))
img.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, "icon-192.png"))
img.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, "apple-touch-icon.png"))
img.resize((64, 64), Image.LANCZOS).save(os.path.join(OUT, "icon-64.png"))
big.save(os.path.join(OUT, "app.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
print("icons done")
