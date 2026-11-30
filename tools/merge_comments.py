"""Merge the comment files of all platforms into one kiez_comments_epNN.json.

usage: python merge_comments.py out.json in1.json [in2.json ...] [--wishes wishes.json] [--skip user1,user2]

- De-duplicates by lower-cased username across platforms (first one wins, the platform is kept in "src";
  later platforms are added to "also").
- YouTube display names carry a random suffix since 2026 ("BarisYildiz-g4f"); it is stripped so a returning
  YouTube commenter matches his old house ("barisyildiz").
- A user's later comments are kept in "more" so returning commenters and wishes are not lost.
- wishes.json: {"user": {"type": "greet|where|district|upgrade|...", "de": "Wunsch in kurzem Deutsch"}}
  is a human-checked list (never invented). It is copied onto the matching rows as "wish".
- --skip: users left out on purpose (e.g. a comment that cannot be shown); they are reported, never counted.
"""
import json, re, sys

sys.stdout.reconfigure(encoding="utf-8")


def norm(user, src):
    u = user.strip().lstrip("@").lower()
    if src == "yt":
        u = re.sub(r"-[a-z0-9]{3}$", "", u)
    return u


def main():
    args = sys.argv[1:]
    wishes, skip = {}, set()
    if "--wishes" in args:
        i = args.index("--wishes"); wishes = json.load(open(args[i + 1], encoding="utf8")); del args[i:i + 2]
    if "--skip" in args:
        i = args.index("--skip"); skip = {s.strip().lower() for s in args[i + 1].split(",") if s.strip()}; del args[i:i + 2]
    out, ins = args[0], args[1:]
    rows, by = [], {}
    for f in ins:
        for c in json.load(open(f, encoding="utf8")):
            u = norm(c["user"], c.get("src", ""))
            if u in skip:
                print("skipped on purpose:", u, "|", c.get("text", "")[:60]); continue
            if u in by:
                r = by[u]
                if c.get("src") != r["src"] and c.get("src") not in r.setdefault("also", []):
                    r["also"].append(c.get("src"))
                r.setdefault("more", []).append(c.get("text", ""))
                continue
            r = {"user": u, "text": c.get("text", ""), "src": c.get("src", "")}
            for k in ("name", "post", "age", "img", "comm"):
                if c.get(k):
                    r[k] = c[k]
            by[u] = r; rows.append(r)
    for u, w in wishes.items():
        if u in by:
            by[u]["wish"] = w
        else:
            print("wish without comment (ignored):", u)
    json.dump(rows, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    per = {}
    for r in rows:
        per[r["src"]] = per.get(r["src"], 0) + 1
    print(len(rows), "unique commenters ->", out, per, "| wishes:", sum(1 for r in rows if "wish" in r))


if __name__ == "__main__":
    main()
