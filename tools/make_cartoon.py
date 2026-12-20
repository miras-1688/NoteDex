#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NoteDex 钞票风标签生成（README 徽章用）。
输出 docs/cartoon/<name>.svg —— 把「地区数 / 面额数 / 真钞照片数 / PWA / License」做成一张张
不同货币的卡通钞票标签。数字直接从 assets/data.js 统计，数据更新后重跑即可。"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "docs", "cartoon")
INK = "#2b2d5b"
CREAM = "#fffaf0"
FONT = "'Baloo 2','Arial Rounded MT Bold','Hiragino Maru Gothic ProN','PingFang SC',Arial,'Segoe UI Symbol','Noto Sans Symbols 2','Apple Symbols',sans-serif"


def stats():
    s = open(os.path.join(ROOT, "assets", "data.js"), encoding="utf-8").read()
    d = json.loads(s[s.index("{"):s.rindex("}") + 1])
    cs = d["countries"]
    notes = [n for c in cs for n in c.get("notes", [])]
    imgs = [n for n in notes if n.get("img")]
    covered = set(n["img"].split("/")[-1].split("-")[0] for n in imgs)
    legacy = sum(1 for n in notes if n.get("legacy"))
    return {
        "countries": len(cs),
        "denominations": len(notes),
        "current": len(notes) - legacy,
        "photos": len(imgs),
        "covered": len(covered),
    }


def sparkle_pts(cx, cy, r):
    pts = []
    for i in range(8):
        ang = -math.pi / 2 + i * math.pi / 4
        rr = r if i % 2 == 0 else r * 0.32
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)


# 金额标签用不同货币的配色：name, 符号, 主色, 浅色, 深色, 数值, 说明
def build(name, symbol, base, light, dark, value, label):
    spark = (
        f'<polygon points="{sparkle_pts(296, 22, 7)}" fill="#fff" opacity=".85"/>'
        f'<polygon points="{sparkle_pts(292, 74, 5)}" fill="#fff" opacity=".7"/>'
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 96" role="img" aria-label="{label} {value}">
  <defs>
    <linearGradient id="g{name}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="{light}"/>
      <stop offset=".55" stop-color="{base}"/>
      <stop offset="1" stop-color="{dark}"/>
    </linearGradient>
  </defs>
  <rect x="4" y="7" width="312" height="85" rx="20" fill="{INK}" opacity=".22"/>
  <rect x="4" y="4" width="312" height="85" rx="20" fill="url(#g{name})" stroke="{INK}" stroke-width="5.5"/>
  <rect x="13" y="13" width="294" height="67" rx="13" fill="none" stroke="#fff" stroke-opacity=".78" stroke-width="2.4"/>
  {spark}
  <circle cx="46" cy="47" r="23" fill="{CREAM}" stroke="{INK}" stroke-width="4"/>
  <text x="46" y="47" text-anchor="middle" dominant-baseline="central" font-family="{FONT}" font-size="24" font-weight="800" fill="{INK}">{symbol}</text>
  <text x="82" y="38" font-family="{FONT}" font-size="14" font-weight="800" fill="#fff" opacity=".95" letter-spacing="1">{label}</text>
  <text x="82" y="69" font-family="{FONT}" font-size="29" font-weight="800" fill="#fff" stroke="{INK}" stroke-width="5" paint-order="stroke" stroke-linejoin="round" letter-spacing=".5">{value}</text>
</svg>
'''


st = stats()
BADGES = [
    # name, 符号, base, light, dark, 数值, 说明 —— 共 8 张，README 里排成 4 + 4 两行
    ("regions", "€", "#5ab8ff", "#a9dcff", "#2a8fe0", str(st["countries"]), "国家 / 地区 · REGIONS"),
    ("denominations", "$", "#3ddc97", "#8ff0c8", "#1fa873", str(st["denominations"]), "纸币面额 · DENOMINATIONS"),
    ("photos", "¥", "#ff8fc0", "#ffc4e1", "#e05f9a", str(st["photos"]), "真钞照片 · REAL PHOTOS"),
    ("current", "₩", "#2fb8c4", "#8fe3ea", "#1c8b96", str(st["current"]), "现行流通 · CURRENT"),
    ("covered", "₹", "#ff7a6b", "#ffb3a8", "#d9574a", str(st["covered"]), "照片覆盖 · COVERED"),
    ("pwa", "£", "#9b7bff", "#c9b8ff", "#6f52d9", "PWA", "离线可用 · OFFLINE READY"),
    ("license", "Fr", "#ffb03b", "#ffd79a", "#d98a00", "MIT", "开源许可 · LICENSE"),
    ("deps", "₫", "#ffd23f", "#ffe58f", "#d9a300", "0", "第三方依赖 · ZERO DEPS"),
]

os.makedirs(OUT, exist_ok=True)
for args in BADGES:
    path = os.path.join(OUT, args[0] + ".svg")
    with open(path, "w", encoding="utf-8") as f:
        f.write(build(*args))
    print("wrote", os.path.relpath(path, ROOT))
