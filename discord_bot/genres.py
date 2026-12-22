import asyncio
import csv
import json
import re
import sys
from pathlib import Path

import aiohttp

from util.spotify import track_id

ROOT = Path(__file__).parent.parent
CSV_PATH = ROOT / "src" / "winners.csv"
CACHE_PATH = ROOT / "src" / "genres.json"
DEEZER = "https://api.deezer.com"
# strips "(feat. x)", "- Remastered 2011", "[Live]" etc. for the loose search
NOISE_RE = re.compile(r"\s*(\(.*?\)|\[.*?\]|\s-\s.*)$")
MAX_GENRES = 2
MERGE = {
    "Film Scores": "Films/Games",
    "Game Scores": "Films/Games",
    "TV Soundtracks": "Films/Games",
    "Kids": "Films/Games",
    "Indie Rock/Rock pop": "Indie Rock",
    "Indie Pop/Folk": "Indie Pop",
    "International Pop": "Pop",
    "Singer & Songwriter": "Folk",
    "Opera": "Classical",
    "Soul & Funk": "R&B",
    "Techno/House": "Electro",
    "Metal": "Rock",
    "Reggae": "World",
    "K-Hip Hop": "K-Hip Hop/R&B",
    "K-R&B": "K-Hip Hop/R&B",
    "J-Hip Hop": "Rap/Hip Hop",
}


def canonical(genres: list[str]) -> list[str]:
    merged = [MERGE.get(g, g) for g in genres]
    return list(dict.fromkeys(merged))[:MAX_GENRES]


def norm(s: str) -> str:
    return re.sub(r"\W+", "", s.casefold())


class Deezer:
    def __init__(self, session: aiohttp.ClientSession):
        self.session = session
        self.sem = asyncio.Semaphore(4)
        self.albums: dict[int, list[str]] = {}

    async def get(self, path: str, **params) -> dict:
        for attempt in range(5):
            async with self.sem:
                async with self.session.get(f"{DEEZER}{path}", params=params) as resp:
                    data = await resp.json(content_type=None)
                await asyncio.sleep(0.25)
            # code 4 is deezer's quota exceeded
            if data.get("error", {}).get("code") == 4:
                await asyncio.sleep(2 * (attempt + 1))
                continue
            return data
        return data

    async def album_genres(self, album_id: int) -> list[str]:
        if album_id not in self.albums:
            data = await self.get(f"/album/{album_id}")
            self.albums[album_id] = [g["name"] for g in data.get("genres", {}).get("data", [])]
        return self.albums[album_id]

    async def lookup(self, title: str, artist: str) -> dict:
        artists = {norm(a) for a in artist.split(", ")}
        lead = artist.split(", ")[0]
        bare = norm(NOISE_RE.sub("", title))
        queries = [
            ("exact", f'artist:"{lead}" track:"{title}"'),
            ("loose", f"{lead} {NOISE_RE.sub('', title)}"),
            ("artist", f'artist:"{lead}"'),
        ]
        for match, q in queries:
            results = (await self.get("/search", q=q, limit=10)).get("data", [])
            hit = next((r for r in results if norm(r["artist"]["name"]) in artists), None)
            if hit:
                # "artist" means we found the artist but not this song (or the title is
                # translated), so the genre is from another one of their releases
                found = norm(NOISE_RE.sub("", hit["title"]))
                if match == "loose" and bare not in found and found not in bare:
                    match = "artist"
                return {
                    "match": match,
                    "deezer_id": hit["id"],
                    "deezer_title": hit["title"],
                    "deezer_artist": hit["artist"]["name"],
                    "genres": await self.album_genres(hit["album"]["id"]),
                }
        return {"match": None, "genres": []}


async def main():
    retry = "--retry-misses" in sys.argv
    cache = json.loads(CACHE_PATH.read_text()) if CACHE_PATH.exists() else {}

    with CSV_PATH.open(newline="") as f:
        songs = {track_id(r["song"]): r for r in csv.DictReader(f)}
    todo = {
        tid: r
        for tid, r in songs.items()
        if tid not in cache
        or (retry and cache[tid]["match"] is None and cache[tid].get("source") != "manual")
    }
    print(f"{len(songs)} songs, {len(todo)} to look up", file=sys.stderr)

    async with aiohttp.ClientSession() as session:
        deezer = Deezer(session)

        async def one(tid, r):
            cache[tid] = {
                "title": r["title"],
                "artist": r["artist"],
                **await deezer.lookup(r["title"], r["artist"]),
            }

        await asyncio.gather(*(one(tid, r) for tid, r in todo.items()))

    for entry in cache.values():
        entry["genres"] = canonical(entry["genres"])

    CACHE_PATH.write_text(json.dumps(cache, indent=2, ensure_ascii=False, sort_keys=True) + "\n")


if __name__ == "__main__":
    asyncio.run(main())
