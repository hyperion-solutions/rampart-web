import type { BoardRepository } from "../domain/repositories";
import { fail, ok, type Result } from "./board-result";

/** Admins open a board to anyone with its link (view and add drops without signing in), or close it again. */
export class SetBoardOpen {
  constructor(private readonly boards: BoardRepository) {}

  async execute(boardId: string, isOpen: boolean): Promise<Result<null>> {
    const board = await this.boards.findById(boardId);
    if (!board) return fail("That board doesn't exist.");
    if (board.isOpen !== isOpen) await this.boards.setOpen(boardId, isOpen);
    return ok(null);
  }
}
