import { NAME_TEXT_COLOR } from "../../colors";
import type { Name } from "../../types";

const ORDER: Name[] = ["Souren", "Kevin", "Ken", "Artom", "Andrew"];

const MostRecent = () => {
  const nextMonday = new Date();
  nextMonday.setHours(0, 0, 0, 0);

  // lets check if today is monday?
  const isMonday = nextMonday.getDay() === 1;
  if (!isMonday) {
    nextMonday.setDate(
      nextMonday.getDate() + ((8 - nextMonday.getDay()) % 7 || 7),
    );
  }
  const formattedMonday = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(nextMonday);

  // my "start date", souren judged June 9th.
  const startMonday = 1749441600000;
  const milliDiff = nextMonday.getTime() - startMonday;

  const daysDiff = Math.floor(milliDiff / (1000 * 60 * 60 * 24));
  const weeksDiff = daysDiff / 7;
  const nextJudgeIdx = weeksDiff % ORDER.length;

  return (
    <section className="border-zinc-700 border-4 rounded-lg px-6 py-4 flex max-md:flex-col gap-x-16 gap-y-4 md:items-end">
      <div>
        <p className="text-sm italic text-zinc-400">
          {isMonday ? "Today's" : "Upcoming"} Music Monday
        </p>
        <p className="text-3xl font-bold">
          {formattedMonday}{" "}
          <span className="text-zinc-500">#{weeksDiff + 21}</span>
          {isMonday && (
            <span className="ml-3 text-sm align-middle text-zinc-900 bg-amber-200 rounded-sm px-1">
              today
            </span>
          )}
        </p>
      </div>
      <div>
        <p className="text-sm italic text-zinc-400">
          {isMonday ? "Today's" : "Upcoming"} judge
        </p>
        <div className="flex flex-wrap items-baseline gap-x-4">
          {ORDER.map((x, i) => (
            <p
              className={
                i === nextJudgeIdx
                  ? `text-3xl font-bold ${NAME_TEXT_COLOR[x]}`
                  : "text-lg text-zinc-600"
              }
              key={i}
            >
              {x}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
};

export default MostRecent;
