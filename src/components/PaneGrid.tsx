import Leaderboard from "./Panes/Leaderboard";
import type { GenericPaneProps } from "../types";
import MostRecent from "./Panes/MostRecent";
import WinHistory from "./Panes/WinHistory";
import LastSubmission from "./Panes/LastSubmission";
import WebPane from "./Panes/WebPane";

const PaneGrid = ({ entries }: GenericPaneProps) => {
  return (
    <div className="flex flex-col gap-4 max-md:w-full">
      <MostRecent />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Leaderboard entries={entries} />
        <LastSubmission entries={entries} />
        <WebPane entries={entries} className="md:col-span-2 xl:col-span-1" />
        <WinHistory entries={entries} className="md:col-span-2 xl:col-span-3" />
      </div>
    </div>
  );
};

export default PaneGrid;
