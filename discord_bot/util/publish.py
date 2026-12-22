import asyncio
import csv
import os
import sys
from datetime import date, timedelta
from pathlib import Path

BOT_DIR = Path(__file__).parent.parent
REPO = BOT_DIR.parent
CSV_PATH = REPO / "src" / "winners.csv"
BRANCH = "master"
DATA_FILES = ["src/winners.csv", "src/genres.json", "src/romanized.json"]
# fill blank title/artist first, genres and romanization key off them
ENRICH_SCRIPTS = ["enrich_songs.py", "genres.py", "romanize.py"]

# one publish at a time so two judgings can't interleave git commands
_lock = asyncio.Lock()


class PublishError(Exception):
    pass


def closest_monday(d: date) -> date:
    """Late judging (Tue-Thu) counts for the Monday before, early (Fri-Sun) for the one after"""
    offset = d.weekday()
    return d - timedelta(days=offset) if offset <= 3 else d + timedelta(days=7 - offset)


def _git_env() -> dict[str, str]:
    env = dict(os.environ)
    env["GIT_AUTHOR_NAME"] = env["GIT_COMMITTER_NAME"] = os.getenv(
        "BOT_GIT_NAME", "music-monday-bot"
    )
    env["GIT_AUTHOR_EMAIL"] = env["GIT_COMMITTER_EMAIL"] = os.getenv(
        "BOT_GIT_EMAIL", "music-monday-bot@users.noreply.github.com"
    )
    if key := os.getenv("DEPLOY_KEY_PATH"):
        env["GIT_SSH_COMMAND"] = f"ssh -i {key} -o IdentitiesOnly=yes"
    return env


async def _run(*args: str, cwd: Path = REPO, check: bool = True) -> tuple[int, str]:
    proc = await asyncio.create_subprocess_exec(
        *args,
        cwd=cwd,
        env=_git_env(),
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
    )
    out, _ = await proc.communicate()
    output = out.decode(errors="replace").strip()
    if check and proc.returncode != 0:
        raise PublishError(f"`{' '.join(args)}` failed:\n{output[-1500:]}")
    return proc.returncode, output


def _append_rows(rows: list[list[str]], monday: date) -> bool:
    """Appends the week's rows, returns False if that week is already in the csv"""
    with CSV_PATH.open(newline="") as f:
        if any(r["date"] == str(monday) for r in csv.DictReader(f)):
            return False
    text = CSV_PATH.read_text()
    with CSV_PATH.open("a", newline="") as f:
        if text and not text.endswith("\n"):
            f.write("\n")
        csv.writer(f, lineterminator="\n").writerows(rows)
    return True


async def publish_week(rows: list[list[str]], monday: date) -> str:
    """Appends a judged week to winners.csv, refreshes genres and romanization,
    then commits and pushes so the site redeploys. Returns a summary for discord.
    """
    monday = closest_monday(monday)
    rows = [[*r[:2], str(monday), *r[3:]] for r in rows]

    async with _lock:
        _, branch = await _run("git", "rev-parse", "--abbrev-ref", "HEAD")
        if branch != BRANCH:
            raise PublishError(f"repo is on `{branch}`, not `{BRANCH}`")

        await _run("git", "pull", "--rebase", "--autostash", "origin", BRANCH)

        # pushing would publish these too, so only continue if they're ours
        _, authors = await _run(
            "git", "log", "--format=%ae", f"origin/{BRANCH}..HEAD"
        )
        bot_email = _git_env()["GIT_AUTHOR_EMAIL"]
        if any(a != bot_email for a in authors.splitlines()):
            raise PublishError(
                f"local `{BRANCH}` has unpushed commits that aren't from the bot, "
                "push or reset them first"
            )

        appended = _append_rows(rows, monday)
        if appended:
            for script in ENRICH_SCRIPTS:
                await _run(sys.executable, script, cwd=BOT_DIR)

        # also picks up a week that was appended but never committed by an earlier failed run
        await _run("git", "add", "--", *DATA_FILES)
        staged, _ = await _run(
            "git", "diff", "--cached", "--quiet", "--", *DATA_FILES, check=False
        )
        if staged:
            # only commit the data files, leave anything else in the working tree alone
            await _run("git", "commit", "-m", f"winners {monday}", "--", *DATA_FILES)

        _, ahead = await _run("git", "rev-list", "--count", f"origin/{BRANCH}..HEAD")
        if ahead == "0":
            return f"{monday} is already published, nothing to do"

        code, _ = await _run("git", "push", "origin", BRANCH, check=False)
        if code != 0:
            # someone pushed in the meantime
            await _run("git", "pull", "--rebase", "--autostash", "origin", BRANCH)
            await _run("git", "push", "origin", BRANCH)

        _, sha = await _run("git", "rev-parse", "--short", "HEAD")
        return f"Published `winners {monday}` ({sha}), the site will update in a few minutes"
