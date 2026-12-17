#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NoteDex · 内置照片下载与归一化
读取 tools/photo_sources.json 里登记的 Wikimedia Commons 文件（公共领域 / CC），
下载原图并统一处理为 640x320 的 WebP（居中、等比缩放、留暖白边），输出到 assets/img/notes/。
同时生成 assets/img/notes/CREDITS.json 供署名。

用法：python tools/fetch_photos.py [--force]
"""
import io, json, os, sys, time, urllib.parse, urllib.request
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "assets", "img", "notes")
CACHE = os.path.join(HERE, ".cache", "photos")
os.makedirs(OUT, exist_ok=True)
os.makedirs(CACHE, exist_ok=True)

UA = {"User-Agent": "NoteDexBuilder/1.0 (personal open-source project; github miras-1688)"}
W, H = 640, 320
BG = (244, 241, 234, 255)
PAD_X, PAD_Y = 20, 20

def api(**params):
    params.setdefault("format", "json")
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=UA)
    return json.load(urllib.request.urlopen(req, timeout=40))

def fetch_bytes(url):
    last = None
    for wait in (0, 10, 25, 50):
        if wait:
            time.sleep(wait)
        try:
            req = urllib.request.Request(url, headers=UA)
            return urllib.request.urlopen(req, timeout=90).read()
        except Exception as e:
            last = e
            print("   retry in", wait, "->", e)
    raise last

def normalize(img):
    img = img.convert("RGBA")
    # 去除透明边后放到统一暖白底上（若原图本来不透明则背景不变）
    canvas = Image.new("RGBA", (W, H), BG)
    max_w, max_h = W - PAD_X * 2, H - PAD_Y * 2
    scale = min(max_w / img.width, max_h / img.height)
    nw, nh = max(1, round(img.width * scale)), max(1, round(img.height * scale))
    resized = img.resize((nw, nh), Image.LANCZOS)
    x, y = (W - nw) // 2, (H - nh) // 2
    canvas.alpha_composite(resized, (x, y))
    return canvas.convert("RGB")

def main(force=False):
    src = json.load(open(os.path.join(HERE, "photo_sources.json"), encoding="utf-8"))["photos"]
    keys = sorted(src.keys())
    # 批量查 Commons 原图地址（仅 file 类型）
    commons = [k for k in keys if src[k].get("file") and not src[k].get("url")]
    urls = {}
    for i in range(0, len(commons), 30):
        chunk = commons[i:i + 30]
        titles = "|".join("File:" + src[k]["file"] for k in chunk)
        r = api(action="query", titles=titles, prop="imageinfo", iiprop="url|extmetadata", iiurlwidth="1200")
        norm = {}
        for n in r.get("query", {}).get("normalized", []):
            norm[n["to"]] = n["from"]
        for pid, pg in r.get("query", {}).get("pages", {}).items():
            t = pg["title"]
            frm = norm.get(t, t)
            for k in chunk:
                if "File:" + src[k]["file"] == frm or "File:" + src[k]["file"] == t:
                    if "imageinfo" in pg:
                        urls[k] = pg["imageinfo"][0]
        time.sleep(1.0)

    credits = {}
    for k in keys:
        cc, nid = k.split(":", 1)
        out_name = f"{cc}-{nid}.webp"
        out_path = os.path.join(OUT, out_name)
        direct = src[k].get("url")
        info = urls.get(k)
        if not direct and not info:
            print("MISS", k, src[k].get("file"))
            continue
        if not os.path.exists(out_path) or force:
            raw = fetch_bytes(direct or info.get("thumburl") or info["url"])
            img = Image.open(io.BytesIO(raw))
            if src[k].get("crop"):
                img = img.crop(tuple(src[k]["crop"]))
            normalize(img).save(out_path, "WEBP", quality=86, method=6)
            print("OK  ", k, "->", out_name, os.path.getsize(out_path) // 1024, "KB")
            time.sleep(0.8)
        lic = src[k].get("license", "")
        if not lic and info:
            lic = (info.get("extmetadata", {}).get("LicenseShortName", {}) or {}).get("value", "")
        entry = {
            "img": "assets/img/notes/" + out_name,
            "credit": src[k]["credit"],
            "source": src[k]["source"],
            "license": lic
        }
        if src[k].get("file"):
            entry["file"] = src[k]["file"]
        credits[k] = entry
    json.dump(credits, open(os.path.join(OUT, "CREDITS.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("done:", len(credits), "photos")

if __name__ == "__main__":
    main("--force" in sys.argv)
