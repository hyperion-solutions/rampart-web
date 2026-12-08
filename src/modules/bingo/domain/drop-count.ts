import type { ProgressEntry } from "./progress";
import { type Tile, itemsPerDropOf } from "./tile";

/**
 * Tiles with several options of different sizes (e.g. 6 Sara swords or 2 ACB) are set up as
 * "any" tiles needing 100: each drop is added as is, and the drop that finishes an option is set
 * to what's left (e.g. 95). Remove once such tiles can be completed by hand.
 */
export const MIXED_TILE_QUANTITY = 100;

/** What one entry stands for: drops (for the MVP and the Drops box) and items (for the tile's item list). */
export interface EntryCount {
  readonly drops: number;
  readonly items: number;
}

/**
 * What each entry stands for, by entry id. An entry's amount is items: drops are that over the
 * item's stack size (3 Hueycoatl hides are 1 drop), at least 1. The entry that finishes a mixed
 * tile is one drop, of one stack, whatever its amount was set to.
 */
export function dropCounts(
  tile: Pick<Tile, "rule" | "quantity" | "itemsPerDrop">,
  entries: readonly Pick<ProgressEntry, "id" | "amount" | "itemId" | "addedAt">[],
): Map<string, EntryCount> {
  const counts = new Map(
    entries.map((e) => [e.id, { drops: Math.max(1, Math.ceil(e.amount / itemsPerDropOf(tile, e.itemId))), items: e.amount }]),
  );
  if (tile.rule !== "any" || tile.quantity !== MIXED_TILE_QUANTITY) return counts;
  let total = 0;
  for (const e of [...entries].sort((a, b) => a.addedAt.getTime() - b.addedAt.getTime())) {
    if (total < tile.quantity && total + e.amount >= tile.quantity) counts.set(e.id, { drops: 1, items: itemsPerDropOf(tile, e.itemId) });
    total += e.amount;
  }
  return counts;
}
