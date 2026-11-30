"""Comments -> village state -> episode file.

usage: python update_village.py <comments.json> <episode_no> <lang ar|de>

State lives in data/state.json. A new commenter takes the next free plot from a
fixed list (PLOTS), so a house never moves between episodes. Facilities take the
next reserved slot on the outer ring.
"""
import json, math, os, re, sys, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, "data", "state.json")
MENTION = re.compile(r"@([A-Za-z0-9._]{2,30})")

# grid: blocks of 2x2 plots separated by streets. plot pitch 4 m, street 3 m
PITCH, STREET = 4.0, 3.0
BLOCK = 2 * PITCH + STREET


def plot_list(n_max=4000):
    """All plots sorted by distance from the square, then angle. Fixed forever."""
    plots = []
    R = 30
    for bi in range(-R, R + 1):
        for bj in range(-R, R + 1):
            if bi == 0 and bj == 0:
                continue  # village square
            for pi in range(2):
                for pj in range(2):
                    x = bi * BLOCK + (pi - 0.5) * PITCH
                    z = bj * BLOCK + (pj - 0.5) * PITCH
                    # house faces the street it sits next to
                    face = 0 if pj == 1 else math.pi
                    plots.append((x, z, face))
    plots.sort(key=lambda p: (round(math.hypot(p[0], p[1]), 3), round(math.atan2(p[1], p[0]), 4)))
    return plots[:n_max]


FACILITIES = {
    "bakery": {"kw": ["مخبز", "فرن", "خبز", "bäckerei", "baeckerei", "bäcker", "brot", "bakery"],
               "ar": "مخبز القرية", "de": "Dorfbäckerei"},
    "well": {"kw": ["بير", "بئر", "ماء", "brunnen", "wasser"], "ar": "بئر الماء", "de": "Dorfbrunnen"},
    "lake": {"kw": ["بحيرة", "مسبح", "نهر", "see", "teich", "schwimm"], "ar": "البحيرة", "de": "Badesee"},
    "solar": {"kw": ["طاقة", "شمسية", "solar", "photovoltaik"], "ar": "الطاقة الشمسية", "de": "Solarpark"},
    "police": {"kw": ["شرطة", "مخفر", "polizei", "wache"], "ar": "مركز الشرطة", "de": "Polizeiwache"},
}
FAC_SLOTS = 8


def facility_slot(k, radius):
    a = -math.pi / 2 + k * 2 * math.pi / FAC_SLOTS + math.pi / FAC_SLOTS
    return round(radius * math.cos(a), 2), round(radius * math.sin(a), 2)


def look(username):
    h = hashlib.md5(username.encode()).digest()
    return {"roof": h[0] % 4, "floors": 1 + (h[1] % 3 == 0), "beam": h[2] % 3, "wall": h[3] % 3}


def main():
    src, ep, lang = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    comments = json.load(open(src, encoding="utf8"))
    st = json.load(open(STATE, encoding="utf8")) if os.path.exists(STATE) else {"citizens": [], "facilities": []}
    known = {c["user"] for c in st["citizens"]}
    old_wall = st.get("meta", {}).get("wall")
    plots = plot_list()
    prev = len(st["citizens"])
    new, facs = [], []
    have_fac = {f["type"] for f in st["facilities"]}
    for c in comments:
        u = c["user"].strip().lstrip("@").lower()
        text = c.get("text", "")
        if not u:
            continue
        if u not in known:
            i = len(st["citizens"])
            x, z, face = plots[i]
            rec = {"id": i + 1, "user": u, "x": x, "z": z, "face": face, "ep": ep, **look(u),
                   "mentions": [m.lower() for m in MENTION.findall(text) if m.lower() != u][:3]}
            st["citizens"].append(rec); known.add(u); new.append(rec)
        low = text.lower()
        for key, f in FACILITIES.items():
            if key not in have_fac and any(k in low for k in f["kw"]) and len(facs) < 2:
                have_fac.add(key)
                rec = {"type": key, "by": u, "text": text[:60], "ep": ep, "slot": len(st["facilities"])}
                st["facilities"].append(rec); facs.append(rec)
                break
    n = len(st["citizens"])
    goals = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000]
    goal = next(g for g in goals if g > n)
    # wall sits just outside the furthest house; facilities just outside the wall
    far = max([math.hypot(c["x"], c["z"]) for c in st["citizens"]] + [8])
    wall = round(far + 5, 2)
    for f in st["facilities"]:
        f["x"], f["z"] = facility_slot(f["slot"], wall + 9)
    st["meta"] = {"houses": n, "goal": goal, "wall": wall}
    json.dump(st, open(STATE, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    prev_wall = old_wall or wall
    epi = {"ep": ep, "lang": lang, "prev": prev, "count": n, "goal": goal, "wall": wall, "prev_wall": prev_wall,
           "new": [c["id"] for c in new], "facilities": [f["type"] for f in facs],
           "fac_info": [{**f, "title": FACILITIES[f["type"]][lang]} for f in facs]}
    out = os.path.join(ROOT, "data", "episode_%02d.json" % ep)
    json.dump(epi, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    # snapshot of the state as it was after this episode, so old episodes re-render identically
    json.dump(st, open(os.path.join(ROOT, "data", "state_ep%02d.json" % ep), "w", encoding="utf8"), ensure_ascii=False)
    print("episode", ep, "houses", prev, "->", n, "goal", goal, "new", len(new), "facilities", [f["type"] for f in facs])


if __name__ == "__main__":
    main()
