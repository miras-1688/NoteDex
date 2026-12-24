#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NoteDex · 内置照片下载与归一化
读取 tools/photo_sources.json 里登记的 Wikimedia Commons 文件（公共领域 / CC），
下载原图并统一处理为 640x320 的 WebP（居中、等比缩放、留暖白边），输出到 assets/img/notes/。
同时生成 400x200 的卡片缩略图（*-400.webp）与 assets/img/notes/CREDITS.json 供署名。

用法：python tools/fetch_photos.py [--force]
"""
import io, json, os, sys, time, urllib.parse, urllib.request
import numpy as np
import cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "assets", "img", "notes")
CACHE = os.path.join(HERE, ".cache", "photos")
os.makedirs(OUT, exist_ok=True)
os.makedirs(CACHE, exist_ok=True)

UA = {"User-Agent": "NoteDexBuilder/1.0 (personal open-source project; github miras-1688)"}
W, H = 640, 320
THUMB_W, THUMB_H = 400, 200
THUMB_QUALITY = 78
BG = (255, 255, 255, 255)
PAD_X, PAD_Y = 22, 22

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


def _order_pts(pts):
    """四角排序：左上、右上、右下、左下"""
    pts = np.array(pts, dtype=np.float32).reshape(4, 2)
    s = pts.sum(axis=1)
    d = np.diff(pts, axis=1).ravel()  # y - x
    tl = pts[np.argmin(s)]; br = pts[np.argmax(s)]
    tr = pts[np.argmin(d)]; bl = pts[np.argmax(d)]
    out = np.array([tl, tr, br, bl], dtype=np.float32)
    # 极端透视下按此规则排的边可能交叉，用面积符号兜底
    def area2(q):
        x = q[:, 0]; y = q[:, 1]
        return abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2
    if area2(out) < 1:
        # 退化为按角度中心排序
        c = pts.mean(axis=0)
        ang = np.arctan2(pts[:, 1] - c[1], pts[:, 0] - c[0])
        pts2 = pts[np.argsort(ang)]
        out = np.array([pts2[0], pts2[1], pts2[2], pts2[3]], dtype=np.float32)
    return out


def find_note_quad(bgr):
    """在照片里找纸币的四个角，返回原图坐标 4x2 或 None"""
    h, w = bgr.shape[:2]
    scale = 640.0 / max(w, h) if max(w, h) > 640 else 1.0
    small = cv2.resize(bgr, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) if scale != 1.0 else bgr
    sh, sw = small.shape[:2]
    border = np.concatenate([small[:2].reshape(-1, 3), small[-2:].reshape(-1, 3), small[:, :2].reshape(-1, 3), small[:, -2:].reshape(-1, 3)])
    bg = np.median(border, axis=0).astype(np.float32)
    dist = np.linalg.norm(small.astype(np.float32) - bg, axis=2)
    fg = (dist > 26).astype(np.uint8) * 255
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (7, 7)), iterations=2)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)))
    cnts, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        return None
    c = max(cnts, key=cv2.contourArea)
    area = cv2.contourArea(c)
    if area < sw * sh * 0.15:
        return None
    peri = cv2.arcLength(c, True)
    quad = None
    for eps in (0.015, 0.02, 0.03, 0.04, 0.05):
        approx = cv2.approxPolyDP(c, eps * peri, True)
        if len(approx) == 4 and cv2.isContourConvex(approx):
            quad = approx.reshape(4, 2).astype(np.float32)
            break
    if quad is None:
        quad = cv2.boxPoints(cv2.minAreaRect(c)).astype(np.float32)
    return quad / scale


def find_note_quad_alt(bgr):
    """备用找纸币：按“高饱和 / 较暗”的前景（纸币）而不是背景色差，
    适合实拍照片（白纸页、透明活页夹、桌面等复杂背景）。"""
    h, w = bgr.shape[:2]
    scale = 900.0 / max(w, h) if max(w, h) > 900 else 1.0
    small = cv2.resize(bgr, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) if scale != 1.0 else bgr
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    S = hsv[:, :, 1].astype(np.int16); V = hsv[:, :, 2].astype(np.int16)
    fg = ((S > 75) | (V < 135)).astype(np.uint8) * 255
    b = max(4, int(min(small.shape[:2]) * 0.02))
    fg[:b, :] = 0; fg[-b:, :] = 0; fg[:, :b] = 0; fg[:, -b:] = 0
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (25, 25)), iterations=2)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (9, 9)))
    cnts, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    total = small.shape[0] * small.shape[1]
    best = None; best_area = 0
    for c in cnts:
        area = cv2.contourArea(c)
        if area < total * 0.03 or area > total * 0.8:
            continue
        (cx, cy), (rw, rh), ang = cv2.minAreaRect(c)
        if rw < 1 or rh < 1:
            continue
        ar = max(rw, rh) / max(1.0, min(rw, rh))
        if ar < 1.45 or ar > 3.2:
            continue
        if area / (rw * rh) < 0.72:
            continue
        if area > best_area:
            best_area = area; best = c
    if best is None:
        return None
    quad = cv2.boxPoints(cv2.minAreaRect(best)).astype(np.float32)
    return quad / scale


def normalize_camera(img):
    """实拍照片（活页册/桌面背景）专用：先用前景色找纸币，再透视矫正 + 白底；失败回退通用流程"""
    bgr = cv2.cvtColor(np.array(img.convert("RGB")), cv2.COLOR_RGB2BGR)
    quad = find_note_quad_alt(bgr)
    if quad is not None:
        warped = warp_note(bgr, quad)
        if warped is not None:
            return compose_white(warped)
    return normalize(img)


def warp_note(bgr, quad):
    """透视矫正：把四角拉成平直矩形，返回摆正的纸币 BGR 图或 None"""
    q = _order_pts(quad)
    tl, tr, br, bl = q
    wa = np.linalg.norm(tr - tl); wb = np.linalg.norm(br - bl)
    ha = np.linalg.norm(bl - tl); hb = np.linalg.norm(br - tr)
    wlen = max(1.0, (wa + wb) / 2); hlen = max(1.0, (ha + hb) / 2)
    ar = wlen / hlen
    if ar < 0.35 or ar > 3.6:
        return None
    portrait = ar < 1.0
    if portrait:
        # 竖着拍的：旋转四角顺序成全横
        q = np.array([bl, tl, tr, br], dtype=np.float32)
        tl, tr, br, bl = q
        wa = np.linalg.norm(tr - tl); wb = np.linalg.norm(br - bl)
        ha = np.linalg.norm(bl - tl); hb = np.linalg.norm(br - tr)
        wlen = max(1.0, (wa + wb) / 2); hlen = max(1.0, (ha + hb) / 2)
        ar = wlen / hlen
    if ar < 1.45 or ar > 3.4:
        return None
    out_w = min(1100, max(700, int(wlen)))
    out_h = int(round(out_w / ar))
    dst = np.array([[0, 0], [out_w - 1, 0], [out_w - 1, out_h - 1], [0, out_h - 1]], dtype=np.float32)
    M = cv2.getPerspectiveTransform(q.astype(np.float32), dst)
    warped = cv2.warpPerspective(bgr, M, (out_w, out_h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return warped


def _content_box(w, h, pad_x=PAD_X, pad_y=PAD_Y):
    return (W - pad_x * 2, H - pad_y * 2)


def rectify_note(img, do_crop=True):
    """输入任何含纸币的照片（PIL），输出：摆正、去背景、纯白底 640x320 的统一图片（PIL）。
    找不到纸币四角时返回 None。"""
    bgr = cv2.cvtColor(np.array(img.convert("RGB")), cv2.COLOR_RGB2BGR)
    quad = find_note_quad(bgr)
    warped = warp_note(bgr, quad) if quad is not None else None
    if warped is not None:
        # 校验：摆正后的四角应该仍是纸币本身；若某个角是近白的纯背景，说明四边形找偏了
        hh, ww0 = warped.shape[:2]
        ph, pw = max(4, hh // 10), max(4, ww0 // 10)
        corners = [warped[:ph, :pw], warped[:ph, -pw:], warped[-ph:, :pw], warped[-ph:, -pw:]]
        bad_corner = 0
        for cp in corners:
            g = cv2.cvtColor(cp, cv2.COLOR_BGR2GRAY).astype(np.float32)
            if g.std() < 8 and g.mean() > 228:
                bad_corner += 1
        if bad_corner >= 2:
            fb = _fallback_bbox(bgr)
            if fb is not None:
                warped = fb
    if warped is None and not do_crop:
        return None
    if warped is None:
        # 兜底：按整图（先按背景估计裁 bbox）当作平面纸币
        bgr2 = _fallback_bbox(bgr)
        if bgr2 is None:
            return None
        warped = bgr2
    return compose_white(warped)


def compose_white(warped):
    """把（已摆正/已裁好的）纸币 BGR 图等比放进 640x320 纯白底画布，四周留统一白边"""
    wh, ww = warped.shape[:2]
    # 去掉最外圈可能残留的少量背景边
    mx = max(2, int(ww * 0.008)); my = max(2, int(wh * 0.015))
    core = warped[my:wh - my, mx:ww - mx]
    ch, cw = core.shape[:2]
    max_w, max_h = _content_box(cw, ch)
    s = min(max_w / cw, max_h / ch)
    nw, nh = max(1, round(cw * s)), max(1, round(ch * s))
    interp = cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC
    resized = cv2.resize(core, (nw, nh), interpolation=interp)
    canvas = np.full((H, W, 3), 255, dtype=np.uint8)  # 纯白底
    x = (W - nw) // 2; y = (H - nh) // 2
    canvas[y:y + nh, x:x + nw] = resized
    return Image.fromarray(cv2.cvtColor(canvas, cv2.COLOR_BGR2RGB))


def normalize_bbox_only(img):
    """不做透视矫正，只按背景裁 bbox 后放到白底（适用于本身就是平扫的图）"""
    bgr = cv2.cvtColor(np.array(img.convert("RGB")), cv2.COLOR_RGB2BGR)
    fb = _fallback_bbox(bgr)
    if fb is None:
        return normalize(img, do_crop=False)
    return compose_white(fb)


def _fallback_bbox(bgr):
    """找不到四角时的兜底：按边缘背景色估计裁出前景包围盒（不矫正透视）"""
    h, w = bgr.shape[:2]
    scale = 480.0 / max(w, h) if max(w, h) > 480 else 1.0
    small = cv2.resize(bgr, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) if scale != 1.0 else bgr
    sh, sw = small.shape[:2]
    border = np.concatenate([small[:2].reshape(-1, 3), small[-2:].reshape(-1, 3), small[:, :2].reshape(-1, 3), small[:, -2:].reshape(-1, 3)])
    bg = np.median(border, axis=0).astype(np.float32)
    dist = np.linalg.norm(small.astype(np.float32) - bg, axis=2)
    fg = (dist > 26)
    rows = fg.sum(axis=1); cols = fg.sum(axis=0)
    ys = np.where(rows > sw * 0.06)[0]; xs = np.where(cols > sh * 0.06)[0]
    if len(xs) == 0 or len(ys) == 0:
        return None
    x0, x1, y0, y1 = xs[0], xs[-1] + 1, ys[0], ys[-1] + 1
    bw, bh = x1 - x0, y1 - y0
    if bw < sw * 0.3 or bh < sh * 0.2:
        return None
    ar = bw / max(1, bh)
    if ar < 1.3 or ar > 3.4:
        return None
    sx, sy = w / sw, h / sh
    box = bgr[int(y0 * sy):int(y1 * sy), int(x0 * sx):int(x1 * sx)]
    return box.copy() if box.size else None


def thumb_path(out_path):
    return out_path[:-5] + "-400.webp"


def save_note(img, out_path):
    img.save(out_path, "WEBP", quality=86, method=6)
    img.resize((THUMB_W, THUMB_H), Image.LANCZOS).save(thumb_path(out_path), "WEBP", quality=THUMB_QUALITY, method=4)


def ensure_thumb(out_path):
    """原图已存在时补建/更新缩略图（缩略图比原图旧才重建）。"""
    if not os.path.exists(out_path):
        return
    dst = thumb_path(out_path)
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(out_path):
        return
    Image.open(out_path).convert("RGB").resize((THUMB_W, THUMB_H), Image.LANCZOS).save(dst, "WEBP", quality=THUMB_QUALITY, method=4)


def normalize(img, do_crop=True):
    """对外保留旧函数名：统一走“摆正 + 纯白底 640x320”管线；失败时退回白底居中缩放。"""
    out = rectify_note(img, do_crop=do_crop)
    if out is not None:
        return out
    # 兜底：原图整体缩小放白底
    rgb = img.convert("RGB")
    max_w, max_h = W - PAD_X * 2, H - PAD_Y * 2
    s = min(max_w / rgb.width, max_h / rgb.height)
    nw, nh = max(1, round(rgb.width * s)), max(1, round(rgb.height * s))
    canvas = Image.new("RGB", (W, H), (255, 255, 255))
    canvas.paste(rgb.resize((nw, nh), Image.LANCZOS), ((W - nw) // 2, (H - nh) // 2))
    return canvas


def main(force=False):
    src = json.load(open(os.path.join(HERE, "photo_sources.json"), encoding="utf-8"))["photos"]
    keys = sorted(src.keys())
    # 批量查 Commons 原图地址（仅 file 类型）
    commons = [k for k in keys if src[k].get("file") and not src[k].get("url") and not src[k].get("manual")]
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
        if src[k].get("manual"):
            ensure_thumb(out_path)
            credits[k] = {
                "img": "assets/img/notes/" + out_name,
                "credit": src[k].get("credit", ""),
                "source": src[k].get("source", ""),
                "license": src[k].get("license", "")
            }
            continue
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
            save_note(normalize(img), out_path)
            print("OK  ", k, "->", out_name, os.path.getsize(out_path) // 1024, "KB")
            time.sleep(0.8)
        ensure_thumb(out_path)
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
