import asyncio
import csv
import sys
from pathlib import Path

import aiohttp

from util.spotify import fetch_track, track_id

CSV_PATH = Path(__file__).parent.parent / "src" / "winners.csv"
FIELDS = ["name", "song", "date", "winner", "title", "artist"]


async def main():
    with CSV_PATH.open(newline="") as f:
        rows = list(csv.DictReader(f))

    missing = {
        track_id(r["song"]) or r["song"]: r["song"]
        for r in rows
        if not r.get("title") or not r.get("artist")
    }
    print(f"{len(missing)} songs to look up", file=sys.stderr)

    results = {}
    sem = asyncio.Semaphore(5)
    async with aiohttp.ClientSession() as session:

        async def lookup(key, link):
            async with sem:
                results[key] = await fetch_track(session, link)
                await asyncio.sleep(0.2)

        await asyncio.gather(*(lookup(k, l) for k, l in missing.items()))

    for r in rows:
        meta = results.get(track_id(r["song"]) or r["song"])
        if meta:
            r["title"], r["artist"] = meta
        r.setdefault("title", "")
        r.setdefault("artist", "")

    with CSV_PATH.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS, lineterminator="\n")
        w.writeheader()
        w.writerows({k: r.get(k) or "" for k in FIELDS} for r in rows)

    for key, link in missing.items():
        if not results.get(key):
            print(f"failed: {link}", file=sys.stderr)


asyncio.run(main())
