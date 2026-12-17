#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NoteDex · 国旗 SVG 下载
来源：lipis/flag-icons (MIT License) https://github.com/lipis/flag-icons
下载 assets/flags/<cc>.svg，供卡片展示（离线可用）。地区代码与 ISO 3166-1 alpha-2 一致。
用法：python tools/fetch_flags.py
"""
import json, os, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "assets", "flags")
os.makedirs(OUT, exist_ok=True)
BASE = "https://cdn.jsdelivr.net/gh/lipis/flag-icons@main/flags/4x3/"
UA = {"User-Agent": "NoteDexBuilder/1.0"}

def main():
    data = json.loads(open(os.path.join(ROOT, "assets", "data.js"), encoding="utf-8").read().split("window.NOTEDEX_DATA = ", 1)[1].rstrip().rstrip(";"))
    ok = miss = 0
    for c in data["countries"]:
        cc = c["id"].lower()
        if len(cc) != 2 or not cc.isalpha():
            continue
        path = os.path.join(OUT, cc + ".svg")
        if os.path.exists(path):
            ok += 1
            continue
        try:
            req = urllib.request.Request(BASE + cc + ".svg", headers=UA)
            svg = urllib.request.urlopen(req, timeout=20).read()
            if b"<svg" in svg[:200]:
                open(path, "wb").write(svg)
                ok += 1
            else:
                miss += 1
        except Exception:
            miss += 1
        time.sleep(0.05)
    print("flags ok:", ok, "missing:", miss)

if __name__ == "__main__":
    main()
