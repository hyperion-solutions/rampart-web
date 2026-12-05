import { PixelCrown } from "@/app/_components/pixel-crown";
import type { DropperRank } from "@/modules/bingo/domain/drop-ranking";

const drops = (n: number) => `${n} drop${n === 1 ? "" : "s"}`;

/** Who got the most drops: the MVP (or everyone tied) crowned on top, everyone else ranked below. */
export function DropsLeaderboard({ ranking }: { readonly ranking: readonly DropperRank[] }) {
  if (ranking.length === 0) return null;
  const mvps = ranking.filter((r) => r.rank === 1);
  const rest = ranking.filter((r) => r.rank > 1);
  return (
    <div className="pixel-box p-5">
      <h2 className="mb-4 font-pixel text-pixel text-brass text-shadow-pixel">Drops</h2>
      <ul className="flex flex-wrap justify-center gap-x-12 gap-y-4" aria-label="MVP">
        {mvps.map((m) => (
          <li key={m.name} className="flex flex-col items-center gap-2 text-center">
            <PixelCrown scale={4} />
            <span className="font-pixel text-pixel-2x text-brass text-shadow-pixel">{m.name}</span>
            <span className="font-pixel text-pixel text-limestone text-shadow-pixel">MVP · {drops(m.drops)}</span>
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <ol className="mt-5 grid gap-1 border-t-4 border-obsidian pt-4 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((r) => (
            <li key={r.name} className="flex items-center gap-3 bg-obsidian/60 px-3 py-1.5 text-shadow-pixel">
              <span className="w-6 font-pixel text-pixel text-steel">{r.rank}</span>
              <span className="flex-1 truncate font-pixel text-pixel text-limestone">{r.name}</span>
              <span className="font-pixel text-pixel text-brass">{r.drops}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
