#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NoteDex · 卡片缩略图生成
为 assets/img/notes/ 下的 640x320 WebP 生成 400x200 的 *-400.webp 缩略图，
供前端 <img srcset> 在卡片上按屏幕宽度选择，详情页和大图仍使用 640w 原图。

用法：python tools/make_thumbs.py [--force]
"""
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
NOTES = os.path.join(os.path.dirname(HERE), "assets", "img", "notes")
THUMB_W, THUMB_H = 400, 200
QUALITY = 78


def thumb_path(path):
    return path[:-5] + "-400.webp"


def main(force=False):
    made = skipped = 0
    for name in sorted(os.listdir(NOTES)):
        if not name.endswith(".webp") or name.endswith("-400.webp"):
            continue
        src = os.path.join(NOTES, name)
        dst = thumb_path(src)
        if not force and os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
            skipped += 1
            continue
        img = Image.open(src).convert("RGB")
        img.resize((THUMB_W, THUMB_H), Image.LANCZOS).save(dst, "WEBP", quality=QUALITY, method=4)
        made += 1
    print(f"thumbs: made {made}, skipped {skipped}")


if __name__ == "__main__":
    main("--force" in sys.argv)
