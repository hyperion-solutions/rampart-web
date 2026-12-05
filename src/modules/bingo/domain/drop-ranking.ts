import type { ProgressEntry } from "./progress";

export interface DropperRank {
  /** As the name was first written. */
  readonly name: string;
  readonly drops: number;
  /** 1 for the most drops; people with the same count share a rank, and the next count is the next rank (1, 2, 2, 3). */
  readonly rank: number;
}

/**
 * Everyone who got a drop, most drops first (ties by name). `drops` is how many drops each entry
 * stands for (see dropCounts). Names are matched ignoring case and extra spaces.
 */
export function rankDroppers(
  entries: readonly (Pick<ProgressEntry, "obtainedByName" | "obtainedRsn"> & { readonly drops: number })[],
): DropperRank[] {
  const counts = new Map<string, { name: string; drops: number }>();
  for (const e of entries) {
    const name = (e.obtainedByName ?? e.obtainedRsn)?.replace(/\s+/g, " ").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const current = counts.get(key) ?? { name, drops: 0 };
    counts.set(key, { ...current, drops: current.drops + e.drops });
  }
  const sorted = [...counts.values()].sort((a, b) => b.drops - a.drops || a.name.localeCompare(b.name));
  const levels = [...new Set(sorted.map((c) => c.drops))];
  return sorted.map((c) => ({ ...c, rank: levels.indexOf(c.drops) + 1 }));
}
