"""Build the public «Unser Kiez» website into site/ (static files, any free host).

    python tools/build_site.py

- copies the house/car/robot modules from engine/ to site/lib/ (one source of truth: the video engine)
- exports data/kiez_state.json -> site/data/kiez.json (only what the page needs, no keys; of a comment only the shortened wish)
"""
import json, os, shutil, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from update_kiez import COMMUNITIES, WIDTH_OF, SECTORS, LAUNCH_HIDDEN  # noqa: E402

SITE = os.path.join(ROOT, "site")
FOUNDERS_UNTIL = 4  # houses built up to Folge 4 are Gründer: their wish is free
LIBS = ["houses.js", "models.js", "cars.js", "residents.js"]


def export():
    st = json.load(open(os.path.join(ROOT, "data", "kiez_state.json"), encoding="utf8"))
    keep = ("id", "user", "comm", "x", "z", "face", "ep", "roof", "floors", "beam", "wall", "style", "level")
    cits = []
    for c in st["citizens"]:
        r = {k: c[k] for k in keep if k in c}
        props = [p for w in c.get("wishes", []) for p in (w.get("props") or [])]
        if props:
            r["props"] = props
        if c.get("ep", 99) <= FOUNDERS_UNTIL:
            r["founder"] = 1
        if c.get("stones"):
            r["stones"] = c["stones"]
        w = c.get("wish")
        if w and not c.get("wish_done"):
            r["wish"] = {"t": w["text"], "cost": w["cost"], "l": w["label"], **({"no": 1} if w.get("never") else {})}
        if c.get("wish_done"):
            r["done"] = 1
        cits.append(r)
    counts = {}
    for c in cits:
        counts[c["comm"]] = counts.get(c["comm"], 0) + 1
    comms = [{"key": k, "name": COMMUNITIES[k][0], "color": COMMUNITIES[k][1], "sector": s, "w": WIDTH_OF.get(k, 1), "count": counts.get(k, 0)}
             for k, s in sorted(st["sectors"].items(), key=lambda kv: list(COMMUNITIES).index(kv[0])) if k not in LAUNCH_HIDDEN or counts.get(k)]
    out = {"updated": int(time.time()), "houses": st["meta"]["houses"], "goal": st["meta"]["goal"], "wall": st["meta"]["wall"],
           "sectors": SECTORS, "communities": comms, "citizens": cits}
    os.makedirs(os.path.join(SITE, "data"), exist_ok=True)
    json.dump(out, open(os.path.join(SITE, "data", "kiez.json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    return out


def copy_libs():
    os.makedirs(os.path.join(SITE, "lib"), exist_ok=True)
    for f in LIBS:
        shutil.copy2(os.path.join(ROOT, "engine", f), os.path.join(SITE, "lib", f))
    os.makedirs(os.path.join(SITE, "fonts"), exist_ok=True)
    shutil.copy2(os.path.join(ROOT, "engine", "fonts", "Cairo.ttf"), os.path.join(SITE, "fonts", "Cairo.ttf"))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    copy_libs()
    d = export()
    print("site built:", d["houses"], "houses,", len(d["communities"]), "communities ->", SITE)
