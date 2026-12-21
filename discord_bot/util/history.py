import csv
from pathlib import Path

from util.spotify import track_id

CSV_PATH = Path(__file__).parent.parent.parent / "src" / "winners.csv"


def past_submissions(tid: str) -> list[dict[str, str]]:
    """Rows in winners.csv for the given track id, read fresh on every call"""
    with CSV_PATH.open(newline="") as f:
        return [r for r in csv.DictReader(f) if track_id(r["song"]) == tid]
