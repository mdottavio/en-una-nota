"""Busca en YouTube los videos de scripts/listas.txt y genera data/listas.json.
Uso: uvx --with yt-dlp python scripts/buscar-videos.py
Solo lee metadatos: no descarga audio. Reusa lo ya resuelto en data/listas.json."""
import json, os, re, sys, unicodedata
from concurrent.futures import ThreadPoolExecutor
import yt_dlp

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "listas.json")
BAD = ("live", "en vivo", "vivo", "cover", "karaoke", "remix", "lyric", "letra", "reaction", "tutorial",
       "instrumental", "session", "acoustic", "acustic", "sped", "slowed", "8d", "concert", "mix", "tribut", "version", "directo", "sinfonic", "homenaje",
       "rmx", "unplugged", "aniversari", "anniversary", "demo", "tour", "hour", "hora ")
norm = lambda s: "".join(c for c in unicodedata.normalize("NFD", s.lower()) if c.isalnum() or c == " ")

def ydl(**kw):
    return yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "skip_download": True, "ignore_no_formats_error": True, **kw})

def resolve(song):
    t, a = song["titulo"], song["artista"]
    main = re.split(r" ft\.| & ", a)[0]
    hits = ydl(extract_flat=True).extract_info(f"ytsearch10:{main} {t} audio oficial", download=False)["entries"]
    words = [w for w in norm(re.sub(r"\(.*?\)", "", t)).split() if len(w) > 2] or norm(t).split()
    def score(h):
        title, ch = norm(h["title"]), norm(h.get("channel") or "")
        s = 4 * sum(w in title for w in words) / len(words)
        s += 3 if norm(main).replace(" ", "") in ch.replace(" ", "") else 0
        s += 1 if norm(main) in title else 0
        s += 2 if "topic" in ch else 0
        # Los videoclips suelen empezar con diálogo o silencio: preferimos el audio de estudio.
        s += 3 if title.strip() == norm(t).strip() else 1.5 if "audio" in title or "visuali" in title else 0
        s -= 2 if "video" in title or "4k" in title else 0
        s -= 4 * any(b in title and b not in norm(t) for b in BAD)
        s -= 5 if not 110 < (h.get("duration") or 0) < 480 else 0
        return s
    ids, info = [], []
    for h in sorted(hits, key=score, reverse=True)[:5]:
        if score(h) < 3.5: continue
        try: d = ydl().extract_info(h["id"], download=False)
        except Exception as e: print("  !", h["id"], str(e)[:90], file=sys.stderr); continue
        if d.get("playable_in_embed") is False or d.get("age_limit"): continue
        ids.append(h["id"]); info.append(f"{h['title']} [{h.get('channel')}]")
        if len(ids) == 3: break
    return {**song, "videos": ids}, info

lists = []
for line in open(os.path.join(ROOT, "scripts", "listas.txt"), encoding="utf-8"):
    line = line.strip()
    if line.startswith("#"):
        i, n = [x.strip() for x in line[1:].split("|")]; lists.append({"id": i, "nombre": n, "temas": []})
    elif line:
        t, a = line.rsplit(" - ", 1); lists[-1]["temas"].append({"titulo": t, "artista": a})
old = {}
if os.path.exists(OUT):
    old = {(s["titulo"], s["artista"]): s for l in json.load(open(OUT)) for s in l["temas"] if s["videos"]}
def one(s):
    k = (s["titulo"], s["artista"])
    if k in old: return old[k], ["(ya resuelto)"]
    try: return resolve(s)
    except Exception as e: return {**s, "videos": []}, [f"ERROR {e}"]
with ThreadPoolExecutor(8) as ex:
    for l in lists:
        res = list(ex.map(one, l["temas"]))
        l["temas"] = [r[0] for r in res]
        print("##", l["nombre"])
        for s, info in res: print(f"{s['titulo']} - {s['artista']} => {info or 'SIN VIDEO'}", flush=True)
json.dump(lists, open(OUT, "w"), ensure_ascii=False, indent=1)
