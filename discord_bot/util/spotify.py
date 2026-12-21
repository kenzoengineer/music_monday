import json
import re

import aiohttp

TRACK_RE = re.compile(r"/track/([A-Za-z0-9]{22})")
ALBUM_RE = re.compile(r"/album/([A-Za-z0-9]{22})")
NEXT_DATA_RE = re.compile(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.DOTALL)
# spotify.link pages redirect with js instead of a 3xx
JS_REDIRECT_RE = re.compile(
    r'window\.top\.location = validateProtocol\("(https://open\.spotify\.com/[^"]+)"'
)
HEADERS = {"User-Agent": "Mozilla/5.0"}
TIMEOUT = aiohttp.ClientTimeout(total=10)


class ResolveError(Exception):
    pass


def track_id(link: str) -> str | None:
    match = TRACK_RE.search(link)
    return match.group(1) if match else None


def track_link(tid: str) -> str:
    return f"https://open.spotify.com/track/{tid}"


async def _embed_entity(session: aiohttp.ClientSession, kind: str, sid: str) -> dict:
    async with session.get(
        f"https://open.spotify.com/embed/{kind}/{sid}", headers=HEADERS, timeout=TIMEOUT
    ) as resp:
        html = await resp.text()
    return json.loads(NEXT_DATA_RE.search(html).group(1))["props"]["pageProps"][
        "state"
    ]["data"]["entity"]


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
        entity = await _embed_entity(session, "track", tid)
        return entity["name"], ", ".join(a["name"] for a in entity["artists"])
    except Exception:
        return None


async def resolve_track_id(session: aiohttp.ClientSession, link: str) -> str:
    """Turns short links and single-track albums into a track id

    Raises ResolveError with a user-facing message if it can't.
    """
    url = link
    for _ in range(3):
        if tid := track_id(url):
            return tid

        if album := ALBUM_RE.search(url):
            try:
                tracks = (await _embed_entity(session, "album", album.group(1)))[
                    "trackList"
                ]
            except Exception:
                raise ResolveError("Couldn't look up that album on Spotify.")
            if len(tracks) != 1:
                raise ResolveError(
                    "That's a full album, please send a link to the specific track."
                )
            return tracks[0]["uri"].split(":")[-1]

        try:
            async with session.get(url, headers=HEADERS, timeout=TIMEOUT) as resp:
                final = str(resp.url)
                html = await resp.text()
        except Exception:
            raise ResolveError("Couldn't open that link.")

        if TRACK_RE.search(final) or ALBUM_RE.search(final):
            url = final
        elif redirect := JS_REDIRECT_RE.search(html):
            url = redirect.group(1)
        else:
            break

    raise ResolveError("That doesn't look like a Spotify track, please send a track link.")
