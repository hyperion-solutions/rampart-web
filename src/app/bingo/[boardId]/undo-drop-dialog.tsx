"use client";

import { useEffect, useRef } from "react";
import { ItemIcon, type PickedItem } from "@/app/_components/item-picker";

/** What the undo would take away, worked out by the tile panel. */
export interface UndoTarget {
  /** "drop": the newest drop goes. "completion": a tile marked complete with no drops reopens. */
  readonly kind: "drop" | "completion";
  readonly icon: PickedItem | null;
  /** e.g. "Qphy got Abyssal whip". */
  readonly headline: string;
  /** e.g. "Dink, 7 Dec 14:02". */
  readonly detail: string | null;
  /** What changes for the team, e.g. "Iron Wall goes back to 1/2 and the tile reopens." */
  readonly outcome: string;
  /** Dink drops: their screenshot goes too, and Dink won't send the drop again. */
  readonly fromDink: boolean;
  readonly hasScreenshot: boolean;
}

/**
 * Asks before undoing, like the game's prompt before destroying an item: the item in its slot,
 * what goes, and a plain Yes / No. "No" has focus, so a stray Enter keeps the drop.
 */
export function UndoDropDialog({
  target,
  pending,
  error,
  onConfirm,
  onCancel,
}: {
  target: UndoTarget | null;
  pending: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const keep = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (target && !el.open) {
      el.showModal();
      keep.current?.focus();
    } else if (!target && el.open) el.close();
  }, [target]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="undo-drop-title"
      // Escape and the backdrop cancel, unless the undo is already on its way.
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) onCancel();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) onCancel();
      }}
      className="m-auto w-[min(26rem,92vw)] bg-transparent p-0 backdrop:bg-obsidian/85"
    >
      {target && (
        <div className="pixel-box space-y-4 p-5">
          <div className="flex items-start gap-4">
            {/* The item in an inventory slot, as the game shows it before you destroy something. */}
            <div className="grid size-14 shrink-0 place-items-center bg-obsidian shadow-[inset_0_0_0_4px] shadow-mortar" aria-hidden>
              {target.icon ? <ItemIcon item={target.icon} /> : <span className="font-pixel text-pixel-2x text-steel">?</span>}
            </div>
            <div className="min-w-0 space-y-1">
              <h2 id="undo-drop-title" className="font-pixel text-pixel text-brass text-shadow-pixel">
                {target.kind === "drop" ? "Undo this drop?" : "Undo this completion?"}
              </h2>
              <p className="font-pixel text-pixel text-limestone text-shadow-pixel">{target.headline}</p>
              {target.detail && <p className="text-steel text-shadow-pixel">{target.detail}</p>}
            </div>
          </div>

          <div className="space-y-1 border-t-4 border-obsidian pt-3 text-shadow-pixel">
            <p className="text-limestone">{target.outcome}</p>
            {target.fromDink && (
              <p className="text-steel">
                Dink won&apos;t send this drop again{target.hasScreenshot ? ", and its screenshot is deleted" : ""}. To
                count it later, add it by hand.
              </p>
            )}
          </div>

          {error && <p className="bg-banner/30 px-3 py-2 text-limestone text-shadow-pixel">{error}</p>}

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              disabled={pending}
              onClick={onConfirm}
              className="pixel-btn bg-banner text-white disabled:opacity-60"
            >
              {pending ? "Undoing..." : target.kind === "drop" ? "Yes, undo it" : "Yes, reopen it"}
            </button>
            <button
              ref={keep}
              type="button"
              disabled={pending}
              onClick={onCancel}
              className="font-pixel text-pixel text-lightning text-shadow-pixel hover:text-limestone focus-visible:text-limestone disabled:opacity-60"
            >
              {target.kind === "drop" ? "No, keep it" : "No, keep it complete"}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
