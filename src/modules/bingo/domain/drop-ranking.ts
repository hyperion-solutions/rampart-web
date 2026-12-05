import type { ProgressEntry } from "./progress";

export interface DropperRank {
  /** As the name was first written. */
  readonly name: string;
  readonly drops: number;
  /** 1 for the most drops; people with the same count share a rank (1, 2, 2, 4). */
  readonly rank: number;
}

/**
 * Everyone who got a drop, most drops first (ties by name). Each entry counts once, whatever its
 * amount: on mixed tiles the last entry is set to what's left (e.g. 95), which isn't 95 drops.
 * Names are matched ignoring case and extra spaces.
 */
export function rankDroppers(entries: readonly Pick<ProgressEntry, "obtainedByName" | "obtainedRsn">[]): DropperRank[] {
  const counts = new Map<string, { name: string; drops: number }>();
  for (const e of entries) {
    const name = (e.obtainedByName ?? e.obtainedRsn)?.replace(/\s+/g, " ").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const current = counts.get(key) ?? { name, drops: 0 };
    counts.set(key, { ...current, drops: current.drops + 1 });
  }
  const sorted = [...counts.values()].sort((a, b) => b.drops - a.drops || a.name.localeCompare(b.name));
  return sorted.map((c) => ({ ...c, rank: 1 + sorted.filter((o) => o.drops > c.drops).length }));
}
