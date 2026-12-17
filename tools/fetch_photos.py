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

def _median(vals):
    vals = sorted(vals)
    return vals[len(vals) // 2] if vals else 0

def autocrop_note(img):
    """自动裁出纸币本体范围：以图片边缘像素的中位色作为背景估计，找与背景差异明显的区域的包围盒。
    背景太花/找不到合理包围盒时返回 None（保持原图）。"""
    rgb = img.convert("RGB")
    sw = 220
    if rgb.width > sw:
        sh = max(1, round(rgb.height * sw / rgb.width))
        small = rgb.resize((sw, sh), Image.BILINEAR)
    else:
        small = rgb
    w, h = small.size
    px = small.load()
    # 背景色估计：四边像素
    border = []
    for x in range(w):
        border.append(px[x, 0]); border.append(px[x, h - 1])
    for y in range(1, h - 1):
        border.append(px[0, y]); border.append(px[w - 1, y])
    bg = (_median([c[0] for c in border]), _median([c[1] for c in border]), _median([c[2] for c in border]))
    # 背景越均匀越可信
    thr = 26
    rows = [0] * h; cols = [0] * w
    for y in range(h):
        for x in range(w):
            c = px[x, y]
            if abs(c[0] - bg[0]) + abs(c[1] - bg[1]) + abs(c[2] - bg[2]) > thr:
                rows[y] += 1; cols[x] += 1
    def span(counts, need, n):
        lo = next((i for i, v in enumerate(counts) if v >= need), None)
        hi = next((i for i in range(n - 1, -1, -1) if counts[i] >= need), None)
        return lo, hi
    y0, y1 = span(rows, max(2, int(w * 0.06)), h)
    x0, x1 = span(cols, max(2, int(h * 0.06)), w)
    if y0 is None or x0 is None or y1 is None or x1 is None:
        return None
    bw, bh = x1 - x0 + 1, y1 - y0 + 1
    if bw < w * 0.35 or bh < h * 0.25:
        return None
    ar = bw / max(1, bh)
    if ar < 1.3 or ar > 3.4:
        return None
    # 纸币铺满整张图（贴边）时无需再裁
    if bw >= w * 0.98 and bh >= h * 0.98:
        return None
    # 映射回原图坐标并留一点边
    sx, sy = img.width / w, img.height / h
    mx, my = bw * 0.015, bh * 0.02
    box = (int(max(0, (x0 - mx) * sx)), int(max(0, (y0 - my) * sy)), int(min(img.width, (x1 + 1 + mx) * sx)), int(min(img.height, (y1 + 1 + my) * sy)))
    if (box[2] - box[0]) < 300 or (box[3] - box[1]) < 120:
        return None
    return img.crop(box)

def normalize(img, do_crop=True):
    img = img.convert("RGBA")
    if do_crop:
        try:
            cropped = autocrop_note(img)
            if cropped is not None:
                img = cropped
        except Exception:
            pass
    # 放到统一暖白底上：无论原图尺寸/留白如何，纸币本体都按同样的内容框（W-2PAD x H-2PAD）等比缩放居中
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
