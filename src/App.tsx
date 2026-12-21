import { useEffect, useState } from "react";
import PaneGrid from "./components/PaneGrid";
import Profiles from "./components/Profiles";
import Search from "./components/Search";
import { processFile } from "./script";
import type { Entry } from "./types";

const TABS = { stats: "Stats", profiles: "Profiles", songs: "Songs" } as const;
type Tab = keyof typeof TABS;

const tabFromHash = (): Tab => {
  const hash = window.location.hash.slice(1);
  return hash in TABS ? (hash as Tab) : "stats";
};

function App() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [tab, setTab] = useState<Tab>(tabFromHash);

  useEffect(() => {
    (async () => {
      setEntries(await processFile());
    })();
    const onHashChange = () => setTab(tabFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <div className="p-4">
      <main className="flex items-center justify-center">
        <div className="max-md:flex max-md:flex-col max-md:items-center w-[50rem] xl:w-[74rem]">
          <h1 className="text-6xl md:text-7xl font-bold mb-6 mt-5">
            Music Monday
          </h1>
          <nav className="flex gap-6 mb-10">
            {(Object.keys(TABS) as Tab[]).map((t) => (
              <a
                href={`#${t}`}
                className={`text-2xl ${
                  tab === t ? "font-bold" : "text-zinc-700 hover:text-zinc-400"
                }`}
                key={t}
              >
                {TABS[t]}
              </a>
            ))}
          </nav>
          {tab === "stats" && <PaneGrid entries={entries} />}
          {tab === "profiles" && <Profiles entries={entries} />}
          {tab === "songs" && <Search entries={entries} />}
        </div>
      </main>
    </div>
  );
}

export default App;
