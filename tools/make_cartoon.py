#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NoteDex 卡通货币卡面生成（README 展示用）。
输出 docs/cartoon/<code>.svg —— 九大货币各一张 2:1 卡通纸币，纯矢量、无外部依赖。"""
import math
import os
import hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "docs", "cartoon")
INK = "#2b2d5b"
CREAM = "#fffaf0"

# code, 中文名, 货币符号, 面额, 主色 base, 浅色 light, 深色 dark
NOTES = [
    ("usd", "美元", "$", "100", "#3ddc97", "#8ff0c8", "#1fa873"),
    ("eur", "欧元", "€", "100", "#5ab8ff", "#a9dcff", "#2a8fe0"),
    ("gbp", "英镑", "£", "50", "#9b7bff", "#c9b8ff", "#6f52d9"),
    ("jpy", "日元", "¥", "10,000", "#ff8fc0", "#ffc4e1", "#e05f9a"),
    ("cny", "人民币", "¥", "100", "#ff7a6b", "#ffb3a8", "#d9574a"),
    ("chf", "瑞士法郎", "Fr", "100", "#ffb03b", "#ffd79a", "#d98a00"),
    ("aud", "澳元", "$", "100", "#2fb8c4", "#8fe3ea", "#1c8b96"),
    ("cad", "加元", "$", "100", "#ffd23f", "#ffe58f", "#d9a300"),
    ("hkd", "港币", "$", "1,000", "#b8743f", "#e0b48f", "#8d5a3c"),
]

FONT = "'Baloo 2','Arial Rounded MT Bold','Hiragino Maru Gothic ProN','PingFang SC',Arial,sans-serif"


def star_pts(cx, cy, r, inner=0.46):
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * inner
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)


def sparkle_pts(cx, cy, r):
    pts = []
    for i in range(8):
        ang = -math.pi / 2 + i * math.pi / 4
        rr = r if i % 2 == 0 else r * 0.32
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)


def make(code, name, symbol, value, base, light, dark):
    dark_text = code == "cad"  # 明黄底用墨线字 + 白描边
    # 按面额长度自适应字号
    n = len(value)
    v_size = 94 if n <= 3 else (84 if n == 4 else 66)
    # 按代码做确定的装饰泡泡位置
    seed = int(hashlib.md5(code.encode()).hexdigest()[:8], 16)
    bubbles = []
    for i in range(5):
        seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
        bx = 46 + seed % 548
        seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
        by = 44 + seed % 232
        seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
        br = 14 + seed % 22
        bo = 0.10 + (seed % 10) / 70.0
        bubbles.append(f'<circle cx="{bx}" cy="{by}" r="{br}" fill="#fff" opacity="{bo:.2f}"/>')

    stroke_attr = f'fill="{CREAM}" stroke="{INK}" stroke-width="9"' if dark_text else f'fill="#fff" stroke="{INK}" stroke-width="10"'
    # 主符号勋章、面额、货币代码
    center = (
        f'<text x="320" y="{152 if n <= 4 else 150}" text-anchor="middle" font-family="{FONT}" font-size="{v_size}" font-weight="800" '
        f'{stroke_attr} paint-order="stroke" stroke-linejoin="round" letter-spacing="1">{value}</text>'
        f'<text x="320" y="{212 if n <= 4 else 206}" text-anchor="middle" font-family="{FONT}" font-size="27" font-weight="800" '
        f'fill="{INK}" opacity=".82" letter-spacing="7">{code.upper()}</text>'
    )
    # 左右勋章
    medals = ""
    for mx in (110, 530):
        medals += (
            f'<circle cx="{mx}" cy="160" r="48" fill="{CREAM}" stroke="{INK}" stroke-width="8"/>'
            f'<text x="{mx}" y="160" text-anchor="middle" dominant-baseline="central" font-family="{FONT}" '
            f'font-size="50" font-weight="800" fill="{INK}">{symbol}</text>'
        )
    # 底部三颗小星 + 角落闪光
    stars = ""
    for i, sx in enumerate((300, 320, 340)):
        stars += f'<polygon points="{star_pts(sx, 250, 7 if i == 1 else 5)}" fill="#fff" opacity=".9"/>'
    sparkles = (
        f'<polygon points="{sparkle_pts(64, 58, 12)}" fill="#fff" opacity=".85"/>'
        f'<polygon points="{sparkle_pts(578, 60, 10)}" fill="#fff" opacity=".8"/>'
        f'<polygon points="{sparkle_pts(574, 262, 9)}" fill="#fff" opacity=".75"/>'
        f'<polygon points="{sparkle_pts(66, 264, 9)}" fill="#fff" opacity=".75"/>'
    )
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 320" role="img" aria-label="卡通 {value} {name} 纸币">
  <defs>
    <linearGradient id="g{code}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="{light}"/>
      <stop offset=".55" stop-color="{base}"/>
      <stop offset="1" stop-color="{dark}"/>
    </linearGradient>
  </defs>
  <rect x="10" y="16" width="620" height="296" rx="36" fill="{INK}" opacity=".22"/>
  <rect x="10" y="10" width="620" height="296" rx="36" fill="url(#g{code})" stroke="{INK}" stroke-width="10"/>
  <rect x="30" y="30" width="580" height="256" rx="22" fill="none" stroke="#fff" stroke-opacity=".78" stroke-width="5"/>
  {"".join(bubbles)}
  {sparkles}
  {medals}
  {center}
  {stars}
</svg>
'''
    return svg


os.makedirs(OUT, exist_ok=True)
for code, name, symbol, value, base, light, dark in NOTES:
    path = os.path.join(OUT, code + ".svg")
    with open(path, "w", encoding="utf-8") as f:
        f.write(make(code, name, symbol, value, base, light, dark))
    print("wrote", os.path.relpath(path, ROOT))
