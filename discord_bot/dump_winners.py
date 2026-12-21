import csv
import io
import os
import re
import sys
from datetime import date, timedelta
from pathlib import Path

import discord
from dotenv import load_dotenv

load_dotenv()

CSV_PATH = Path(__file__).parent.parent / "src" / "winners.csv"
BLOCK_RE = re.compile(r"```(?:csv)?\n(.*?)```", re.DOTALL)
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

if len(sys.argv) < 2:
    sys.exit("usage: python3 dump_winners.py <channel_id> [--write]")

CHANNEL_ID = int(sys.argv[1])
WRITE = "--write" in sys.argv

intents = discord.Intents.default()
intents.message_content = True
client = discord.Client(intents=intents)


def is_row(row: list[str]) -> bool:
    return (
        len(row) in (4, 6)
        and row[1].startswith("https://open.spotify.com/")
        and DATE_RE.match(row[2]) is not None
        and row[3] in ("0", "1")
    )


def parse_block(block: str) -> tuple[str, list[list[str]]] | None:
    rows = [r for r in csv.reader(io.StringIO(block.strip())) if r]
    if not rows or not all(is_row(r) for r in rows):
        return None
    # older bot output used the day of judging, normalize to that week's monday
    d = date.fromisoformat(rows[0][2])
    monday = str(d - timedelta(days=d.weekday()))
    return monday, [
        [r[0], r[1].split("?")[0], monday, *r[3:]] + [""] * (6 - len(r)) for r in rows
    ]


@client.event
async def on_ready():
    channel = client.get_channel(CHANNEL_ID) or await client.fetch_channel(CHANNEL_ID)

    # if a week was judged more than once, the latest block wins
    by_date: dict[str, list[list[str]]] = {}
    async for m in channel.history(limit=None, oldest_first=True):
        if m.author.id != client.user.id:
            continue
        for block in BLOCK_RE.findall(m.content):
            parsed = parse_block(block)
            if parsed:
                by_date[parsed[0]] = parsed[1]

    with CSV_PATH.open(newline="") as f:
        existing_dates = {r["date"] for r in csv.DictReader(f)}
    new_dates = [d for d in sorted(by_date) if d not in existing_dates]
    new_rows = [row for d in new_dates for row in by_date[d]]

    print(f"found {len(by_date)} weeks, {len(new_dates)} new", file=sys.stderr)
    csv.writer(sys.stdout, lineterminator="\n").writerows(new_rows)

    if WRITE and new_rows:
        with CSV_PATH.open("a", newline="") as f:
            csv.writer(f, lineterminator="\n").writerows(new_rows)
        print(f"appended to {CSV_PATH}, run enrich_songs.py to fill blanks", file=sys.stderr)

    await client.close()


client.run(os.getenv("TOKEN"), log_handler=None)
