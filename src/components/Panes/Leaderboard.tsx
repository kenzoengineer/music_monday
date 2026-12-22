import { NAME_BG_COLOR, NAME_TEXT_COLOR } from "../../colors";
import type { Entry, GenericPaneProps, Name } from "../../types";
import Pane from "../Pane";

const Leaderboard = ({ entries, className }: GenericPaneProps) => {
  const winCounts = entries.reduce(
    (prev, curr) => {
      if (curr.winner) {
        return {
          ...prev,
          [curr.name]: prev[curr.name] + 1,
        };
      }
      return prev;
    },
    { Ken: 0, Andrew: 0, Artom: 0, Kevin: 0, Souren: 0 } as Record<
      Name,
      number
    >,
  );
  // ordered
  const leaderboard = (Object.entries(winCounts) as [Name, number][])
    .map(([name, wins]) => ({ name, wins }))
    .sort((a, b) => b.wins - a.wins);
  const max = leaderboard[0]?.wins || 1;

  const weeks: Record<string, Entry[]> = {};
  for (const entry of entries) {
    (weeks[entry.date] ??= []).push(entry);
  }
  const names = Object.keys(winCounts) as Name[];

  // everyone tied for the highest score
  const top = (scores: Record<string, number>) => {
    const value = Math.max(0, ...Object.values(scores));
    return {
      holders: Object.keys(scores).filter((k) => scores[k] === value),
      value,
    };
  };

  // most weeks in a row won by the same person
  const streaks: Record<string, number> = {};
  let run = 0;
  let prev: Name | undefined;
  for (const week of Object.values(weeks)) {
    const winner = week.find((e) => e.winner)?.name;
    run = winner && winner === prev ? run + 1 : 1;
    prev = winner;
    if (winner) streaks[winner] = Math.max(streaks[winner] ?? 0, run);
  }

  // most weeks submitted in a row without a win, weeks spent judging don't count
  const droughts: Record<string, number> = {};
  const currentDroughts: Record<string, number> = {};
  for (const name of names) {
    let length = 0;
    for (const week of Object.values(weeks)) {
      const entry = week.find((e) => e.name === name);
      if (!entry) continue;
      length = entry.winner ? 0 : length + 1;
      droughts[name] = Math.max(droughts[name] ?? 0, length);
    }
    currentDroughts[name] = length;
  }

  const winRates = Object.fromEntries(
    names.map((name) => {
      const submitted = entries.filter((e) => e.name === name).length;
      return [name, submitted ? winCounts[name] / submitted : 0];
    }),
  );

  const artistCounts: Record<string, number> = {};
  for (const entry of entries) {
    for (const artist of entry.artist.split(", ").filter(Boolean)) {
      artistCounts[artist] = (artistCounts[artist] ?? 0) + 1;
    }
  }

  const streak = top(streaks);
  const drought = top(droughts);
  const winRate = top(winRates);
  const artist = top(artistCounts);
  const records = [
    {
      label: "Longest win streak",
      ...streak,
      detail: `${streak.value} weeks`,
    },
    {
      label: "Longest drought",
      ...drought,
      detail: `${drought.value} weeks${
        drought.holders.every((n) => currentDroughts[n] === drought.value)
          ? ", still going"
          : ""
      }`,
    },
    {
      label: "Best win rate",
      ...winRate,
      detail: `${Math.round(winRate.value * 100)}% of submissions`,
    },
    {
      label: "Most submitted artist",
      ...artist,
      detail: `${artist.value} songs`,
    },
  ];

  return (
    <Pane
      title="Leaderboard"
      description="All wins from the beginning of time"
      className={className}
    >
      {leaderboard.map((obj, idx) => (
        <div className="flex items-center gap-3 my-3" key={obj.name}>
          <p className="w-4 text-right font-black text-zinc-500">{idx + 1}</p>
          <p className={`w-16 font-bold ${NAME_TEXT_COLOR[obj.name]}`}>
            {obj.name}
          </p>
          <div className="flex-1 bg-zinc-800 rounded-sm h-5">
            <div
              className={`${NAME_BG_COLOR[obj.name]} h-5 rounded-sm`}
              style={{ width: `${(obj.wins / max) * 100}%` }}
            />
          </div>
          <p className="w-6 text-right text-zinc-400">{obj.wins}</p>
        </div>
      ))}
      <h3 className="text-lg font-bold mt-6 mb-2">Records</h3>
      {records
        .filter((r) => r.value > 0)
        .map((r) => (
          <div className="my-2" key={r.label}>
            <p className="text-xs text-zinc-400">{r.label}</p>
            <p className="text-sm">
              {r.holders.map((h, i) => (
                <span key={h}>
                  {i > 0 && ", "}
                  <span
                    className={`font-bold ${NAME_TEXT_COLOR[h as Name] ?? ""}`}
                  >
                    {h}
                  </span>
                </span>
              ))}{" "}
              <span className="text-zinc-400">{r.detail}</span>
            </p>
          </div>
        ))}
    </Pane>
  );
};

export default Leaderboard;
