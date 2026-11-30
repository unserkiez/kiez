"""Read Instagram + Facebook comments for one page into the comments.json format the village tools use.

usage:
  python meta_comments.py refresh                 # (re)build config/meta_pages.json from config/meta_token.txt,
                                                  # exchanging for a long-lived token first when the app secret is set
  python meta_comments.py read "Unser Kiez" out.json [days=2]

Output: [{"user": "...", "text": "...", "src": "ig|fb", "at": "..."}], newest posts first, one entry per comment.
"""
import datetime, json, os, sys, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = os.path.join(ROOT, "config")
APP_ID = "1174777991598932"
API = "https://graph.facebook.com/v21.0/"


def get(path, **p):
    url = path if path.startswith("http") else API + path + "?" + urllib.parse.urlencode(p)
    try:
        with urllib.request.urlopen(url, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise SystemExit("Meta API error: " + json.load(e)["error"].get("message", "?"))


def read_file(name):
    p = os.path.join(CFG, name)
    return open(p, encoding="utf-8-sig").read().strip() if os.path.exists(p) else ""


def refresh():
    tok = read_file("meta_token.txt")
    sec = read_file("meta_app_secret.txt")
    if sec:
        try:
            r = get("oauth/access_token", grant_type="fb_exchange_token", client_id=APP_ID, client_secret=sec, fb_exchange_token=tok)
            tok = r["access_token"]
            open(os.path.join(CFG, "meta_token.txt"), "w", encoding="utf8").write(tok)
            print("user token exchanged for a long-lived one")
        except SystemExit as e:
            print("exchange skipped:", e)
    pages = get("me/accounts", fields="name,id,access_token,instagram_business_account{username,id}", access_token=tok)["data"]
    out = {p["name"]: {"page_id": p["id"], "page_token": p["access_token"],
                       "ig_id": p.get("instagram_business_account", {}).get("id"),
                       "ig_user": p.get("instagram_business_account", {}).get("username")} for p in pages}
    json.dump(out, open(os.path.join(CFG, "meta_pages.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print("pages:", ", ".join(f"{k} (ig {v['ig_user']})" for k, v in out.items()))


def paged(url):
    while url:
        d = get(url)
        yield from d.get("data", [])
        url = d.get("paging", {}).get("next")


def read(page, out, days=2):
    p = json.load(open(os.path.join(CFG, "meta_pages.json"), encoding="utf8"))[page]
    tok, since = p["page_token"], datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=days)
    rows = []
    if p["ig_id"]:
        media = get(p["ig_id"] + "/media", fields="id,timestamp,comments_count", limit=25, access_token=tok)["data"]
        for m in media:
            if not m.get("comments_count"):
                continue
            url = API + m["id"] + "/comments?" + urllib.parse.urlencode({"fields": "username,text,timestamp", "limit": 50, "access_token": tok})
            for c in paged(url):
                if datetime.datetime.fromisoformat(c["timestamp"].replace("+0000", "+00:00")) >= since:
                    rows.append({"user": c.get("username", ""), "text": c.get("text", ""), "src": "ig", "at": c["timestamp"]})
    posts = get(p["page_id"] + "/posts", fields="id", limit=25, access_token=tok)["data"]
    for po in posts:
        url = API + po["id"] + "/comments?" + urllib.parse.urlencode({"fields": "from,message,created_time", "limit": 50, "access_token": tok})
        for c in paged(url):
            if datetime.datetime.fromisoformat(c["created_time"].replace("+0000", "+00:00")) >= since:
                rows.append({"user": (c.get("from") or {}).get("name", ""), "text": c.get("message", ""), "src": "fb", "at": c["created_time"]})
    rows.sort(key=lambda r: r["at"])
    json.dump(rows, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(len(rows), "comments ->", out)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if sys.argv[1] == "refresh":
        refresh()
    else:
        read(sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 2)
