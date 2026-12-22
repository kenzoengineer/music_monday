import { useState } from "react";
import { NAME_TEXT_COLOR } from "../colors";
import { genresOf, romanizedOf } from "../script";
import type { GenericPaneProps, Name } from "../types";
import SpotifyEmbed from "./SpotifyEmbed";

const NAMES: Name[] = ["Ken", "Andrew", "Artom", "Kevin", "Souren"];

// lowercases and strips accents so "lumiere" finds "Lumière"
const normalize = (s: string) =>
  s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

// edit distance where swapping two adjacent letters counts as one typo
const typoDistance = (a: string, b: string) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) =>
      i === 0 ? j : j === 0 ? i : 0,
    ),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
};

const allowedTypos = (token: string) =>
  token.length >= 7 ? 2 : token.length >= 4 ? 1 : 0;

// 0 for an exact substring, the number of typos for a fuzzy match on the start
// of a word, or Infinity if it doesn't match
const tokenCost = (token: string, haystack: string, words: string[]) => {
  if (haystack.includes(token)) return 0;
  const max = allowedTypos(token);
  let best = Infinity;
  for (const word of words) {
    for (let len = token.length - 1; len <= token.length + 1; len++) {
      if (len < 1 || len > word.length) continue;
      best = Math.min(best, typoDistance(token, word.slice(0, len)));
    }
  }
  return best <= max ? best : Infinity;
};

// music monday #1 was 2025-01-20, same numbering as the banner on the stats page
const FIRST_MONDAY = Date.UTC(2025, 0, 20);
const weekNumber = (date: string) =>
  Math.round((Date.parse(date) - FIRST_MONDAY) / (7 * 24 * 60 * 60 * 1000)) + 1;

const Search = ({ entries }: GenericPaneProps) => {
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState<Name | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  // the judge is whoever didn't submit that week
  const judges: Record<string, Name | undefined> = {};
  for (const date of new Set(entries.map((e) => e.date))) {
    const submitters = entries
      .filter((e) => e.date === date)
      .map((e) => e.name);
    judges[date] = NAMES.find((n) => !submitters.includes(n));
  }

  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  const results = entries
    .filter((e) => !person || e.name === person)
    .map((e, i) => {
      const haystack = normalize(
        [e.title, e.artist, ...romanizedOf(e.song)].join(" "),
      );
      const words = haystack.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      const cost = tokens.reduce(
        (sum, t) => sum + tokenCost(t, haystack, words),
        0,
      );
      return { e, i, cost };
    })
    .filter((r) => r.cost !== Infinity)
    // best match first, newest first among ties
    .sort((a, b) => a.cost - b.cost || b.i - a.i)
    .map((r) => r.e);

  return (
    <div className="flex flex-col gap-4 max-md:w-full">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search songs or artists"
        className="bg-zinc-800 rounded-md px-4 py-2 text-lg outline-none focus:ring-2 focus:ring-zinc-600 placeholder:text-zinc-500"
      />
      <div className="flex flex-wrap gap-2">
        {[null, ...NAMES].map((n) => (
          <button
            key={n ?? "everyone"}
            onClick={() => setPerson(n)}
            className={`px-3 py-1 rounded-md font-bold ${
              person === n ? "bg-zinc-700" : "text-zinc-500 hover:text-zinc-300"
            } ${n && person === n ? NAME_TEXT_COLOR[n] : ""}`}
          >
            {n ?? "Everyone"}
          </button>
        ))}
      </div>
      <p className="text-sm italic text-zinc-400">
        {results.length} {results.length === 1 ? "song" : "songs"}
      </p>
      <div className="flex flex-col gap-2">
        {results.map((e) => {
          const key = `${e.date}-${e.name}`;
          return (
            <div key={key} className="bg-zinc-800 rounded-md">
              <button
                onClick={() => setOpen(open === key ? null : key)}
                className="w-full text-left px-4 py-2 flex items-center gap-4 max-md:flex-wrap max-md:gap-x-2 max-md:gap-y-0"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">
                    {e.title}
                    {e.winner && (
                      <span className="ml-2 text-xs text-zinc-900 bg-amber-200 rounded-sm px-1 align-middle">
                        won
                      </span>
                    )}
                    {judges[e.date] && (
                      <span className="ml-2 text-xs bg-zinc-700 rounded-sm px-1 align-middle font-normal">
                        judge{" "}
                        <span
                          className={`font-bold ${NAME_TEXT_COLOR[judges[e.date]!]}`}
                        >
                          {judges[e.date]}
                        </span>
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-zinc-400 truncate">{e.artist}</p>
                </div>
                <p className="text-xs text-zinc-400 max-md:hidden">
                  {genresOf(e.song).join(", ")}
                </p>
                <p className={`w-16 font-bold ${NAME_TEXT_COLOR[e.name]}`}>
                  {e.name}
                </p>
                <p className="w-32 text-right text-sm text-zinc-400">
                  {e.date} (#{weekNumber(e.date)})
                </p>
              </button>
              {open === key && (
                <div className="px-4 pb-3 [&>iframe]:w-full">
                  <SpotifyEmbed url={e.song} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Search;
