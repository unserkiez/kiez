"""Wishes + Bausteine (building stones), read straight from the comments.

The rule (announced from Folge 5 on):
- Your house is free: follow + write your Herkunft.
- A wish costs Bausteine. You earn one Baustein for every NEW friend who comments with your name
  ("von @dir" / "@dir hat mich eingeladen") — or whom you tagged and who then comments himself.
  Each friend counts once, for one inviter only (the first who tagged him or whom he named).
- Gründer (house built up to Folge 4) get their wish for free.

Costs (same as the rules pinned since 29.11, plus small/mega):
  1  Haustier, Gruß                   (klein)
  2  Flagge, zweiter Stock             (mittel)
  3  Auto, Motorrad, Traktor, Garage, Garten/Pool, eigener Laden   (groß)
  5  Villa, Bauernhof, Flugzeug, Schiff, Stadion, Skigebiet …       (mega)
Some wishes are never built (weapons/war machines, people). They get an honest "no" on the website.

Nothing here is invented: the wish text is the commenter's own words (shortened), the stones are counted
from real comments only. The episode run still decides what is built and when (human-checked).
"""
import re

MENTION = re.compile(r"@([A-Za-z0-9._]{2,30})")

# (cost, label, patterns) — first match wins, so the bigger ones come first. Each pattern is a regex that must
# start at a word start ("laden" is not "eingeladen"); \b at the end where a prefix would catch other words ("jet" ≠ "jetzt").
NEVER = ["panzer", "leopard", "tiger 1", "bomber", r"b-?2\b", "kaserne", "waffe", "gewehr", "schrot", "rakete",
         "freundin", r"frau\b", "könig", "koenig", "präsident", "gorilla", "nazi", "hitler"]
TIERS = [
    (5, "Mega-Wunsch", [r"\w*[vw]illa", r"vila\b", "penthouse", "bauernhof", "bauernhaus", r"hof\b", "skigebiet", "stadion",
                        "schule", r"jet\b", "privatjet", "flugzeug", "flughafen", "tomcat", "f-?14", "titanic", "schiff", "wolkenkratzer",
                        "planet", "bat-?h", "größte haus", "grösste haus", "gröste haus", "lohnunternehmen", "feuerwehr",
                        "polizei", "pferdestall", "mcdonald"]),
    (3, "Großer Wunsch", ["porsche", r"ferr?ari", "lambo", "bmw", "mercedes", "klasse", "audi", "corvette", "nissan", "koenigsegg",
                          "konigsegg", "rolls", "maybach", "polestar", r"lada\b", "fico", "zastava", r"auto\b", "traktor", "trecker",
                          "fendt", "john deere", "steyr", "steyer", "deutz", "moped", "roller", "simson", "motorrad", "motocross",
                          r"bike\b", "gasgas", "speedfight", "kabinenroller", "kabienenroller", "garage", "garasche", "garten",
                          r"pool\b", "laden", r"shop\b", "geschäft", "radiosender", "restaurant", "supermarkt", "café", r"cafe\b",
                          r"m[2-8]\b", "gt3", r"911\b", "f40", "silvia", "urus"]),
    (2, "Mittlerer Wunsch", ["flagge", "fahne", "fachwerk", "polizist", r"stock\b", "stockwerk", "etage", r"turm\b"]),
    (1, "Kleiner Wunsch", ["katze", r"hund\b", "fuchs", "haustier", r"hase\b", r"pferd\b", "grüß", "gegrüß", "gruß", "gruss", "hallo an"]),
]


def _hit(low, pats):
    return any(re.search(r"(?<![a-zäöüß0-9])" + p, low) for p in pats)



def classify(text):
    """-> (cost, label) for a wish, ("never", reason) for one we never build, or None if the text holds no wish."""
    low = " " + text.lower() + " "
    if _hit(low, NEVER):
        return ("never", "Diesen Wunsch bauen wir nicht")
    for cost, label, words in TIERS:
        if _hit(low, words):
            return (cost, label)
    return None


LEAD = {"und", "herkunft", "ich", "komme", "aus", "bin", "hallo", "hi", "moin", "der", "dem", "die", "das", "von"}


def short(text, n=60):
    """The wish in the commenter's words, without the Herkunft part in front ("Österreich und …" -> "…")."""
    from update_kiez import COMMUNITIES
    stems = [w for v in COMMUNITIES.values() for w in v[3]] + ["deutschland", "schweiz", "österreich"]
    t = re.sub(r"[🇦-🇿]+", " ", MENTION.sub("", text))  # flags glued to words
    t = re.sub(r"\s+", " ", re.sub(r"[—>]+|-{2,}", " ", t)).strip()
    words = t.split(" ")
    while words:
        w = re.sub(r"[^\wäöüß]", "", words[0].lower())
        if w and (w in LEAD or any(w.startswith(s) for s in stems)) or not w:
            words.pop(0)
        else:
            break
    t = " ".join(words).strip(" -:,.!>—") or t
    t = t[0].upper() + t[1:] if t else t
    return t if len(t) <= n else t[:n - 1].rstrip() + "…"


def mentions(text, me=""):
    return [m.lower().rstrip(".") for m in MENTION.findall(text) if m.lower().rstrip(".") != me][:5]


def apply(st, comments, own=()):
    """Update wishes and Bausteine in the state from a list of {user, text, at, src} (already normalised users).

    Idempotent: running it again on the same comments changes nothing.
    Returns the number of changed citizens.
    """
    by = {c["user"]: c for c in st["citizens"]}
    cutoff = st.get("meta", {}).get("wish_cutoff", "")
    changed = set()
    for c in sorted(comments, key=lambda r: r.get("at", "")):
        u, text = c["user"], c.get("text", "")
        me = by.get(u)
        if not me or u in own:
            continue
        # 1) the wish: the latest comment of this user that holds one (a new wish replaces an open one, never a built one)
        w = classify(text)
        # a comment older than the last episode run, from someone whose wish was already built there, is that old wish
        if w and me.get("wishes") and c.get("at", "") < cutoff:
            w = None
        if w and not me.get("wish_done"):
            cost = w[0]
            rec = {"text": short(text), "cost": cost if cost != "never" else 0, "label": w[1], "never": cost == "never", "at": c.get("at", "")}
            old = me.get("wish")
            if not old or (old.get("text"), old.get("cost"), old.get("never")) != (rec["text"], rec["cost"], rec["never"]):
                if not old or rec["at"] >= old.get("at", ""):
                    me["wish"] = rec; changed.add(u)
        # 2) friends this user tagged (he invites them)
        tags = [m for m in mentions(text, u) if m not in own]
        if tags:
            asked = sorted(set(me.get("asked", [])) | set(tags))
            if asked != me.get("asked", []):
                me["asked"] = asked; changed.add(u)
        # 3) a NEW resident who names an older resident = that resident invited him
        if not me.get("invited_by"):
            for m in tags:
                host = by.get(m)
                if host and host is not me and host.get("id", 0) < me.get("id", 0):
                    me["invited_by"] = m; changed.add(u)
                    break
    # 4) residents who were tagged earlier and then commented themselves count for the one who tagged them first
    for c in st["citizens"]:
        if c.get("invited_by"):
            continue
        for host in st["citizens"]:
            if host is not c and c["user"] in host.get("asked", []) and host.get("id", 0) < c.get("id", 0):
                c["invited_by"] = host["user"]; changed.add(c["user"])
                break
    # 5) stones = friends who came because of you
    count = {}
    for c in st["citizens"]:
        if c.get("invited_by"):
            count[c["invited_by"]] = count.get(c["invited_by"], 0) + 1
    for c in st["citizens"]:
        n = count.get(c["user"], 0)
        if c.get("stones", 0) != n:
            c["stones"] = n; changed.add(c["user"])
    return len(changed)
