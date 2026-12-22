import type { GenericPaneProps } from "../../types";
import Pane from "../Pane";
import Web from "../Web";

const WebPane = ({ entries, className }: GenericPaneProps) => {
  return (
    <Pane
      title="Who votes who?"
      description="Times each pair has voted for each other, thicker is more"
      className={className}
    >
      <Web entries={entries} />
    </Pane>
  );
};

export default WebPane;
