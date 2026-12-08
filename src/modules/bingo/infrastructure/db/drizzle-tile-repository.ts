import "server-only";
import { and, eq, gte, inArray, or } from "drizzle-orm";
import type { TileRepository } from "../../domain/repositories";
import { type Tile, type TileInput, type TileRule, TILE_RULES } from "../../domain/tile";
import type { BingoDb } from "./client";
import { bingoTileItems, bingoTiles } from "./schema";

type TileRow = typeof bingoTiles.$inferSelect;

/** The column has a check constraint; anything else would be a bug, so fall back to the old behaviour. */
const toRule = (value: string): TileRule => TILE_RULES.find((r) => r === value) ?? "any";

type TileItemRow = typeof bingoTileItems.$inferSelect;

const toTile = (r: TileRow, items: readonly Pick<TileItemRow, "itemId" | "itemsPerDrop">[]): Tile => ({
  id: r.id,
  boardId: r.boardId,
  row: r.row,
  col: r.col,
  name: r.name,
  points: r.points,
  quantity: r.quantity,
  rule: toRule(r.rule),
  description: r.description,
  iconItemId: r.iconItemId,
  itemIds: items.map((i) => i.itemId),
  itemsPerDrop: Object.fromEntries(items.filter((i) => i.itemsPerDrop > 1).map((i) => [i.itemId, i.itemsPerDrop])),
});

export class DrizzleTileRepository implements TileRepository {
  constructor(private readonly db: () => BingoDb) {}

  async listForBoard(boardId: string): Promise<Tile[]> {
    const db = this.db();
    const rows = await db.select().from(bingoTiles).where(eq(bingoTiles.boardId, boardId));
    if (rows.length === 0) return [];
    const links = await db
      .select()
      .from(bingoTileItems)
      .where(inArray(bingoTileItems.tileId, rows.map((r) => r.id)));
    const itemsByTile = new Map<string, TileItemRow[]>();
    for (const l of links) itemsByTile.set(l.tileId, [...(itemsByTile.get(l.tileId) ?? []), l]);
    return rows.map((r) => toTile(r, itemsByTile.get(r.id) ?? []));
  }

  async save(boardId: string, tile: TileInput): Promise<Tile> {
    const db = this.db();
    const { itemIds, itemsPerDrop, ...fields } = tile;
    const [row] = await db
      .insert(bingoTiles)
      .values({ boardId, ...fields })
      .onConflictDoUpdate({
        target: [bingoTiles.boardId, bingoTiles.row, bingoTiles.col],
        set: {
          name: fields.name,
          points: fields.points,
          quantity: fields.quantity,
          rule: fields.rule,
          description: fields.description,
          iconItemId: fields.iconItemId,
        },
      })
      .returning();
    if (!row) throw new Error(`Could not save the tile at row ${tile.row}, column ${tile.col}`);

    const items = [...new Set(itemIds)].map((itemId) => ({ tileId: row.id, itemId, itemsPerDrop: itemsPerDrop[itemId] ?? 1 }));
    await db.delete(bingoTileItems).where(eq(bingoTileItems.tileId, row.id));
    if (items.length > 0) await db.insert(bingoTileItems).values(items);
    return toTile(row, items);
  }

  async clear(boardId: string, row: number, col: number): Promise<void> {
    await this.db()
      .delete(bingoTiles)
      .where(and(eq(bingoTiles.boardId, boardId), eq(bingoTiles.row, row), eq(bingoTiles.col, col)));
  }

  async clearAll(boardId: string): Promise<number> {
    const removed = await this.db()
      .delete(bingoTiles)
      .where(eq(bingoTiles.boardId, boardId))
      .returning({ id: bingoTiles.id });
    return removed.length;
  }

  async removeOutside(boardId: string, size: number): Promise<number> {
    const removed = await this.db()
      .delete(bingoTiles)
      .where(and(eq(bingoTiles.boardId, boardId), or(gte(bingoTiles.row, size), gte(bingoTiles.col, size))))
      .returning({ id: bingoTiles.id });
    return removed.length;
  }
}
