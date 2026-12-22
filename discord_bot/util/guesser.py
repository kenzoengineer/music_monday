import csv
import itertools
import json
import math
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

import aiohttp

from genres import Deezer, canonical
from util.spotify import fetch_track, track_id

ROOT = Path(__file__).parent.parent.parent
CSV_PATH = ROOT / "src" / "winners.csv"
GENRES_PATH = ROOT / "src" / "genres.json"
KANA_RE = re.compile(r"[\u3040-\u30ff]")
HAN_RE = re.compile(r"[\u3400-\u9fff]")


@dataclass
class Guess:
    link: str
    title: str
    artist: str
    actual: str
    guessed: str
    probability: float


def features(title: str, artist: str, genres: list[str]) -> list[str]:
    return (
        [f"g:{g}" for g in genres]
        + [f"a:{a}" for a in artist.split(", ") if a]
        + [script(title + artist)]
    )


def script(text: str) -> str:
    # kana means japanese, han without kana is usually chinese
    if KANA_RE.search(text):
        return "kana"
    return "han" if HAN_RE.search(text) else "latin"


class Model:
    """Naive bayes over genres, artists and script, trained on every past week.

    Backtested at ~70% of songs and ~50% of full weeks right, and its
    probabilities come out calibrated without any tuning.
    """

    def __init__(self, exclude_date: str | None = None):
        self.genres = json.loads(GENRES_PATH.read_text()) if GENRES_PATH.exists() else {}
        self.counts: dict[str, Counter] = defaultdict(Counter)
        self.vocab: set[str] = set()
        with CSV_PATH.open(newline="") as f:
            for r in csv.DictReader(f):
                # never train on the week being guessed
                if r["date"] == exclude_date:
                    continue
                tid = track_id(r["song"])
                genres = self.genres.get(tid, {}).get("genres", [])
                for feat in features(r["title"], r["artist"], genres):
                    self.counts[r["name"]][feat] += 1
                    self.vocab.add(feat)

    def log_likelihood(self, feats: list[str], name: str) -> float:
        total = sum(self.counts[name].values())
        return sum(
            math.log((self.counts[name][f] + 1) / (total + len(self.vocab) + 1))
            for f in feats
        )


async def _song_features(
    session: aiohttp.ClientSession, deezer: Deezer, model: Model, link: str
) -> tuple[str, str, list[str]]:
    tid = track_id(link)
    cached = model.genres.get(tid, {})
    meta = await fetch_track(session, link)
    # spotify's embed page occasionally fails, fall back to what's cached for repeat songs
    title, artist = meta or (cached.get("title", ""), cached.get("artist", ""))
    if tid in model.genres:
        genres = model.genres[tid]["genres"]
    elif title and artist:
        genres = canonical((await deezer.lookup(title, artist))["genres"])
    else:
        genres = []
    return title, artist, genres


async def guess_week(
    songs: dict[str, str], names: dict[str, str], week: str | None = None
) -> list[Guess]:
    """Guesses who sent each song, given {user_id: link} and {user_id: name}.

    Every song comes from a different person, so this scores all possible
    assignments together rather than guessing each song on its own. Each
    probability is how much of that total weight puts the song on the guessed person.
    """
    model = Model(exclude_date=week)
    ids = list(songs)
    candidates = [names.get(str(i), "Unknown") for i in ids]

    async with aiohttp.ClientSession() as session:
        deezer = Deezer(session)
        info = [await _song_features(session, deezer, model, songs[i]) for i in ids]

    scores = [
        [model.log_likelihood(features(*song), name) for name in candidates]
        for song in info
    ]
    perms = list(itertools.permutations(range(len(ids))))
    weights = [sum(scores[s][p[s]] for s in range(len(ids))) for p in perms]
    top = max(weights)
    weights = [math.exp(w - top) for w in weights]
    total = sum(weights)
    best = perms[weights.index(max(weights))]

    guesses = []
    for s, uid in enumerate(ids):
        prob = sum(w for p, w in zip(perms, weights) if p[s] == best[s]) / total
        title, artist, _ = info[s]
        guesses.append(
            Guess(songs[uid], title, artist, candidates[s], candidates[best[s]], prob)
        )
    return guesses
