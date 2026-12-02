"""Unser Kiez: comments -> community districts -> episode file.

usage: python update_kiez.py <comments.json> <episode_no> [lang=de]

Each community gets a fixed wedge (sector) of the city the first time it appears.
A new member takes the next free plot in that wedge, nearest the square first,
so a big community grows a long arm and the race is visible from above.
No flags are drawn anywhere: communities have neutral colours and adjective names.
"""
import json, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from update_village import plot_list, look

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, "data", "kiez_state.json")
SECTORS = 14

# key: (German name, colour, flag emoji, words)
COMMUNITIES = {
    "de": ("Deutsch", "#3b6fb6", "🇩🇪", ["deutsch", "german", "alman", "bayern", "ألماني", "الماني"]),
    "tr": ("Türkisch", "#d6453d", "🇹🇷", ["türk", "turk", "teurk", "türkiye", "turkey", "tuerk", "تركي", "ترك"]),
    "sy": ("Syrisch", "#2f8f5b", "🇸🇾", ["syri", "سوري", "سوريا", "سورية", "شام"]),
    "af": ("Afghanisch", "#7a4fa3", "🇦🇫", ["afghan", "افغان", "أفغان", "افغانستان"]),
    "ku": ("Kurdisch", "#e8a33d", "", ["kurd", "kurdî", "کورد", "كرد", "كردي", "kurdistan"]),
    "ma": ("Marokkanisch", "#c2185b", "🇲🇦", ["marok", "morocc", "مغربي", "المغرب"]),
    "iq": ("Irakisch", "#00897b", "🇮🇶", ["irak", "iraq", "عراقي", "العراق"]),
    "pl": ("Polnisch", "#ef7d57", "🇵🇱", ["polen", "polnisch", "polska", "polish"]),
    "ua": ("Ukrainisch", "#4fa3d1", "🇺🇦", ["ukrain"]),
    "lb": ("Libanesisch", "#8d6e63", "🇱🇧", ["liban", "leban", "لبنان", "لبناني"]),
    "at": ("Österreichisch", "#9e9d24", "🇦🇹", ["österreich", "oesterreich", "osterreich", "österec", "austria", "avusturya", "النمسا", "نمساوي"]),
    "ir": ("Iranisch", "#d4b106", "🇮🇷", ["iran", "persisch", "persian", "ایران", "إيران", "ايراني"]),
    "ru": ("Russisch", "#546e7a", "🇷🇺", ["russ", "russia", "россия", "روسي"]),
    # added in Folge 2 (2026-11-29): they share the last free wedge (13), one third each
    "ba": ("Bosnisch", "#3f51b5", "🇧🇦", ["bosni", "hercegovin", "herzegowin", "bosanski"]),
    "al": ("Albanisch", "#b23a48", "🇦🇱", ["alban", "shqip", "kosov"]),
    "lu": ("Luxemburgisch", "#26a69a", "🇱🇺", ["luxemb", "lëtzebuerg", "letzebuerg"]),
    # added in Folge 3 (2026-11-29): they take the free half of the still-empty Afghan / Moroccan wedges
    "it": ("Italienisch", "#43a047", "🇮🇹", ["itali", "italia"]),
    "ch": ("Schweizerisch", "#e53935", "🇨🇭", ["schweiz", "swiss", "suisse", "svizzera"]),
    # added in Folge 4 (2026-11-30): Croatia + Sweden share the empty Iraqi wedge (thirds), Romania takes half of the empty Ukrainian one
    "hr": ("Kroatisch", "#1e88e5", "🇭🇷", ["kroat", "hrvat", "croat"]),
    "ro": ("Rumänisch", "#f9a825", "🇷🇴", ["rumän", "ruman", "român", "romania"]),
    "se": ("Schwedisch", "#0277bd", "🇸🇪", ["schwed", "swed", "sverige", "svensk"]),
    # added for Kurz58 (2026-12-02): everyone from a country without its own district, or who named no country,
    # still gets a house (promise of Kurz58). Only set by hand ("comm": "ww"), never matched from words.
    "ww": ("International", "#26c6da", "", []),
}


# every community owns the same wedge forever, so the map never reshuffles
SECTOR_OF = {k: [0, 7, 2, 9, 4, 11, 1, 8, 3, 10, 5, 12, 6][i] for i, k in enumerate(list(COMMUNITIES)[:13])}
SECTOR_OF.update({"ba": 13.0, "al": 13.3333, "lu": 13.6667})
SECTOR_OF.update({"ch": 9.5, "it": 11.5})
SECTOR_OF.update({"hr": 1.3333, "se": 1.6667, "ro": 3.5})
SECTOR_OF.update({"ww": 12.5})  # the free half of the Iranian wedge
WIDTH_OF = {"ba": 1 / 3, "al": 1 / 3, "lu": 1 / 3, "af": 0.5, "ch": 0.5, "ma": 0.5, "it": 0.5, "iq": 1 / 3, "hr": 1 / 3, "se": 1 / 3, "ua": 0.5, "ro": 0.5, "ir": 0.5, "ww": 0.5}  # a wedge is 1 unless split


def community_of(text):
    low = text.lower()
    for k, (_, _, flag, words) in COMMUNITIES.items():
        if flag and flag in text:
            return k
    for k, (_, _, _, words) in COMMUNITIES.items():
        if any(w in low for w in words):
            return k
    return None


# shown from day one; others (e.g. Kurdisch) only appear once someone names them in a comment
LAUNCH_HIDDEN = {"ku"}


def launch(ep=0, lang="de"):
    """Episode 0: empty village, every district flag planted, everyone at 0."""
    st = {"citizens": [], "sectors": {k: v for k, v in SECTOR_OF.items() if k not in LAUNCH_HIDDEN}, "meta": {"houses": 0, "goal": 25, "wall": 13}}
    json.dump(st, open(os.path.join(ROOT, "data", "kiez_state_ep%02d.json" % ep), "w", encoding="utf8"), ensure_ascii=False)
    comms = [{"key": k, "name": v[0], "color": v[1], "sector": SECTOR_OF[k], "prev": 0, "count": 0} for k, v in COMMUNITIES.items() if k not in LAUNCH_HIDDEN]
    a0 = -math.pi + SECTOR_OF["de"] * 2 * math.pi / SECTORS  # "your house" preview: first plot of the first district
    gx, gz, gf = next((x, z, f) for x, z, f in plot_list() if a0 <= math.atan2(z, x) < a0 + 2 * math.pi / SECTORS)
    epi = {"mode": "kiez", "launch": True, "vision": True, "ghost": {"x": gx, "z": gz, "face": gf, "comm": "de"}, "ep": ep, "lang": lang, "prev": 0, "count": 0, "goal": 25, "wall": 13,
           "prev_wall": 13, "new": [], "communities": comms, "sectors": SECTORS}
    json.dump(epi, open(os.path.join(ROOT, "data", "kiez_episode_%02d.json" % ep), "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print("launch episode", ep, "with", len(comms), "communities")


def place_house(st, u, k, ep, plots, taken):
    """Next free plot in community k's wedge, nearest the square first. Adds and returns the record."""
    if k not in st["sectors"]:
        st["sectors"][k] = SECTOR_OF[k]
    s = st["sectors"][k]
    a0 = -math.pi + s * 2 * math.pi / SECTORS
    a1 = a0 + WIDTH_OF.get(k, 1) * 2 * math.pi / SECTORS
    for (x, z, face) in plots:
        if a0 <= math.atan2(z, x) < a1 and (x, z) not in taken:
            break
    rec = {"id": len(st["citizens"]) + 1, "user": u, "comm": k, "x": x, "z": z, "face": face, "ep": ep, **look(u)}
    st["citizens"].append(rec); taken.add((x, z))
    return rec


def finish_meta(st, **extra):
    n = len(st["citizens"])
    goal = next(g for g in [25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000] if g > n)
    wall = round(max([math.hypot(c["x"], c["z"]) for c in st["citizens"]] + [8]) + 5, 2)
    st["meta"] = {**st.get("meta", {}), "houses": n, "goal": goal, "wall": wall, **extra}
    return n, goal, wall


def main():
    if sys.argv[1] == "launch":
        return launch(int(sys.argv[2]) if len(sys.argv) > 2 else 0)
    src, ep = sys.argv[1], int(sys.argv[2])
    lang = sys.argv[3] if len(sys.argv) > 3 else "de"
    comments = json.load(open(src, encoding="utf8"))
    st = json.load(open(STATE, encoding="utf8")) if os.path.exists(STATE) else {"citizens": [], "sectors": {}, "meta": {}}
    old_wall = st["meta"].get("wall")
    prev_sectors = set(st["sectors"])
    plots = plot_list()
    taken = {(c["x"], c["z"]) for c in st["citizens"]}
    known = {c["user"] for c in st["citizens"]}
    live = [c for c in st["citizens"] if c.get("ep") == ep]  # added by tools/live_update.py since the last episode
    prev_counts = {}
    for c in st["citizens"]:
        if c.get("ep") != ep:
            prev_counts[c["comm"]] = prev_counts.get(c["comm"], 0) + 1
    prev, new, skipped = len(st["citizens"]) - len(live), list(live), 0
    by_user = {c["user"]: c for c in st["citizens"]}
    wishes, upgraded = [], []
    for c in comments:
        u = c["user"].strip().lstrip("@").lower()
        if u in known and c.get("wish"):
            # a returning commenter with a (checked) wish: the same house gets upgraded, never a second house
            h = by_user[u]
            if h.get("upgraded_ep") != ep:
                h["level"] = h.get("level", 1) + 1; h["upgraded_ep"] = ep
                h.setdefault("wishes", []).append({"ep": ep, **c["wish"]})
                upgraded.append(h["id"])
            wishes.append({"id": h["id"], "user": u, "comm": h["comm"], "src": c.get("src"), "new": False, **c["wish"]})
            continue
        if not u or u in known:
            continue
        k = c.get("comm") or community_of(c.get("text", ""))  # "comm": a checked override (e.g. "Ulm" = Deutsch)
        if not k:
            skipped += 1  # no community named: no house yet (the video asks them to name it)
            continue
        rec = place_house(st, u, k, ep, plots, taken)
        if c.get("wish", {}).get("style") is not None:
            rec["style"] = c["wish"]["style"]
        if c.get("wish"):
            rec["wishes"] = [{"ep": ep, **c["wish"]}]
            wishes.append({"id": rec["id"], "user": u, "comm": k, "src": c.get("src"), "new": True, **c["wish"]})
        known.add(u); new.append(rec); by_user[u] = rec
    n, goal, wall = finish_meta(st, next_ep=ep + 1)
    json.dump(st, open(STATE, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    json.dump(st, open(os.path.join(ROOT, "data", "kiez_state_ep%02d.json" % ep), "w", encoding="utf8"), ensure_ascii=False)
    counts = {}
    for c in st["citizens"]:
        counts[c["comm"]] = counts.get(c["comm"], 0) + 1
    comms = [{"key": k, "name": COMMUNITIES[k][0], "color": COMMUNITIES[k][1], "sector": s, "w": WIDTH_OF.get(k, 1), "fresh": k not in prev_sectors,
              "prev": prev_counts.get(k, 0), "count": counts.get(k, 0)} for k, s in sorted(st["sectors"].items(), key=lambda kv: list(COMMUNITIES).index(kv[0]))]
    epi = {"mode": "kiez", "ep": ep, "lang": lang, "prev": prev, "count": n, "goal": goal, "wall": wall,
           "prev_wall": old_wall or wall, "new": [c["id"] for c in new], "communities": comms, "sectors": SECTORS,
           "wishes": wishes, "upgraded": upgraded}
    json.dump(epi, open(os.path.join(ROOT, "data", "kiez_episode_%02d.json" % ep), "w", encoding="utf8"), ensure_ascii=False, indent=1)
    sys.stdout.reconfigure(encoding="utf-8")
    for w in wishes:
        print("wish:", w["user"], w["type"], "->", w["de"], "(upgrade)" if w["id"] in upgraded else "")
    print("episode", ep, "houses", prev, "->", n, "goal", goal, "skipped", skipped,
          "| " + ", ".join(f"{c['name']} {c['prev']}->{c['count']}" for c in comms))


if __name__ == "__main__":
    main()
