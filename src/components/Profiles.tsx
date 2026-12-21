import { NAME_BG_COLOR, NAME_TEXT_COLOR } from "../colors";
import { genresOf } from "../script";
import type { Entry, GenericPaneProps, Name } from "../types";

const NAMES: Name[] = ["Ken", "Andrew", "Artom", "Kevin", "Souren"];
const TOP_N = 5;

const topGenres = (entries: Entry[]) => {
  const counts: Record<string, number> = {};
  for (const entry of entries) {
    for (const genre of genresOf(entry.song)) {
      counts[genre] = (counts[genre] ?? 0) + 1;
    }
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_N);
};

interface GenreBarsProps {
  title: string;
  genres: [string, number][];
  color: string;
}

const GenreBars = ({ title, genres, color }: GenreBarsProps) => {
  const max = genres[0]?.[1] ?? 1;
  return (
    <div>
      <h3 className="text-lg font-bold mb-2">{title}</h3>
      {genres.map(([genre, count]) => (
        <div className="flex items-center gap-2 my-1" key={genre}>
          <p className="w-28 shrink-0 truncate text-sm">{genre}</p>
          <div className="flex-1 bg-zinc-800 rounded-sm h-4">
            <div
              className={`${color} h-4 rounded-sm`}
              style={{ width: `${(count / max) * 100}%` }}
            />
          </div>
          <p className="w-6 text-right text-sm text-zinc-400">{count}</p>
        </div>
      ))}
    </div>
  );
};

const Profiles = ({ entries }: GenericPaneProps) => {
  const weeks: Record<string, Entry[]> = {};
  for (const entry of entries) {
    (weeks[entry.date] ??= []).push(entry);
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 max-md:w-full">
      {NAMES.map((name) => {
        const submitted = entries.filter((e) => e.name === name);
        // the judge is whoever didn't submit that week
        const picks = Object.values(weeks)
          .filter((week) => !week.some((e) => e.name === name))
          .flatMap((week) => week.filter((e) => e.winner));
        const wins = submitted.filter((e) => e.winner).length;

        return (
          <div
            className="border-zinc-700 border-4 rounded-lg px-6 py-4 flex flex-col gap-4"
            key={name}
          >
            <div>
              <h2 className={`text-4xl font-bold ${NAME_TEXT_COLOR[name]}`}>
                {name}
              </h2>
              <p className="text-sm italic text-zinc-400">
                {submitted.length} submitted · {wins} wins · {picks.length}{" "}
                weeks judged
              </p>
            </div>
            <GenreBars
              title="Picks as judge"
              genres={topGenres(picks)}
              color={NAME_BG_COLOR[name]}
            />
            <GenreBars
              title="Submits"
              genres={topGenres(submitted)}
              color={NAME_BG_COLOR[name]}
            />
          </div>
        );
      })}
    </div>
  );
};

export default Profiles;
