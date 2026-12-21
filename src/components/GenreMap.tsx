import { Tooltip } from "react-tooltip";
import { NAME_FILL, NAME_TEXT_COLOR } from "../colors";
import { countGenres } from "../script";
import type { GenericPaneProps, Name } from "../types";

const NAMES: Name[] = ["Ken", "Andrew", "Artom", "Kevin", "Souren"];
const WIDTH = 760;
const HEIGHT = 640;
const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 + 10 };
const ANCHOR_RADIUS = 270;
const NODE_RADIUS = 32;
// how far a genre owned by one person moves toward them (1 = on top of them)
const PULL = 0.78;
// < 1 pushes mixed genres out of the crowded middle
const SPREAD = 0.55;
// room under each bubble for its label
const LABEL_SPACE = 22;
const GENRE_TOOLTIP = "genre-map-tooltip";

type Bubble = {
  genre: string;
  counts: [Name, number][];
  total: number;
  r: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
};

const anchors = Object.fromEntries(
  NAMES.map((name, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / NAMES.length;
    return [
      name,
      {
        x: CENTER.x + ANCHOR_RADIUS * Math.cos(angle),
        y: CENTER.y + ANCHOR_RADIUS * Math.sin(angle),
      },
    ];
  }),
) as Record<Name, { x: number; y: number }>;

// nudges overlapping bubbles apart while pulling each back toward its target
const relax = (bubbles: Bubble[]) => {
  const nodes = NAMES.map((n) => ({ ...anchors[n], r: NODE_RADIUS }));
  for (let iter = 0; iter < 400; iter++) {
    for (const b of bubbles) {
      b.x += (b.tx - b.x) * 0.02;
      b.y += (b.ty - b.y) * 0.02;
    }
    for (let i = 0; i < bubbles.length; i++) {
      const a = bubbles[i];
      for (let j = i + 1; j < bubbles.length; j++) {
        const b = bubbles[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const min = a.r + b.r + LABEL_SPACE;
        if (dist < min) {
          const push = (min - dist) / 2;
          a.x -= (dx / dist) * push;
          a.y -= (dy / dist) * push;
          b.x += (dx / dist) * push;
          b.y += (dy / dist) * push;
        }
      }
      for (const n of nodes) {
        const dx = a.x - n.x;
        const dy = a.y - n.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const min = a.r + n.r + LABEL_SPACE;
        if (dist < min) {
          a.x += (dx / dist) * (min - dist);
          a.y += (dy / dist) * (min - dist);
        }
      }
      a.x = Math.min(WIDTH - a.r, Math.max(a.r, a.x));
      a.y = Math.min(HEIGHT - a.r - LABEL_SPACE, Math.max(a.r, a.y));
    }
  }
};

const slicePath = (
  cx: number,
  cy: number,
  r: number,
  start: number,
  end: number,
) => {
  const large = end - start > Math.PI ? 1 : 0;
  const x0 = cx + r * Math.sin(start);
  const y0 = cy - r * Math.cos(start);
  const x1 = cx + r * Math.sin(end);
  const y1 = cy - r * Math.cos(end);
  return `M${cx},${cy} L${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} Z`;
};

const GenreMap = ({ entries }: GenericPaneProps) => {
  const perPerson = Object.fromEntries(
    NAMES.map((name) => [
      name,
      countGenres(entries.filter((e) => e.name === name)),
    ]),
  ) as Record<Name, Record<string, number>>;

  const bubbles: Bubble[] = Object.keys(countGenres(entries)).map((genre) => {
    const counts = NAMES.map((name): [Name, number] => [
      name,
      perPerson[name][genre] ?? 0,
    ]).filter(([, c]) => c > 0);
    const total = counts.reduce((sum, [, c]) => sum + c, 0);
    let dx = 0;
    let dy = 0;
    for (const [name, c] of counts) {
      dx += (anchors[name].x - CENTER.x) * (c / total);
      dy += (anchors[name].y - CENTER.y) * (c / total);
    }
    const dist = Math.hypot(dx, dy) || 1;
    const scaled = ANCHOR_RADIUS * PULL * (dist / ANCHOR_RADIUS) ** SPREAD;
    const tx = CENTER.x + (dx / dist) * scaled;
    const ty = CENTER.y + (dy / dist) * scaled;
    return {
      genre,
      counts,
      total,
      r: 5 + Math.sqrt(total) * 4,
      x: tx,
      y: ty,
      tx,
      ty,
    };
  });
  // place big bubbles first so small ones get pushed around them
  bubbles.sort((a, b) => b.total - a.total);
  relax(bubbles);

  return (
    <div className="border-zinc-700 border-4 rounded-lg px-6 py-4">
      <h2 className="text-4xl font-bold">Genre map</h2>
      <h3 className="text-lg italic mb-4">
        Genres sit closer to whoever submits them most. Size is total
        submissions, slices are who submitted them.
      </h3>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full max-w-[760px] mx-auto block"
      >
        {NAMES.map((name) => (
          <g key={name}>
            <circle
              cx={anchors[name].x}
              cy={anchors[name].y}
              r={NODE_RADIUS}
              fill="var(--color-zinc-800)"
            />
            <text
              x={anchors[name].x}
              y={anchors[name].y + 5}
              textAnchor="middle"
              fontWeight="bold"
              fill={NAME_FILL[name]}
            >
              {name}
            </text>
          </g>
        ))}
        {bubbles.map((b) => {
          let angle = 0;
          return (
            <g
              key={b.genre}
              data-tooltip-id={GENRE_TOOLTIP}
              data-tooltip-content={b.genre}
              className="cursor-default"
            >
              {b.counts.length === 1 ? (
                <circle
                  cx={b.x}
                  cy={b.y}
                  r={b.r}
                  fill={NAME_FILL[b.counts[0][0]]}
                />
              ) : (
                b.counts.map(([name, c]) => {
                  const start = angle;
                  angle += (c / b.total) * 2 * Math.PI;
                  return (
                    <path
                      key={name}
                      d={slicePath(b.x, b.y, b.r, start, angle)}
                      fill={NAME_FILL[name]}
                      stroke="var(--color-zinc-900)"
                      strokeWidth={1.5}
                    />
                  );
                })
              )}
            </g>
          );
        })}
        {bubbles.map((b) => (
          <text
            key={b.genre}
            x={b.x}
            y={b.y + b.r + 13}
            textAnchor="middle"
            fontSize={11}
            fill="var(--color-zinc-300)"
            stroke="var(--color-zinc-900)"
            strokeWidth={3}
            paintOrder="stroke"
            pointerEvents="none"
          >
            {b.genre}
          </text>
        ))}
      </svg>
      <Tooltip
        id={GENRE_TOOLTIP}
        render={({ content }) => {
          const b = bubbles.find((x) => x.genre === content);
          if (!b) return null;
          return (
            <div>
              <p className="font-bold">
                {b.genre} · {b.total}
              </p>
              {[...b.counts]
                .sort((x, y) => y[1] - x[1])
                .map(([name, c]) => (
                  <p key={name}>
                    <span className={NAME_TEXT_COLOR[name]}>{name}</span> {c}
                  </p>
                ))}
            </div>
          );
        }}
      />
    </div>
  );
};

export default GenreMap;
