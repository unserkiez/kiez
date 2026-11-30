"""Read YouTube comments from a channel's recent videos/Shorts into the comments.json format.

usage: python yt_comments.py <@handle or channel id> out.json [days=2]
Key: config/youtube_key.txt (Google Cloud API key, restricted to YouTube Data API v3).
Costs about 1 quota unit per call; the free quota is 10,000 units a day.
"""
import datetime, json, os, sys, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEY = open(os.path.join(ROOT, "config", "youtube_key.txt"), encoding="utf-8-sig").read().strip()


def get(path, **p):
    p["key"] = KEY
    try:
        with urllib.request.urlopen("https://www.googleapis.com/youtube/v3/" + path + "?" + urllib.parse.urlencode(p), timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise SystemExit("YouTube API error: " + json.load(e)["error"]["message"])


def main():
    who, out = sys.argv[1], sys.argv[2]
    days = int(sys.argv[3]) if len(sys.argv) > 3 else 2
    since = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=days)
    ch = get("channels", part="contentDetails", **({"forHandle": who} if who.startswith("@") else {"id": who}))
    if not ch.get("items"):
        raise SystemExit("channel not found: " + who)
    uploads = ch["items"][0]["contentDetails"]["relatedPlaylists"]["uploads"]
    try:
        vids = [i["contentDetails"]["videoId"] for i in get("playlistItems", part="contentDetails", playlistId=uploads, maxResults=25).get("items", [])]
    except SystemExit:  # a channel with no uploads has no uploads playlist yet
        vids = []
    rows = []
    for v in vids:
        token = None
        while True:
            p = dict(part="snippet", videoId=v, maxResults=100, textFormat="plainText", order="time")
            if token:
                p["pageToken"] = token
            try:
                d = get("commentThreads", **p)
            except SystemExit as e:  # comments disabled on this video
                print("skip", v, e)
                break
            done = False
            for it in d.get("items", []):
                s = it["snippet"]["topLevelComment"]["snippet"]
                at = datetime.datetime.fromisoformat(s["publishedAt"].replace("Z", "+00:00"))
                if at < since:
                    done = True
                    break
                rows.append({"user": s.get("authorDisplayName", "").lstrip("@"), "text": s.get("textDisplay", ""), "src": "yt", "at": s["publishedAt"], "img": s.get("authorProfileImageUrl", "")})
            token = d.get("nextPageToken")
            if done or not token:
                break
    rows.sort(key=lambda r: r["at"])
    json.dump(rows, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(len(vids), "videos,", len(rows), "comments ->", out)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
