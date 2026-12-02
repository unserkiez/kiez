"""Live houses for the website: new commenters get their house within minutes, between episodes.

    python tools/live_update.py [days=3]

Reads Instagram + Facebook (config/meta_pages.json, page "Unser Kiez") and YouTube (config/youtube_key.txt),
gives every NEW commenter who names a community the next free plot in its wedge (same rule as the episodes),
stamps the house with the coming episode number (meta.next_ep) so the next episode shows it as new,
reads every commenter's wish and counts his Bausteine (tools/wishes.py: friends who came because of him),
then rebuilds site/data/kiez.json. What is actually BUILT stays manual (human-checked) in the episode run.
TikTok has no free comment API with usernames: it is merged by hand in the episode run.
Exit code 0 always; prints "changed" when the state changed (the workflow commits only then).
"""
import json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from update_kiez import STATE, community_of, place_house, finish_meta  # noqa: E402
from update_village import plot_list  # noqa: E402
from merge_comments import norm  # noqa: E402
import build_site  # noqa: E402
import wishes  # noqa: E402

OWN = {"unser.kiez", "unserkiez", "unser kiez"}
MAX_PER_RUN = 400  # a flood guard; the rest comes in the next run


def read_sources(days):
    rows, tmp = [], tempfile.mkdtemp()
    jobs = [("meta", [sys.executable, os.path.join(ROOT, "tools", "meta_comments.py"), "read", "Unser Kiez", os.path.join(tmp, "meta.json"), str(days)]),
            ("yt", [sys.executable, os.path.join(ROOT, "tools", "yt_comments.py"), "@unserkiez", os.path.join(tmp, "yt.json"), str(days)])]
    for name, cmd in jobs:
        out = cmd[-2] if name == "meta" else cmd[3]
        r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode != 0 or not os.path.exists(out):
            print("source failed:", name, (r.stdout + r.stderr).strip()[-300:])
            continue
        got = json.load(open(out, encoding="utf8"))
        print(name, len(got), "comments")
        rows += got
    rows.sort(key=lambda c: c.get("at", ""))  # first come, first served: the earliest comment gets the nearer plot
    return rows


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    days = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    st = json.load(open(STATE, encoding="utf8"))
    ep = st["meta"].get("next_ep") or max([c.get("ep", 0) for c in st["citizens"]] + [0]) + 1
    plots = plot_list()
    taken = {(c["x"], c["z"]) for c in st["citizens"]}
    known = {c["user"] for c in st["citizens"]}
    added, rows = [], []
    for c in read_sources(days):
        u = norm(c.get("user", ""), c.get("src", ""))
        if u and u not in OWN:
            rows.append({**c, "user": u})
        if not u or u in known or u in OWN:
            continue
        k = community_of(c.get("text", ""))
        if not k:
            # Kurz58 promise: every commenter gets a house. No (known) country -> the International district,
            # except a bare vote ("Paulo", "B") or a reply that only tags someone: that is no wish to live here.
            t = re.sub(r"[^\w@ ]", "", c.get("text", "")).strip()
            if len(t) < 3 or re.fullmatch(r"(?i)(paulo|pulo|felix|clemens|[abc])", t) or re.fullmatch(r"(@\S+\s*)+", t):
                continue
            k = "ww"
        rec = place_house(st, u, k, ep, plots, taken)
        rec["live"] = c.get("src", "")
        known.add(u); added.append(rec)
        if len(added) >= MAX_PER_RUN:
            break
    touched = wishes.apply(st, rows, OWN)
    if not added and not touched:
        print("no new houses")
        return
    finish_meta(st, next_ep=ep)
    json.dump(st, open(STATE, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    build_site.export()
    print("changed:", len(added), "new houses for episode", ep, "+", touched, "wishes/Bausteine ->", ", ".join("@" + r["user"] for r in added[:20]))


if __name__ == "__main__":
    main()
