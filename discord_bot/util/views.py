import asyncio
import csv
import io
from datetime import date, datetime
from zoneinfo import ZoneInfo

import aiohttp
import discord
from discord.ext import commands

from util.embeds import Embeds
from util.publish import closest_monday, publish_week
from util.spotify import fetch_track

# ya this is duplicated in commands but whatever
NAMES = ["Souren", "Kevin", "Ken", "Artom", "Andrew"]
IDS = [
    "290550631591182336",
    "183383346569543681",
    "290630197458501633",
    "161921661346643968",
    "196069761082327041",
]
ID_NAMES_MAP = {IDS[i]: NAMES[i] for i in range(len(NAMES))}


class JudgeView(discord.ui.View):
    def __init__(self, songs: dict[str, str], userIds: list[str]):
        super().__init__(timeout=None)
        self.songs = songs
        for idx, userId in enumerate(userIds):
            self.add_item(SongButton(str(idx + 1), userId, songs))


class SongButton(discord.ui.Button):
    def __init__(self, label: str, key: str, songs: dict[str, str]):
        super().__init__(label=label, style=discord.ButtonStyle.primary)
        self.index = key
        self.songs = songs

    async def callback(self, interaction: discord.Interaction):
        await interaction.response.send_message(
            embed=Embeds.emphasis(
                title="Congratulations to the winner!", body=f"<@{self.index}>"
            )
        )
        await interaction.channel.send(content=f"{self.songs[self.index]}")
        # csv rows for winners.csv: name,song,date,winner,title,artist
        # title/artist are left blank if the lookup fails, enrich_songs.py fills them later
        monday = closest_monday(datetime.now(ZoneInfo("America/New_York")).date())

        keys = list(self.songs)
        async with aiohttp.ClientSession() as session:
            metas = await asyncio.gather(
                *(fetch_track(session, self.songs[key]) for key in keys)
            )

        rows = []
        for key, meta in zip(keys, metas):
            name = ID_NAMES_MAP.get(str(key), "Unknown")
            title, artist = meta or ("", "")
            song = self.songs[key].split("?")[0]
            rows.append([name, song, str(monday), int(key == self.index), title, artist])

        buf = io.StringIO()
        csv.writer(buf, lineterminator="\n").writerows(rows)
        await interaction.channel.send(content=f"```csv\n{buf.getvalue()}```")
        self.view.stop()

        task = asyncio.create_task(_publish(rows, monday, interaction.channel))
        _background_tasks.add(task)
        task.add_done_callback(_background_tasks.discard)


# asyncio only keeps weak references to tasks, hold them until they finish
_background_tasks: set[asyncio.Task] = set()


async def _publish(rows: list[list], monday: date, channel: discord.abc.Messageable):
    try:
        summary = await publish_week(rows, monday)
        await channel.send(embed=Embeds.info(title="Website updated", body=summary))
    except Exception as e:
        await channel.send(
            embed=Embeds.error(
                f"Couldn't publish this week to the website, the csv above can be added by hand.\n{e}"
            )
        )
