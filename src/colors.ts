import type { Name } from "./types";

export const NAME_TEXT_COLOR: Record<Name, string> = {
  Ken: "text-lime-600",
  Kevin: "text-cyan-600",
  Artom: "text-violet-600",
  Andrew: "text-red-600",
  Souren: "text-yellow-600",
};

export const NAME_BG_COLOR: Record<Name, string> = {
  Ken: "bg-lime-600",
  Kevin: "bg-cyan-600",
  Artom: "bg-violet-600",
  Andrew: "bg-red-600",
  Souren: "bg-yellow-600",
};

// for svg fills, these resolve because the bg classes above are in use
export const NAME_FILL: Record<Name, string> = {
  Ken: "var(--color-lime-600)",
  Kevin: "var(--color-cyan-600)",
  Artom: "var(--color-violet-600)",
  Andrew: "var(--color-red-600)",
  Souren: "var(--color-yellow-600)",
};
