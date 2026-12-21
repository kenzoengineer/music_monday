import { NAME_BG_COLOR, NAME_TEXT_COLOR } from "../colors";
import { genresOf } from "../script";
import type { Entry, GenericPaneProps, Name } from "../types";

const NAMES: Name[] = ["Ken", "Andrew", "Artom", "Kevin", "Souren"];
const TOP_N = 5;

const countGenres = (entries: Entry[]) => {
  const counts: Record<string, number> = {};
  for (const entry of entries) {
    for (const genre of genresOf(entry.song)) {
      counts[genre] = (counts[genre] ?? 0) + 1;
    }
  }
  return counts;
};

const topGenres = (entries: Entry[]) =>
  Object.entries(countGenres(entries))
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_N);

interface GenreBarsProps {
  title: string;
  genres: [string, number][];
  color: string;
  wins?: Record<string, number>;
}

const GenreBars = ({ title, genres, color, wins }: GenreBarsProps) => {
  const max = genres[0]?.[1] ?? 1;
  return (
    <div>
      <div className="flex items-end gap-2 mb-2">
        <h3 className="flex-1 text-lg font-bold">{title}</h3>
        {wins && (
          <>
            <p className="w-10 text-right text-xs text-zinc-400">won</p>
            <p className="w-10 text-right text-xs text-zinc-400">win %</p>
          </>
        )}
      </div>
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
          {wins && (
            <>
              <p className="w-10 text-right text-sm text-amber-200">
                {wins[genre] ?? 0}
              </p>
              <p className="w-10 text-right text-sm text-zinc-400">
                {Math.round(((wins[genre] ?? 0) / count) * 100)}%
              </p>
            </>
          )}
        </div>
      ))}
    </div>
  );
};

interface ProfileCardProps {
  title: string;
  titleColor: string;
  barColor: string;
  stats: string[];
  submitted: Entry[];
  picks: Entry[];
}

const ProfileCard = ({
  title,
  titleColor,
  barColor,
  stats,
  submitted,
  picks,
}: ProfileCardProps) => (
  <div className="border-zinc-700 border-4 rounded-lg px-6 py-4 flex flex-col gap-4">
    <div>
      <h2 className={`text-4xl font-bold ${titleColor}`}>{title}</h2>
      {stats.map((line) => (
        <p className="text-sm italic text-zinc-400" key={line}>
          {line}
        </p>
      ))}
    </div>
    <GenreBars
      title="Picks as judge"
      genres={topGenres(picks)}
      color={barColor}
    />
    <GenreBars
      title="Submits"
      genres={topGenres(submitted)}
      color={barColor}
      wins={countGenres(submitted.filter((e) => e.winner))}
    />
  </div>
);

const Profiles = ({ entries }: GenericPaneProps) => {
  const weeks: Record<string, Entry[]> = {};
  for (const entry of entries) {
    (weeks[entry.date] ??= []).push(entry);
  }
  const winners = entries.filter((e) => e.winner);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 max-md:w-full">
      {NAMES.map((name) => {
        const submitted = entries.filter((e) => e.name === name);
        // the judge is whoever didn't submit that week
        const picks = Object.values(weeks)
          .filter((week) => !week.some((e) => e.name === name))
          .flatMap((week) => week.filter((e) => e.winner));
        const wins = submitted.filter((e) => e.winner).length;
        // rows within a week are in the order songs were submitted
        const avgPlace =
          submitted.reduce((sum, e) => sum + weeks[e.date].indexOf(e) + 1, 0) /
          submitted.length;

        return (
          <ProfileCard
            key={name}
            title={name}
            titleColor={NAME_TEXT_COLOR[name]}
            barColor={NAME_BG_COLOR[name]}
            stats={[
              `${submitted.length} submitted · ${wins} wins · ${picks.length} weeks judged`,
              `average submission place ${
                Number.isNaN(avgPlace) ? "-" : avgPlace.toFixed(1)
              } of 4`,
            ]}
            submitted={submitted}
            picks={picks}
          />
        );
      })}
      <ProfileCard
        title="Everyone"
        titleColor="text-zinc-50"
        barColor="bg-zinc-400"
        stats={[
          `${entries.length} submitted · ${Object.keys(weeks).length} weeks`,
        ]}
        submitted={entries}
        picks={winners}
      />
    </div>
  );
};

export default Profiles;
