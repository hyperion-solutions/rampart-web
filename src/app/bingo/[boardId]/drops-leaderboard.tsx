import { PixelCrown } from "@/app/_components/pixel-crown";
import type { DropperRank } from "@/modules/bingo/domain/drop-ranking";

const drops = (n: number) => `${n} drop${n === 1 ? "" : "s"}`;

/** Names shown on one tower before the rest fold into "+N". */
const MAX_NAMES = 3;

/** Tower heights by place, in px: the MVP's keep stands tallest. */
const TOWER_HEIGHT = { 1: 144, 2: 104, 3: 72 } as const;

/** People sharing a rank stand on one tower. */
interface Place {
  readonly rank: number;
  readonly drops: number;
  readonly names: readonly string[];
}

const groupByRank = (ranking: readonly DropperRank[]): Place[] =>
  ranking.reduce<Place[]>((places, r) => {
    const last = places.at(-1);
    if (last?.rank === r.rank) return [...places.slice(0, -1), { ...last, names: [...last.names, r.name] }];
    return [...places, { rank: r.rank, drops: r.drops, names: [r.name] }];
  }, []);

/**
 * Who got the most drops, standing on the clan's rampart: the top three places on towers (the MVP
 * crowned on the tallest, with the banner), everyone else along the foot of the wall.
 */
export function DropsLeaderboard({ ranking }: { readonly ranking: readonly DropperRank[] }) {
  const places = groupByRank(ranking);
  if (places.length === 0) return null;
  const [first, second, third] = places;
  const rest = places.slice(3).flatMap((p) => p.names.map((name) => ({ name, rank: p.rank, drops: p.drops })));

  return (
    <div className="pixel-box p-5">
      <h2 className="font-pixel text-pixel text-brass text-shadow-pixel">Drops</h2>

      <ol className="mx-auto mt-4 grid max-w-2xl grid-cols-3 items-end gap-3 px-2 sm:gap-8">
        <Tower place={second} position={2} />
        <Tower place={first} position={1} />
        <Tower place={third} position={3} />
      </ol>
      {/* The wall the towers stand on. */}
      <div className="outline-pixel" aria-hidden>
        <div className="battlements" />
        <div className="stone h-6" />
      </div>

      {rest.length > 0 && (
        <ol className="mt-4 flex flex-wrap gap-x-6 gap-y-2 px-2" aria-label="Everyone else">
          {rest.map((r) => (
            <li key={r.name} className="flex items-baseline gap-2 font-pixel text-pixel text-shadow-pixel">
              <span className="text-steel">{r.rank}</span>
              <span className="text-limestone">{r.name}</span>
              <span className="text-brass">{r.drops}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Tower({ place, position }: { readonly place: Place | undefined; readonly position: 1 | 2 | 3 }) {
  const mvp = position === 1;
  const shown = place?.names.slice(0, MAX_NAMES) ?? [];
  const hidden = (place?.names.length ?? 0) - shown.length;
  return (
    <li className={`flex min-w-0 flex-col items-center ${place ? "" : "opacity-60"}`} aria-hidden={!place}>
      {place && (
        <div
          className={`flex w-full min-w-0 flex-col items-center gap-1 text-center text-shadow-pixel ${mvp ? "mb-12" : "mb-3"}`}
        >
          {mvp && <PixelCrown scale={4} />}
          {shown.map((name) => (
            <span
              key={name}
              className={`block w-full ${mvp ? "font-quill text-pixel break-words text-brass sm:text-pixel-2x" : "truncate font-pixel text-pixel text-limestone"}`}
            >
              {name}
            </span>
          ))}
          {hidden > 0 && <span className="font-pixel text-pixel text-steel">+{hidden} more</span>}
          <span className={`font-pixel text-pixel ${mvp ? "text-limestone" : "text-steel"}`}>
            {mvp ? `MVP · ${drops(place.drops)}` : drops(place.drops)}
          </span>
        </div>
      )}
      <div className="outline-pixel relative w-full max-w-36" aria-hidden>
        {mvp && place && (
          // Banner on a pole at the keep's top-right corner.
          <span className="absolute -top-10 right-3 flex">
            <span className="block h-10 w-0.5 bg-steel" />
            <span className="banner-flap mt-0.5 block h-4 w-6 bg-banner" />
          </span>
        )}
        <div className="battlements" />
        <div className="stone flex items-start justify-center pt-3" style={{ height: TOWER_HEIGHT[position] }}>
          {place && <span className="font-pixel text-pixel-2x text-limestone text-shadow-pixel">{place.rank}</span>}
        </div>
      </div>
    </li>
  );
}
