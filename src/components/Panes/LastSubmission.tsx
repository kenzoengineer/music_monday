import { NAME_TEXT_COLOR } from "../../colors";
import type { GenericPaneProps, Name } from "../../types";
import Pane from "../Pane";
import SpotifyEmbed from "../SpotifyEmbed";

const NAMES: Name[] = ["Ken", "Andrew", "Artom", "Kevin", "Souren"];

const LastSubmission = ({ entries, className }: GenericPaneProps) => {
  const lastSongs = entries.slice(entries.length - 4);
  const judge = NAMES.find((n) => !lastSongs.some((x) => x.name === n));
  return (
    <Pane
      title="Last Week"
      description={
        lastSongs.length ? `${lastSongs[0].date}, judged by ${judge}` : ""
      }
      className={className}
    >
      <div className="flex flex-col gap-1">
        {lastSongs.map((x) => (
          <div
            className={`rounded-md p-2 ${x.winner ? "bg-amber-200" : ""}`}
            key={x.name}
          >
            <p
              className={`text-sm font-bold mb-1 ${
                x.winner ? "text-zinc-900" : NAME_TEXT_COLOR[x.name]
              }`}
            >
              {x.name}
            </p>
            <div className="[&>iframe]:w-full">
              <SpotifyEmbed url={x.song} />
            </div>
          </div>
        ))}
      </div>
    </Pane>
  );
};

export default LastSubmission;
