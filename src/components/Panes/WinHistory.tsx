import type { GenericPaneProps } from "../../types";
import Pane from "../Pane";
import { Tooltip } from "react-tooltip";
import SpotifyEmbed from "../SpotifyEmbed";
import { useWindowDimension } from "../../script";
import { NAME_BG_COLOR, NAME_TEXT_COLOR } from "../../colors";

const SONG_TOOLTIP = "song-tooltip";

const monthOf = (date: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(
    new Date(date),
  );

const WinHistory = ({ entries, className }: GenericPaneProps) => {
  const [w] = useWindowDimension();
  const MAX = w < 768 ? 15 : 52;
  const history = entries.filter((v) => v.winner).slice(-MAX);

  return (
    <Pane
      title="Winner History"
      description={`Last ${history.length} weeks, hover for the song`}
      className={className}
    >
      <div className="flex flex-wrap gap-x-3 mb-3">
        {(Object.keys(NAME_TEXT_COLOR) as (keyof typeof NAME_TEXT_COLOR)[]).map(
          (name) => (
            <p className={`${NAME_TEXT_COLOR[name]} font-bold`} key={name}>
              {name}
            </p>
          ),
        )}
      </div>
      <div className="flex gap-1">
        {history.map((v, i) => (
          <div className="flex-1 min-w-0" key={v.date}>
            <div
              className={`h-28 ${NAME_BG_COLOR[v.name]} rounded-sm`}
              data-tooltip-id={SONG_TOOLTIP}
              data-tooltip-content={i.toString()}
            />
            {/* label where each month starts, skipping a lone partial month at the start */}
            <p className="text-xs text-zinc-500 mt-1 h-4 whitespace-nowrap overflow-visible">
              {(i === 0
                ? monthOf(history[1]?.date ?? v.date) === monthOf(v.date)
                : monthOf(history[i - 1].date) !== monthOf(v.date)) &&
                monthOf(v.date)}
            </p>
          </div>
        ))}
      </div>
      <Tooltip
        id={SONG_TOOLTIP}
        clickable
        render={({ content }) => {
          const entry = content ? history[parseInt(content)] : undefined;
          if (!entry) return null;
          return (
            <div>
              <p className="text-sm mb-1">
                {entry.date} ·{" "}
                <span className={`font-bold ${NAME_TEXT_COLOR[entry.name]}`}>
                  {entry.name}
                </span>
              </p>
              <SpotifyEmbed url={entry.song} />
            </div>
          );
        }}
      />
    </Pane>
  );
};
export default WinHistory;
