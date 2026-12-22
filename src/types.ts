export type Name = "Ken" | "Andrew" | "Artom" | "Kevin" | "Souren";

export interface Entry {
  name: Name;
  song: string;
  date: string;
  winner: boolean;
  title: string;
  artist: string;
}

export interface GenericPaneProps {
  entries: Entry[];
  className?: string;
}
