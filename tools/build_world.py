#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NoteDex · 世界面额表生成脚本
数据来源：
  - 国家/地区、中文名、大洲、货币符号：mledoze/countries (ODbL)
    https://github.com/mledoze/countries
  - 各货币现行流通面额：iso4217-currencies-data (ODbL, 整理自 Wikipedia 货币信息框)
    https://www.npmjs.com/package/iso4217-currencies-data
  - tools/curated.json：人工校对过的 14 个地区（中文货币名、卡片配色、材质、发钞行等）

用法：python tools/build_world.py   → 生成 assets/data.js
"""
import json, os, re, sys, urllib.request, colorsys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, ".cache")
os.makedirs(CACHE, exist_ok=True)

SOURCES = {
    "mledoze.json": "https://raw.githubusercontent.com/mledoze/countries/master/dist/countries.json",
    "iso_currencies.json": "https://cdn.jsdelivr.net/npm/iso4217-currencies-data/dist/json/currencies.json",
}

def fetch(name):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        req = urllib.request.Request(SOURCES[name], headers={"User-Agent": "NoteDexBuilder/1.0"})
        data = urllib.request.urlopen(req, timeout=60).read()
        open(path, "wb").write(data)
    return json.load(open(path, encoding="utf-8"))

mle = fetch("mledoze.json")
iso = fetch("iso_currencies.json")
curated = {c["id"]: c for c in json.load(open(os.path.join(HERE, "curated.json"), encoding="utf-8"))}

CONT_ORDER = ["AS", "EU", "AF", "NA", "SA", "OC"]
CONT_NAMES = {
    "AS": ("亚洲", "ASIA"),
    "EU": ("欧洲", "EUROPE"),
    "AF": ("非洲", "AFRICA"),
    "NA": ("北美洲", "NORTH AMERICA"),
    "SA": ("南美洲", "SOUTH AMERICA"),
    "OC": ("大洋洲", "OCEANIA"),
}
CONT_OF_CURATED = {"VN": "AS", "LA": "AS", "KH": "AS", "MM": "AS", "TH": "AS", "MY": "AS", "ID": "AS",
                   "PH": "AS", "SG": "AS", "BN": "AS", "CN": "AS", "HK": "AS", "MO": "AS", "TW": "AS",
                   "JP": "AS", "US": "NA", "VE": "SA", "NZ": "OC", "ZA": "AF", "EG": "AF", "MA": "AF", "KE": "AF"}

# 多国/地区共用的货币：合并成一张「货币区」卡片
GROUP = {
    "EUR": ("EU",  "欧元区",       "EUROZONE",              "EU", "🇪🇺"),
    "XOF": ("XOF", "西非法郎区",   "WEST AFRICAN CFA",      "AF", "🌍"),
    "XAF": ("XAF", "中非法郎区",   "CENTRAL AFRICAN CFA",   "AF", "🌍"),
    "XCD": ("XCD", "东加勒比元区", "EAST CARIBBEAN DOLLAR", "NA", "🏝️"),
    "XPF": ("XPF", "太平洋法郎区", "CFP FRANC",             "OC", "🏝️"),
    "XCG": ("XCG", "加勒比盾区",   "CARIBBEAN GUILDER",     "NA", "🏝️"),
}
# 共用货币的主国家（其他国家随主国家）
PRIMARY = {
    "USD": "US", "AUD": "AU", "GBP": "GB", "NZD": "NZ", "ZAR": "ZA", "INR": "IN",
    "DKK": "DK", "CHF": "CH", "CNY": "CN", "JPY": "JP", "SGD": "SG", "NOK": "NO",
    "DZD": "DZ", "EGP": "EG", "MAD": "MA", "ILS": "IL", "JOD": "JO", "MRU": "MR",
    "SHP": "SH", "BWP": "BW", "BND": "BN",
}
# mledoze 里部分国家沿用了旧货币代码，强制映射到 iso4217 现行代码
FORCE_CODE = {"SL": "SLE", "CW": "XCG", "SX": "XCG", "ZW": "ZWG", "VE": "VED", "BN": "BND", "SG": "SGD"}

ZH_FIX = {"MK": "北马其顿", "DO": "多米尼加", "AE": "阿联酋", "CD": "刚果（金）", "CG": "刚果（布）",
          "SZ": "斯威士兰", "GB": "英国", "US": "美国", "CV": "佛得角", "ST": "圣多美和普林西比"}
IGNORE_CODES = {"SVC", "VES"}  # 已被替代的旧货币代码

NOTE_PALETTE = ["#e06c5a", "#4f8fd9", "#3fa87a", "#d9a441", "#8d6ad9", "#d9649a", "#3fa8a8", "#b06a4a",
                "#7a9a4a", "#c05a6a", "#4a7ab0", "#a07a4a", "#6a8ac0", "#b85a8a"]
TINT_PALETTE = ["#ff7a6b", "#4f9cff", "#35c48f", "#ffb03b", "#9b7bff", "#ff6fa5", "#2fb8c4", "#f08a4b",
                "#7bc043", "#e05a7a", "#5a8dee", "#d9a441"]

FRACTION_WORDS = ("jiao", "cent", "centime", "pya", "pt", "tyiyn", "diram", "möngö", "mongö", "fils", "butut",
                  "pesewa", "laari", "khoums", "prutah", "agora", "qindarka", "øre", "ore", "öre")

def has_notes(code):
    b = iso.get(code, {}).get("banknotes", {})
    return bool(b.get("frequent") or b.get("rare"))

def fmt_label(v):
    return f"{v:,}"

def parse_value(s):
    """从 '1000₫' / 'NT$100' / '1,000 FCFA' / '500 fils' / '$2.5' 里取数值，返回 (value, label) 或 None"""
    low = s.lower()
    m = re.search(r"\d[\d,]*(?:\.\d+)?", s)
    if not m:
        return None
    raw = m.group(0).replace(",", "")
    try:
        v = float(raw)
    except ValueError:
        return None
    if v <= 0:
        return None
    # 辅币面额：第纳尔/里亚尔系 1/1000 单位 = fils / baisa
    if re.search(r"\bfils\b", low):
        val = v / 1000.0
        label = {250: "¼", 500: "½"}.get(int(v), ("%g" % val))
        return (val, label)
    if re.search(r"\bbaisa\b", low):
        val = v / 1000.0
        label = {500: "½", 100: "0.1", 250: "¼"}.get(int(v), ("%g" % val))
        return (val, label)
    for w in FRACTION_WORDS:
        if re.search(r"(^|[^a-z])" + re.escape(w) + r"([^a-z]|$)", low):
            return None
    if v == int(v):
        return (int(v), fmt_label(int(v)))
    return (v, ("%g" % v))

def note_entries(code, warn):
    b = iso[code]["banknotes"]
    out = []
    seen = set()
    freq_vals = []
    for s in b.get("frequent", []):
        pv = parse_value(s)
        if pv is None or pv[0] in seen:
            if pv is None:
                warn.append(f"{code}: 跳过无法解析的面额 {s!r}")
            continue
        seen.add(pv[0])
        freq_vals.append(pv[0])
        out.append((pv[0], False, pv[1]))
    if freq_vals:
        hi = max(freq_vals)
        lo = min(freq_vals)
        for s in b.get("rare", []):
            pv = parse_value(s)
            if pv is None or pv[0] in seen:
                continue
            # 只保留「面额比常用面额更大、但没大得离谱」的少见现行钞（如 200 欧元、5000 捷克克朗）
            if hi < pv[0] <= hi * 3 and pv[0] >= lo:
                seen.add(pv[0])
                out.append((pv[0], True, pv[1]))
    out.sort(key=lambda x: x[0])
    return out

def cn_name(c):
    z = (c.get("translations") or {}).get("zho") or {}
    return (z.get("common") or c["name"]["common"]).replace("荷蘭", "荷兰")

def flag_emoji(cc):
    cc = cc.upper()
    if len(cc) != 2 or not cc.isalpha():
        return "🏳️"
    return "".join(chr(0x1F1E6 + ord(ch) - 65) for ch in cc)

def continent_of(c):
    r = c.get("region")
    sub = c.get("subregion") or ""
    if r == "Asia": return "AS"
    if r == "Europe": return "EU"
    if r == "Africa": return "AF"
    if r == "Oceania": return "OC"
    if r == "Americas":
        return "SA" if sub == "South America" else "NA"
    return None

def hex_tint(seed):
    h = 2166136261
    for ch in seed:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    rgb = colorsys.hls_to_rgb((h % 360) / 360.0, 0.56, 0.72)
    return "#%02x%02x%02x" % (int(rgb[0] * 255), int(rgb[1] * 255), int(rgb[2] * 255))

# ── 1. 每个国家和地区实际使用的现行货币代码 ──
by_cc = {c["cca2"]: c for c in mle}
users = {}
for c in mle:
    cc = c["cca2"]
    codes = list((c.get("currencies") or {}).keys())
    eff = None
    if cc in FORCE_CODE and has_notes(FORCE_CODE[cc]):
        eff = FORCE_CODE[cc]
    else:
        for code in codes:
            if code in iso and has_notes(code):
                eff = code
                break
    c["_eff"] = eff
    if eff:
        users.setdefault(eff, []).append(cc)

warn = []
countries = []
covered_codes = set()

# ── 2. 人工校对的 14 个地区（原样保留） ──
for cid, c in curated.items():
    entry = dict(c)
    entry["continent"] = CONT_OF_CURATED.get(cid, "AS")
    entry["flag"] = flag_emoji(cid)
    countries.append(entry)
    covered_codes.add(c["code"])

# ── 3. 其余货币自动生成 ──
for code in sorted(iso.keys()):
    if code in covered_codes:
        continue
    if not has_notes(code) or code in IGNORE_CODES:
        continue
    u = users.get(code, [])
    if not u:
        warn.append(f"{code}: iso 有面额但找不到对应国家/地区，跳过")
        continue

    if code in GROUP:
        gid, name, en, cont, flag = GROUP[code]
        notes_raw = note_entries(code, warn)
        if not notes_raw:
            continue
        entry_id = gid
        primary_cc = None
    else:
        primary_cc = PRIMARY.get(code)
        if not primary_cc or primary_cc not in u:
            # 优先独立国家，其次面积最大的
            cands = [by_cc[x] for x in u]
            indep = [c for c in cands if c.get("independent")]
            pool = indep or cands
            pool.sort(key=lambda c: -(c.get("area") or 0))
            primary_cc = pool[0]["cca2"]
            if len(u) > 1:
                warn.append(f"{code}: 多地区共用，自动选择主地区 {primary_cc}（{cn_name(by_cc[primary_cc])}）from {u}")
        pc = by_cc[primary_cc]
        entry_id = primary_cc
        name = ZH_FIX.get(primary_cc) or cn_name(pc)
        en = pc["name"]["common"].upper()
        cont = continent_of(pc) or "AS"
        flag = flag_emoji(primary_cc)
        notes_raw = note_entries(code, warn)
        if not notes_raw:
            continue

    info = iso[code]
    sym = ""
    if primary_cc:
        fsym = ((by_cc[primary_cc].get("currencies") or {}).get(code) or {}).get("symbol")
        if fsym:
            sym = fsym
    if not sym:
        sym = info.get("units", {}).get("major", {}).get("symbol") or info.get("iso", {}).get("code") or code
    sym = sym.strip() or code

    base = None
    if primary_cc:
        base = sum(ord(ch) for ch in primary_cc)
    notes = []
    rare_count = 0
    for i, (v, rare, label) in enumerate(notes_raw):
        if rare:
            rare_count += 1
        notes.append({
            "id": str(v),
            "value": v,
            "label": label,
            "rare": rare,
            "color": NOTE_PALETTE[(i + (ord(entry_id[0]) if entry_id else 0)) % len(NOTE_PALETTE)],
        })
    entry = {
        "id": entry_id,
        "name": name,
        "en": en,
        "continent": cont,
        "flag": flag,
        "cur": info.get("name", code),
        "code": code,
        "symbol": sym,
        "tint": hex_tint(entry_id + code),
        "note": f"{len(notes)} 个面额" + (" · 含少见面额" if rare_count else ""),
        "notes": notes,
    }
    countries.append(entry)
    covered_codes.add(code)

# 合并批量补录的往期/上一版面额（tools/legacy_notes.json；key = 地区 ID）
legacy_path = os.path.join(HERE, "legacy_notes.json")
if os.path.exists(legacy_path):
    legacy_extra = json.load(open(legacy_path, encoding="utf-8"))
    legacy_added = 0
    for c in countries:
        extra = legacy_extra.get(c["id"])
        if not extra:
            continue
        ids = set(n["id"] for n in c["notes"])
        curN = sum(1 for n in c["notes"] if not n.get("legacy"))
        added = 0
        for n in extra:
            if n["id"] in ids:
                continue
            nn = {k: v for k, v in n.items() if not k.startswith("_")}
            c["notes"].append(nn)
            ids.add(nn["id"])
            added += 1
        legacy_added += added
        if added and c["id"] not in curated:
            legN = sum(1 for n in c["notes"] if n.get("legacy"))
            rare = " · 含少见面额" if any(x.get("rare") for x in c["notes"]) else ""
            c["note"] = f"{len(c['notes'])} 张（现行 {curN} + 往期 {legN}）{rare}"
    print("legacy notes merged:", legacy_added)

# 去掉无面额、去重
countries = [c for c in countries if c.get("notes")]
ids = [c["id"] for c in countries]
dups = {x for x in ids if ids.count(x) > 1}
if dups:
    warn.append("重复 id: " + ", ".join(sorted(dups)))
    seen = set()
    countries = [c for c in countries if not (c["id"] in seen or seen.add(c["id"]))]

# 统一生成简短介绍：N 张（现行 X + 往期 Y），有少见面额时补一句
for c in countries:
    curN = sum(1 for n in c["notes"] if not n.get("legacy"))
    legN = len(c["notes"]) - curN
    if curN and legN:
        note = f"{len(c['notes'])} 张（现行 {curN} + 往期 {legN}）"
    elif curN:
        note = f"{len(c['notes'])} 张（现行 {curN}）"
    else:
        note = f"{len(c['notes'])} 张（往期 {legN}）"
    if any(n.get("rare") for n in c["notes"]):
        note += " · 含少见面额"
    c["note"] = note

# 排序：大洲顺序 → 英文名
countries.sort(key=lambda c: (CONT_ORDER.index(c["continent"]) if c["continent"] in CONT_ORDER else 99,
                              (c.get("en") or "").lower(), c["id"]))

# 国旗 SVG（tools/fetch_flags.py 下载到 assets/flags/）
FLAGS_DIR = os.path.join(ROOT, "assets", "flags")
for c in countries:
    fp = os.path.join(FLAGS_DIR, c["id"].lower() + ".svg")
    if len(c["id"]) == 2 and c["id"].isalpha() and os.path.exists(fp):
        c["flagImg"] = "assets/flags/" + c["id"].lower() + ".svg"

# 合并内置真实照片（tools/fetch_photos.py 生成的 CREDITS.json）
credits_path = os.path.join(ROOT, "assets", "img", "notes", "CREDITS.json")
if os.path.exists(credits_path):
    credits = json.load(open(credits_path, encoding="utf-8"))
    for c in countries:
        for n in c["notes"]:
            k = c["id"] + ":" + n["id"]
            if k in credits and os.path.exists(os.path.join(ROOT, credits[k]["img"])):
                n["img"] = credits[k]["img"]
    print("photos merged:", sum(1 for c in countries for n in c["notes"] if n.get("img")))

# 未被任何条目覆盖的 iso 货币
leftover = [k for k in iso if k not in covered_codes and has_notes(k) and k not in IGNORE_CODES]

out = {
    "version": 2,
    "continents": [{"id": k, "name": CONT_NAMES[k][0], "en": CONT_NAMES[k][1]} for k in CONT_ORDER],
    "countries": countries,
}
js = "/*\n * NoteDex · 内置图鉴数据（由 tools/build_world.py 生成，请勿手改；\n" \
     " * 手工校对项在 tools/curated.json，其余来自 mledoze/countries 与 iso4217-currencies-data）\n" \
     " * 范围：各国家和地区当前流通纸币面额，只按面额算；纪念钞、已停止流通旧版、硬币与辅币不计。\n" \
     " * rare: true = 少见 / 限量发行，仍计入全套。img 字段存在时使用真实照片，否则用卡通插画。\n" \
     " */\nwindow.NOTEDEX_DATA = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(os.path.join(ROOT, "assets", "data.js"), "w", encoding="utf-8").write(js)

total_notes = sum(len(c["notes"]) for c in countries)
print(f"countries: {len(countries)}  notes: {total_notes}  bytes: {len(js)}")
from collections import Counter
cnt = Counter(c["continent"] for c in countries)
print("by continent:", {CONT_NAMES[k][0]: cnt.get(k, 0) for k in CONT_ORDER})
print("leftover iso currencies with notes:", leftover)
print("--- warnings ---")
for w in warn:
    print("  ", w)
