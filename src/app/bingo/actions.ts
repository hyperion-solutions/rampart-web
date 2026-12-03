"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/composition/auth";
import { container } from "@/composition/container";
import { requireMember } from "@/composition/require-admin";
import { createRateLimiter } from "@/shared/lib/rate-limit";

export type DropResult = { readonly ok: true } | { readonly ok: false; readonly error: string };

export interface DropInput {
  readonly amount: number;
  readonly itemId: number | null;
  readonly obtainedBy: string;
  readonly obtainedRsn: string | null;
  readonly note: string;
}

const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length < 64;

/** An admin or the team's captain adds drops to a tile, saying who got them. The use case checks who may. */
export async function addDropAction(boardId: string, teamId: string, tileId: string, drop: DropInput): Promise<DropResult> {
  const user = await requireMember(`/bingo/${boardId}`);
  const valid =
    isId(boardId) &&
    isId(teamId) &&
    isId(tileId) &&
    isId(drop.obtainedBy) &&
    Number.isInteger(drop.amount) &&
    (drop.itemId === null || Number.isInteger(drop.itemId)) &&
    (drop.obtainedRsn === null || typeof drop.obtainedRsn === "string") &&
    typeof drop.note === "string";
  if (!valid) return { ok: false, error: "That drop couldn't be read. Reload the page and try again." };

  const result = await container.bingo.addTileProgress.execute({
    boardId,
    teamId,
    tileId,
    amount: drop.amount,
    itemId: drop.itemId,
    obtainedBy: drop.obtainedBy,
    obtainedRsn: drop.obtainedRsn,
    obtainedByName: null,
    source: "admin",
    actor: { userId: user.id, isAdmin: user.isAdmin === true },
    note: drop.note,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/bingo/${boardId}`);
  return { ok: true };
}

export interface OpenDropInput {
  readonly amount: number;
  readonly itemId: number | null;
  /** Who got it, as typed. */
  readonly name: string;
  readonly note: string;
}

/** Open boards take drops from anyone with the link: a per-visitor limit stops spam (not pranks). */
const allowOpenDrop = createRateLimiter({ limit: 20, windowMs: 60_000 });

async function visitorKey(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Anyone with the link adds a drop on an open board, typing who got it. The use case checks the board is open. */
export async function addOpenDropAction(boardId: string, teamId: string, tileId: string, drop: OpenDropInput): Promise<DropResult> {
  const valid =
    isId(boardId) &&
    isId(teamId) &&
    isId(tileId) &&
    Number.isInteger(drop.amount) &&
    (drop.itemId === null || Number.isInteger(drop.itemId)) &&
    typeof drop.name === "string" &&
    typeof drop.note === "string";
  if (!valid) return { ok: false, error: "That drop couldn't be read. Reload the page and try again." };
  if (!allowOpenDrop(await visitorKey())) return { ok: false, error: "That's a lot of drops at once. Wait a minute, then try again." };

  const user = (await auth())?.user;
  const result = await container.bingo.addTileProgress.execute({
    boardId,
    teamId,
    tileId,
    amount: drop.amount,
    itemId: drop.itemId,
    obtainedBy: null,
    obtainedRsn: null,
    obtainedByName: drop.name,
    source: "open",
    actor: user?.id ? { userId: user.id, isAdmin: user.isAdmin === true } : null,
    note: drop.note,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/bingo/${boardId}`);
  return { ok: true };
}

/**
 * Removes the newest addition for a team's tile; reopens the tile if needed. Admins and the
 * team's captain, or anyone on an open board (the use case checks).
 */
export async function undoLastDropAction(boardId: string, teamId: string, tileId: string): Promise<DropResult> {
  const user = (await auth())?.user;
  if (!isId(boardId) || !isId(teamId) || !isId(tileId)) return { ok: false, error: "That tile couldn't be read." };
  const result = await container.bingo.undoLastProgress.execute({
    boardId,
    teamId,
    tileId,
    actor: user?.id ? { userId: user.id, isAdmin: user.isAdmin === true } : null,
  });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/bingo/${boardId}`);
  return { ok: true };
}
