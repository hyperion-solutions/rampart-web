import type { ProgressEntry } from "./progress";
import type { Tile } from "./tile";

/**
 * Tiles with several options of different sizes (e.g. 6 Sara swords or 2 ACB) are set up as
 * "any" tiles needing 100: each drop is added as is, and the drop that finishes an option is set
 * to what's left (e.g. 95). Remove once such tiles can be completed by hand.
 */
export const MIXED_TILE_QUANTITY = 100;

/**
 * How many drops each entry stands for, by entry id: its amount, except the entry that finishes a
 * mixed tile, which is one drop whatever it was set to.
 */
export function dropCounts(
  tile: Pick<Tile, "rule" | "quantity">,
  entries: readonly Pick<ProgressEntry, "id" | "amount" | "addedAt">[],
): Map<string, number> {
  const counts = new Map(entries.map((e) => [e.id, e.amount]));
  if (tile.rule !== "any" || tile.quantity !== MIXED_TILE_QUANTITY) return counts;
  let total = 0;
  for (const e of [...entries].sort((a, b) => a.addedAt.getTime() - b.addedAt.getTime())) {
    if (total < tile.quantity && total + e.amount >= tile.quantity) counts.set(e.id, 1);
    total += e.amount;
  }
  return counts;
}
