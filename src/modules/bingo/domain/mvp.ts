import type { ProgressEntry } from "./progress";

export interface Mvp {
  /** Everyone tied for the most drops, as their name was first written. */
  readonly names: readonly string[];
  readonly drops: number;
}

/**
 * Who added the most drops. Each entry counts once, whatever its amount: on mixed tiles the last
 * entry is set to what's left (e.g. 95), which isn't 95 drops. Names are matched ignoring case and
 * extra spaces. Null until someone has a drop.
 */
export function findMvp(entries: readonly Pick<ProgressEntry, "obtainedByName" | "obtainedRsn">[]): Mvp | null {
  const counts = new Map<string, { name: string; drops: number }>();
  for (const e of entries) {
    const name = (e.obtainedByName ?? e.obtainedRsn)?.replace(/\s+/g, " ").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const current = counts.get(key) ?? { name, drops: 0 };
    counts.set(key, { ...current, drops: current.drops + 1 });
  }
  const top = Math.max(0, ...[...counts.values()].map((c) => c.drops));
  if (top === 0) return null;
  return { names: [...counts.values()].filter((c) => c.drops === top).map((c) => c.name), drops: top };
}
