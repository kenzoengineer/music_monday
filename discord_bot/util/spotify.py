import json
import re

import aiohttp

TRACK_RE = re.compile(r"/track/([A-Za-z0-9]{22})")
NEXT_DATA_RE = re.compile(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.DOTALL)
HEADERS = {"User-Agent": "Mozilla/5.0"}


def track_id(link: str) -> str | None:
    match = TRACK_RE.search(link)
    return match.group(1) if match else None


async def fetch_track(
    session: aiohttp.ClientSession, link: str
) -> tuple[str, str] | None:
    """Returns (title, artists) for a track link, or None if the lookup fails

    Scrapes the public embed page, which isn't a documented API and may change.
    """
    tid = track_id(link)
    if not tid:
        return None
    try:
        async with session.get(
            f"https://open.spotify.com/embed/track/{tid}",
            headers=HEADERS,
            timeout=aiohttp.ClientTimeout(total=10),
        ) as resp:
            html = await resp.text()
        entity = json.loads(NEXT_DATA_RE.search(html).group(1))["props"]["pageProps"][
            "state"
        ]["data"]["entity"]
        return entity["name"], ", ".join(a["name"] for a in entity["artists"])
    except Exception:
        return None
