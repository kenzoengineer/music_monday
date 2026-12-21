import Papa from "papaparse";
import csvText from "./winners.csv?raw";
import genresJson from "./genres.json";
import romanizedJson from "./romanized.json";
import type { Entry } from "./types";
import { useEffect, useState } from "react";

export const processFile = async (): Promise<Entry[]> => {
  const result = Papa.parse(csvText, { header: true, skipEmptyLines: true });
  const data = result.data.map((row: any) => ({
    ...row,
    winner: row.winner === "1",
  }));

  return data;
};

const GENRES = genresJson as Record<string, { genres: string[] }>;

const trackIdOf = (link: string) => link.match(/\/track\/([a-zA-Z0-9]+)/)?.[1];

export const genresOf = (link: string): string[] => {
  const trackId = trackIdOf(link);
  return trackId ? (GENRES[trackId]?.genres ?? []) : [];
};

const ROMANIZED = romanizedJson as Record<string, string[]>;

// romaji and pinyin readings for songs with japanese or chinese text
export const romanizedOf = (link: string): string[] => {
  const trackId = trackIdOf(link);
  return trackId ? (ROMANIZED[trackId] ?? []) : [];
};

export const countGenres = (entries: Entry[]) => {
  const counts: Record<string, number> = {};
  for (const entry of entries) {
    for (const genre of genresOf(entry.song)) {
      counts[genre] = (counts[genre] ?? 0) + 1;
    }
  }
  return counts;
};

export const linkToEmbedLink = (link: string) => {
  const trackId = trackIdOf(link);

  if (!trackId) return link;

  return `https://open.spotify.com/embed/track/${trackId}`;
};

export const debounce = (fn: Function, ms: number) => {
  let timer: number | null;
  return () => {
    clearTimeout(timer as number);
    // @ts-ignore
    timer = setTimeout(function () {
      timer = null;
      fn.apply({}, arguments);
    }, ms);
  };
};

export const useWindowDimension = () => {
  const [dimension, setDimension] = useState([
    window.innerWidth,
    window.innerHeight,
  ]);
  useEffect(() => {
    const debouncedResizeHandler = debounce(() => {
      setDimension([window.innerWidth, window.innerHeight]);
    }, 300);
    window.addEventListener("resize", debouncedResizeHandler);
    return () => window.removeEventListener("resize", debouncedResizeHandler);
  }, []);
  return dimension;
};
