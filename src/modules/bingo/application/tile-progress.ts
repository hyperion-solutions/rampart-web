import { ENDED_ADMINS_ONLY, hasEnded } from "../domain/board";
import { tileProgress } from "../domain/progress";
import type { PlayerDirectory } from "../domain/player-directory";
import type {
  BingoHistoryEraser,
  BoardRepository,
  CompletionRepository,
  ProgressRepository,
  TeamRepository,
  TileRepository,
} from "../domain/repositories";
import type { CompletionSource } from "../domain/completion";
import type { ScreenshotIndex } from "../domain/screenshot-index";
import type { ScreenshotStore } from "../domain/screenshot-store";
import { type Actor, canEditTeamProgress } from "../domain/team";
import { MISSING_SCREENSHOT_LINK, hasDiscordMessageLink } from "../domain/screenshot-link";
import { fail, ok, type Result } from "./board-result";

/** Longest "who got it" name on open boards (OSRS names are 12 characters; leave room for notes like "Bob (alt)"). */
const MAX_NAME = 40;

export interface AddProgressInput {
  readonly boardId: string;
  readonly teamId: string;
  readonly tileId: string;
  readonly amount: number;
  readonly itemId: number | null;
  /** The team member who got the drop. Null on open boards, where the name is typed instead. */
  readonly obtainedBy: string | null;
  readonly obtainedRsn: string | null;
  /** Open boards: who got it, as typed (a name or RSN). */
  readonly obtainedByName: string | null;
  readonly source: CompletionSource;
  /**
   * Who is adding it (an admin or the team's captain); null for Dink, which the system trusts.
   * On open boards (source "open") anyone may add, signed in or not.
   */
  readonly actor: Actor | null;
  readonly note: string | null;
}

/**
 * Adds drops to a tile for a team (by hand now, from Dink in #32). The tile completes when the
 * total reaches its quantity ("any" tiles) or every item is in ("all" tiles), and is locked after
 * that; the member whose drop finished it is recorded.
 */
export class AddTileProgress {
  constructor(
    private readonly boards: BoardRepository,
    private readonly tiles: TileRepository,
    private readonly teams: TeamRepository,
    private readonly progress: ProgressRepository,
    private readonly completions: CompletionRepository,
    private readonly players: PlayerDirectory,
  ) {}

  async execute(
    input: AddProgressInput,
    now: Date = new Date(),
  ): Promise<Result<{ entryId: string; done: number; target: number; complete: boolean }>> {
    const board = await this.boards.findById(input.boardId);
    if (!board) return fail("That board doesn't exist.");
    if (board.status !== "live") return fail("Drops can only be added while the board is live.");
    // Nothing counts before the start. After the end, admins can still catch up on late
    // screenshots until they finish the board; Dink (#32) only counts drops inside the window.
    if (now < board.startsAt) return fail("This board hasn't started yet. Drops can be added once it begins.");
    // After the end, only admins catch up on late screenshots (captains and Dink stop at the end).
    const open = input.source === "open";
    if (open && !board.isOpen) return fail("This board isn't open. Sign in to add drops.");
    if (hasEnded(board, now) && (open ? !input.actor?.isAdmin : input.actor && !input.actor.isAdmin)) {
      return fail(ENDED_ADMINS_ONLY);
    }
    const typedName = input.obtainedByName?.trim().slice(0, MAX_NAME) ?? "";
    if (open && typedName.length === 0) return fail("Type who got the drop.");
    if (open && !hasDiscordMessageLink(input.note)) return fail(MISSING_SCREENSHOT_LINK);

    const [tiles, teams, members] = await Promise.all([
      this.tiles.listForBoard(input.boardId),
      this.teams.listForBoard(input.boardId),
      this.teams.listMembers(input.boardId),
    ]);
    const tile = tiles.find((t) => t.id === input.tileId);
    if (!tile) return fail("That tile isn't on this board.");
    const team = teams.find((t) => t.id === input.teamId);
    if (!team) return fail("That team isn't on this board.");
    if (!open && input.actor && !canEditTeamProgress(input.actor, team)) {
      return fail("Only admins and this team's captain can add drops.");
    }
    if (!open && !members.some((m) => m.teamId === input.teamId && m.userId === input.obtainedBy)) {
      return fail("Pick a member of this team as the one who got the drop.");
    }
    if (input.itemId !== null && tile.itemIds.length > 0 && !tile.itemIds.includes(input.itemId)) {
      return fail("That item doesn't count for this tile.");
    }
    if (!open && input.obtainedBy !== null && input.obtainedRsn !== null) {
      const [player] = await this.players.findByUserIds([input.obtainedBy]);
      if (!player?.rsns.includes(input.obtainedRsn)) return fail("That RSN isn't linked to this member.");
    }
    if (!Number.isInteger(input.amount) || input.amount < 1) return fail("Add at least 1.");

    const [entries, completed] = await Promise.all([
      this.progress.listFor(input.teamId, input.tileId),
      this.completions.listForBoard(input.boardId).then((cs) => cs.some((c) => c.teamId === input.teamId && c.tileId === input.tileId)),
    ]);
    const before = tileProgress(tile, entries, completed);
    if (before.complete) return fail("This tile is already complete for the team.");
    if (tile.rule === "all") {
      // Each item counts once, so the item is required and can't repeat.
      if (input.itemId === null) return fail("Pick which item they got.");
      if (before.obtainedItemIds.includes(input.itemId)) return fail("The team already has that item for this tile.");
    }

    const amount = tile.rule === "all" ? 1 : Math.min(input.amount, before.remaining);
    const note = input.note?.trim().slice(0, 300) || null;
    const addedBy = input.actor?.userId ?? null;
    const entryId = await this.progress.add({
      teamId: input.teamId,
      tileId: input.tileId,
      amount,
      itemId: input.itemId,
      obtainedBy: open ? null : input.obtainedBy,
      obtainedRsn: open ? null : input.obtainedRsn,
      obtainedByName: open ? typedName : null,
      source: input.source,
      addedBy,
      note,
    });

    const after = tileProgress(tile, [...entries, { amount, itemId: input.itemId }], false);
    if (after.complete) {
      await this.completions.mark({
        teamId: input.teamId,
        tileId: input.tileId,
        source: input.source,
        markedBy: addedBy,
        note,
        completedBy: open ? null : input.obtainedBy,
        completedRsn: open ? null : input.obtainedRsn,
        completedByName: open ? typedName : null,
      });
    }
    return ok({ entryId, done: after.done, target: after.target, complete: after.complete });
  }
}

/** Removes the newest addition; reopens the tile if it drops below its quantity. */
export class UndoLastProgress {
  constructor(
    private readonly boards: BoardRepository,
    private readonly tiles: TileRepository,
    private readonly teams: TeamRepository,
    private readonly progress: ProgressRepository,
    private readonly completions: CompletionRepository,
  ) {}

  async execute(
    /** actor is null for someone who isn't signed in: only allowed on open boards. */
    input: { boardId: string; teamId: string; tileId: string; actor: Actor | null },
    now: Date = new Date(),
  ): Promise<Result<null>> {
    const board = await this.boards.findById(input.boardId);
    if (!board) return fail("That board doesn't exist.");
    if (board.status !== "live") return fail("Drops can only be changed while the board is live.");
    if (hasEnded(board, now) && !input.actor?.isAdmin) return fail(ENDED_ADMINS_ONLY);
    const team = (await this.teams.listForBoard(input.boardId)).find((t) => t.id === input.teamId);
    if (!team) return fail("That team isn't on this board.");
    // Open boards: anyone can undo. Otherwise admins and the team's captain.
    if (!board.isOpen && !(input.actor && canEditTeamProgress(input.actor, team))) {
      return fail("Only admins and this team's captain can undo drops.");
    }
    const tile = (await this.tiles.listForBoard(input.boardId)).find((t) => t.id === input.tileId);
    if (!tile) return fail("That tile isn't on this board.");

    const removed = await this.progress.removeLast(input.teamId, input.tileId);
    const entries = await this.progress.listFor(input.teamId, input.tileId);
    // Below the target again (or a completion marked before progress existed): reopen.
    if (!removed || !tileProgress(tile, entries, false).complete) {
      await this.completions.unmark(input.teamId, input.tileId);
    }
    return ok(null);
  }
}

/**
 * Called when a member deletes their data: their name and RSNs leave bingo history, and the
 * screenshots of their drops are deleted straight away. Team points stay.
 */
export class ForgetBingoPlayer {
  constructor(
    private readonly eraser: BingoHistoryEraser,
    private readonly screenshots: ScreenshotIndex,
    /** Null when no store is configured. */
    private readonly store: ScreenshotStore | null,
  ) {}

  async execute(userId: string): Promise<void> {
    const shots = await this.screenshots.obtainedBy(userId);
    if (shots.length > 0) {
      await this.screenshots.forget(shots.map((s) => s.url));
      // If this fails, the files are no longer linked, so the daily clean-up deletes them.
      await this.store?.delete(shots.flatMap((s) => [s.url, s.thumbnailUrl])).catch(() => undefined);
    }
    await this.eraser.forget(userId);
  }
}
