import csv
import json
import re
import sys
from pathlib import Path

import pykakasi
from pypinyin import lazy_pinyin

from util.spotify import track_id

ROOT = Path(__file__).parent.parent
CSV_PATH = ROOT / "src" / "winners.csv"
OUT_PATH = ROOT / "src" / "romanized.json"
CJK_RE = re.compile(r"[぀-ヿ㐀-鿿豈-﫿]")

kakasi = pykakasi.kakasi()


def readings(text: str) -> list[str]:
    """Romaji and pinyin for text, both spaced and joined so "yin guo" and "yinguo" match"""
    romaji = " ".join(seg["hepburn"] for seg in kakasi.convert(text))
    pinyin = " ".join(lazy_pinyin(text))
    out = []
    for reading in (romaji, pinyin):
        # drops anything still in kana/kanji, which happens to pinyin for kana
        spaced = " ".join(CJK_RE.sub(" ", reading).split())
        out += [spaced, spaced.replace(" ", "")]
    return [x for x in out if x]


def main():
    with CSV_PATH.open(newline="") as f:
        rows = list(csv.DictReader(f))

    romanized: dict[str, list[str]] = {}
    for r in rows:
        tid = track_id(r["song"])
        texts = [t for t in (r["title"], r["artist"]) if CJK_RE.search(t)]
        if tid and texts:
            romanized[tid] = list(dict.fromkeys(x for t in texts for x in readings(t)))

    OUT_PATH.write_text(
        json.dumps(romanized, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    )
    print(f"romanized {len(romanized)} songs", file=sys.stderr)


main()
