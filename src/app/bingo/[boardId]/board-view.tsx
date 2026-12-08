"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { ItemIcon, type PickedItem } from "@/app/_components/item-picker";
import { addDropAction, addOpenDropAction, undoLastDropAction } from "../actions";
import { DropScreenshot } from "@/app/_components/drop-screenshot";
import { hasDiscordMessageLink } from "@/modules/bingo/domain/screenshot-link";
import { UndoDropDialog, type UndoTarget } from "./undo-drop-dialog";

export interface ViewTile {
  readonly id: string;
  readonly row: number;
  readonly col: number;
  readonly name: string;
  readonly points: number;
  readonly quantity: number;
  /** "any": any items count toward the quantity; "all": every item is needed once. */
  readonly rule: "any" | "all";
  readonly description: string | null;
  readonly icon: PickedItem | null;
  readonly items: readonly PickedItem[];
  /** Items that drop in stacks, by item id: how many one drop gives (e.g. 3 Hueycoatl hides). */
  readonly itemsPerDrop: Readonly<Record<number, number>>;
}

export interface ViewEntry {
  readonly id: string;
  readonly amount: number;
  /** How many drops it stands for: the amount over the item's stack size (3 hides are 1 drop); 1 for the entry that finishes a mixed tile. */
  readonly drops: number;
  /** How many items it stands for, for the tile's item list: the amount, except one stack for the entry that finishes a mixed tile. */
  readonly items: number;
  readonly itemId: number | null;
  readonly itemName: string | null;
  readonly obtainedByName: string | null;
  readonly obtainedRsn: string | null;
  readonly source: "admin" | "dink" | "open";
  readonly addedByName: string | null;
  /** Added by the team's (current) captain, not an admin. */
  readonly addedByCaptain: boolean;
  readonly note: string | null;
  /** Dink's screenshot of the drop, resized (docs/decisions/0005), and its thumbnail. */
  readonly screenshotUrl: string | null;
  readonly thumbnailUrl: string | null;
  /** ISO timestamp. */
  readonly addedAt: string;
}

/** A team's state on one tile. */
export interface ViewTileState {
  readonly done: number;
  readonly complete: boolean;
  /** For "all" tiles: the items the team already has. */
  readonly obtainedItemIds: readonly number[];
  readonly completedAt: string | null;
  readonly completedByName: string | null;
  readonly completedRsn: string | null;
  readonly entries: readonly ViewEntry[];
}

/** How many drops complete the tile: its quantity, or one of each item for "all" tiles. */
const targetOf = (tile: ViewTile) => (tile.rule === "all" ? tile.items.length : tile.quantity);

export interface ViewTeamMember {
  readonly userId: string;
  readonly displayName: string;
  readonly rsns: readonly string[];
}

const EMPTY: ViewTileState = { done: 0, complete: false, obtainedItemIds: [], completedAt: null, completedByName: null, completedRsn: null, entries: [] };

/** The board grid for one team. Admins, captains (or anyone, on open boards) add drops while the board is live. */
export function BoardView({
  boardId,
  size,
  tiles,
  team,
  states,
  members,
  canEdit,
  openBoard,
  notStartedYet,
  lineSquares,
}: {
  boardId: string;
  size: number;
  tiles: readonly ViewTile[];
  team: { id: string; name: string } | null;
  states: Readonly<Record<string, ViewTileState>>;
  /** Squares ("row:col") on a line the team completed: outlined in gold. */
  lineSquares: readonly string[];
  members: readonly ViewTeamMember[];
  canEdit: boolean;
  /** Open board: anyone with the link adds drops, typing who got it. */
  openBoard: boolean;
  /** Published but before its start time: nothing can be added yet. */
  notStartedYet: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const byPosition = new Map(tiles.map((t) => [`${t.row}:${t.col}`, t]));
  const open = tiles.find((t) => t.id === openId);
  const onLine = new Set(lineSquares);
  const gridRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Clicking outside the grid and the panel, or pressing Escape, deselects the tile.
  useEffect(() => {
    if (openId === null) return;
    const inside = (target: EventTarget | null) =>
      target instanceof Node && (gridRef.current?.contains(target) || panelRef.current?.contains(target));
    const onPointerDown = (e: PointerEvent) => {
      if (!inside(e.target)) setOpenId(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      // An open screenshot dialog handles its own Escape.
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) setOpenId(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openId]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div ref={gridRef} className="grid content-start gap-2 self-start" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {Array.from({ length: size * size }, (_, i) => {
          const tile = byPosition.get(`${Math.floor(i / size)}:${i % size}`);
          if (!tile) return <div key={i} className="aspect-square bg-obsidian/40" aria-hidden />;
          const state = states[tile.id] ?? EMPTY;
          const glowing = state.complete && onLine.has(`${tile.row}:${tile.col}`);
          const target = targetOf(tile);
          const multi = target > 1;
          return (
            <button
              key={i}
              type="button"
              onClick={() => setOpenId(tile.id)}
              aria-label={`${tile.name}, ${tile.points} points, ${state.complete ? "completed" : multi ? `${state.done} of ${target}` : "not completed"}`}
              // Completed lines glow in a wave: each square starts a little later, from the top-left.
              style={glowing ? { animationDelay: `${(tile.row + tile.col) * 0.15}s` } : undefined}
              className={`relative flex aspect-square flex-col items-center justify-center gap-1 p-1 text-center shadow-[inset_0_0_0_4px] ${
                state.complete
                  ? `bg-gain/25 ${glowing ? "line-glow shadow-brass" : "shadow-gain"}`
                  : "bg-keep shadow-mortar hover:shadow-rune"
              } ${openId === tile.id ? "outline-4 outline-brass" : ""}`}
            >
              {state.complete && (
                <span className="absolute top-1 right-1.5 font-pixel text-pixel text-gain text-shadow-pixel" aria-hidden>
                  ✓
                </span>
              )}
              {tile.icon ? <ItemIcon item={tile.icon} /> : <span className="font-pixel text-pixel-2x text-steel">?</span>}
              <span className="line-clamp-2 font-pixel text-pixel leading-tight text-limestone text-shadow-pixel">{tile.name}</span>
              {multi && !state.complete ? (
                <span className="flex w-4/5 flex-col items-center gap-0.5">
                  <span className="font-pixel text-pixel text-brass text-shadow-pixel">
                    {state.done}/{target}
                  </span>
                  <span className="block h-1.5 w-full bg-obsidian" aria-hidden>
                    <span className="block h-full bg-brass" style={{ width: `${(state.done / target) * 100}%` }} />
                  </span>
                </span>
              ) : (
                <span className="font-pixel text-pixel text-brass text-shadow-pixel">{tile.points} pts</span>
              )}
            </button>
          );
        })}
      </div>

      {/* On wide screens the panel is exactly as tall as the board: it doesn't add height, and scrolls inside. */}
      <div className="lg:relative">
        <div ref={panelRef} className="pixel-box h-fit p-5 lg:absolute lg:inset-x-0 lg:top-0 lg:max-h-full lg:overflow-y-auto">
          {open ? (
            <TileDetails
              key={open.id}
              boardId={boardId}
              tile={open}
              team={team}
              state={states[open.id] ?? EMPTY}
              members={members}
              canEdit={canEdit}
              openBoard={openBoard}
              notStartedYet={notStartedYet}
              onClose={() => setOpenId(null)}
            />
          ) : (
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              {/* Someone throwing darts while nothing is picked. OSRS Wiki animation (Dart_animation.gif),
                  game art © Jagex; resized to WebP, still frame for reduced motion. */}
              <picture>
                <source media="(prefers-reduced-motion: reduce)" srcSet="/sprites/dart-still.png" />
                <img src="/sprites/dart.webp" alt="" width={80} height={150} className="block" />
              </picture>
              <p className="text-steel text-shadow-pixel">Click a tile to see what it needs.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const URL_PATTERN = /https?:\/\/\S+/g;
const linkClass = "text-brass underline hover:text-limestone";

/** Splits a note into its links and the text around them, so links can hang off a label instead of showing raw. */
const splitNote = (note: string) => ({
  links: note.match(URL_PATTERN) ?? [],
  text: note.replace(URL_PATTERN, " ").replace(/\s+/g, " ").trim(),
});

const ExternalLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
    {children}
  </a>
);

const who = (name: string | null, rsn: string | null) =>
  name ? (rsn && rsn !== name ? `${name} (${rsn})` : name) : rsn ?? "A former member";

/** Keeps typed amounts between 1 and what's left; an empty field stays empty while typing. */
const clampAmount = (value: string, remaining: number) => {
  if (value === "") return "";
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 1) return "1";
  return String(Math.min(n, remaining));
};

const inputClass =
  "block w-full border-4 border-black bg-obsidian px-3 py-2 font-pixel text-pixel text-limestone outline-none focus:border-brass";

function TileDetails({
  boardId,
  tile,
  team,
  state,
  members,
  canEdit,
  openBoard,
  notStartedYet,
  onClose,
}: {
  boardId: string;
  tile: ViewTile;
  team: { id: string; name: string } | null;
  state: ViewTileState;
  members: readonly ViewTeamMember[];
  canEdit: boolean;
  /** Anyone can add drops, typing who got it instead of picking a member. */
  openBoard: boolean;
  notStartedYet: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const all = tile.rule === "all";
  const target = targetOf(tile);
  const remaining = Math.max(0, target - state.done);
  // "All" tiles: only the items the team still needs can be added, and one is required.
  const missing = all ? tile.items.filter((i) => !state.obtainedItemIds.includes(i.id)) : tile.items;
  const choices = members.flatMap((m) =>
    m.rsns.length > 0 ? m.rsns.map((rsn) => ({ value: `${m.userId}|${rsn}`, label: who(m.displayName, rsn) })) : [{ value: `${m.userId}|`, label: m.displayName }],
  );
  const [obtained, setObtained] = useState(choices[0]?.value ?? "");
  const [itemId, setItemId] = useState(all || tile.items.length === 1 ? String(missing[0]?.id ?? "") : "");
  const stackOf = (id: string) => tile.itemsPerDrop[Number(id)] ?? 1;
  const [amount, setAmount] = useState(() => (all ? "1" : clampAmount(String(stackOf(itemId)), remaining)));
  const stackedItem = tile.items.find((i) => String(i.id) === itemId && stackOf(itemId) > 1);
  const amountValid = all
    ? missing.some((i) => String(i.id) === itemId)
    : tile.quantity === 1 || (Number(amount) >= 1 && Number(amount) <= remaining);
  const [note, setNote] = useState("");
  const linkValid = hasDiscordMessageLink(note);
  const [name, setName] = useState("");
  const [confirmingUndo, setConfirmingUndo] = useState(false);
  const [undoError, setUndoError] = useState<string | null>(null);

  function run(action: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        after?.();
        router.refresh();
      } else setError(result.error ?? "Something went wrong.");
    });
  }

  function addDrop() {
    if (!team) return;
    const [userId = "", rsn = ""] = obtained.split("|");
    const common = { amount: all ? 1 : Number(amount), itemId: itemId ? Number(itemId) : null, note };
    run(
      () =>
        openBoard
          ? addOpenDropAction(boardId, team.id, tile.id, { ...common, name })
          : addDropAction(boardId, team.id, tile.id, { ...common, obtainedBy: userId, obtainedRsn: rsn || null }),
      () => {
        setNote("");
        setAmount(clampAmount(String(stackOf(itemId)), Math.max(1, remaining - Number(amount))));
        // Move to the next item still needed.
        if (all) setItemId(String(missing.find((i) => String(i.id) !== itemId)?.id ?? ""));
      },
    );
  }

  function undo() {
    if (!team) return;
    setUndoError(null);
    startTransition(async () => {
      const result = await undoLastDropAction(boardId, team.id, tile.id);
      if (result.ok) {
        setConfirmingUndo(false);
        router.refresh();
      } else setUndoError(result.error ?? "Something went wrong.");
    });
  }

  const undoTarget: UndoTarget | null = confirmingUndo && team ? describeUndo(tile, state, team.name) : null;

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-pixel text-pixel text-brass text-shadow-pixel">{tile.name}</h3>
        <button type="button" onClick={onClose} className="font-pixel text-pixel text-steel hover:text-limestone">
          Close
        </button>
      </div>
      <p className="font-pixel text-pixel text-gain text-shadow-pixel">
        {tile.points} points{all ? ` · needs all ${target}` : tile.quantity > 1 ? ` · needs ${tile.quantity}` : ""}
      </p>
      {tile.description && <p className="text-steel text-shadow-pixel">{tile.description}</p>}
      {tile.items.length > 0 && (
        <div>
          <p className="text-steel text-shadow-pixel">
            {all ? "All of these are needed:" : tile.items.length > 1 ? "Any of these counts:" : "Item:"}
          </p>
          <ul className="mt-1 space-y-1">
            {tile.items.map((item) => {
              const have = all && team !== null && (state.complete || state.obtainedItemIds.includes(item.id));
              const drops = state.entries.filter((e) => e.itemId === item.id).reduce((sum, e) => sum + e.items, 0);
              return (
                <li key={item.id} className="flex items-center gap-2">
                  <ItemIcon item={item} />
                  <span className={`font-pixel text-pixel text-shadow-pixel ${have ? "text-gain" : "text-limestone"}`}>
                    {item.name}
                  </span>
                  {drops > 0 && (
                    <span className={`font-pixel text-pixel text-shadow-pixel ${all ? "text-steel" : "ml-auto text-brass"}`}>
                      ×{drops}
                    </span>
                  )}
                  {all && team && (
                    <span className={`ml-auto font-pixel text-pixel text-shadow-pixel ${have ? "text-gain" : "text-steel"}`}>
                      {have ? "✓" : "needed"}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {team && (
        <div className="space-y-3 border-t-4 border-obsidian pt-3">
          {state.complete ? (
            <p className="text-limestone text-shadow-pixel">
              <span className="font-pixel text-pixel text-gain">✓ {team.name}</span> completed it
              {state.completedByName || state.completedRsn ? ` (${who(state.completedByName, state.completedRsn)})` : ""}
              {state.completedAt ? `, ${new Date(state.completedAt).toLocaleString()}` : ""}.
            </p>
          ) : (
            <p className="text-steel text-shadow-pixel">
              {target > 1
                ? `${team.name}: ${state.done}/${target}, ${remaining} to go.`
                : `${team.name} hasn't completed this yet.`}
            </p>
          )}

          {notStartedYet && (
            <p className="bg-rune/20 px-3 py-2 text-limestone text-shadow-pixel">
              The board hasn&apos;t started yet. Drops can be added once it begins.
            </p>
          )}

          {state.entries.length > 0 && (
            <ul className="space-y-1.5">
              {state.entries.map((e) => {
                const { links, text } = splitNote(e.note ?? "");
                const [first, ...more] = links;
                return (
                  <li key={e.id} className="bg-obsidian/60 px-2 py-1.5 text-shadow-pixel">
                    <span className="font-pixel text-pixel text-limestone">{who(e.obtainedByName, e.obtainedRsn)}</span>{" "}
                    <span className="text-steel">
                      got {e.amount > 1 ? `${e.amount}× ` : ""}
                      {first ? <ExternalLink href={first}>{e.itemName ?? "it"}</ExternalLink> : e.itemName ?? "it"} · {e.source === "dink" ? "Dink" : e.source === "open" ? "added on the open board" : `added by ${e.addedByName ?? "an admin"}${e.addedByCaptain ? " (captain)" : ""}`} ·{" "}
                      {new Date(e.addedAt).toLocaleString()}
                    </span>
                    {(text || more.length > 0) && (
                      <span className="block text-steel">
                        {text}
                        {more.map((href, i) => (
                          <span key={href + i}>
                            {text || i > 0 ? " · " : ""}
                            <ExternalLink href={href}>Link {i + 2}</ExternalLink>
                          </span>
                        ))}
                      </span>
                    )}
                    {e.screenshotUrl && e.thumbnailUrl && (
                      <DropScreenshot
                        url={e.screenshotUrl}
                        thumbnailUrl={e.thumbnailUrl}
                        label={`${who(e.obtainedByName, e.obtainedRsn)}: ${e.itemName ?? tile.name}`}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {canEdit && !state.complete && (
            <div className="space-y-2">
              {!openBoard && choices.length === 0 ? (
                <p className="text-steel text-shadow-pixel">Add members to {team.name} first.</p>
              ) : (
                <>
                  <label className="block">
                    <span className="font-pixel text-pixel text-limestone text-shadow-pixel">Who got it</span>
                    {openBoard ? (
                      <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={40}
                        required
                        placeholder="Name or RSN"
                        className={`mt-1 ${inputClass}`}
                      />
                    ) : (
                      <select value={obtained} onChange={(e) => setObtained(e.target.value)} className={`mt-1 ${inputClass}`}>
                        {choices.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </label>
                  {tile.items.length > 1 && (
                    <label className="block">
                      <span className="font-pixel text-pixel text-limestone text-shadow-pixel">Which item</span>
                      <select
                        value={itemId}
                        onChange={(e) => {
                          setItemId(e.target.value);
                          // Items that drop in stacks start at one stack, so a drop isn't added as a single item.
                          if (!all && tile.quantity > 1) setAmount(clampAmount(String(stackOf(e.target.value)), remaining));
                        }}
                        className={`mt-1 ${inputClass}`}
                      >
                        {!all && <option value="">Not specified</option>}
                        {missing.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {!all && tile.quantity > 1 && (
                    <label className="block">
                      <span className="font-pixel text-pixel text-limestone text-shadow-pixel">How many</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={remaining}
                        value={amount}
                        onChange={(e) => setAmount(clampAmount(e.target.value, remaining))}
                        className={`mt-1 ${inputClass}`}
                      />
                      {stackedItem && (
                        <span className="mt-1 block text-limestone text-shadow-pixel">
                          {stackedItem.name} drops {stackOf(itemId)} at a time: enter how many you got ({stackOf(itemId)} per drop).
                        </span>
                      )}
                      <span className="mt-1 block text-steel text-shadow-pixel">
                        {remaining === 1 ? "Only 1 left to complete it." : `1 to ${remaining} (what's left to complete it).`}
                      </span>
                    </label>
                  )}
                  <label className="block">
                    <input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      maxLength={300}
                      aria-label={openBoard ? "Discord link to the screenshot" : "Note"}
                      placeholder={openBoard ? "Discord link to the screenshot" : "Note, e.g. link to the Discord screenshot"}
                      className={`${inputClass} font-body`}
                    />
                    {openBoard && !linkValid && (
                      <span className="mt-1 block text-steel text-shadow-pixel">
                        {note.trim() === "" ? "Required." : "That isn't a Discord message link."} Right-click your
                        screenshot in Discord (on phone, press and hold) and pick Copy Message Link.
                      </span>
                    )}
                  </label>
                  <button
                    type="button"
                    disabled={pending || !amountValid || (openBoard && (name.trim().length === 0 || !linkValid))}
                    onClick={addDrop}
                    className="pixel-btn bg-gain text-obsidian [text-shadow:none] disabled:opacity-60"
                  >
                    {pending
                      ? "Saving..."
                      : all
                        ? remaining === 1
                          ? `Mark complete for ${team.name}`
                          : `Add for ${team.name}`
                        : tile.quantity > 1
                          ? `Add ${amount || 1} for ${team.name}`
                          : `Mark complete for ${team.name}`}
                  </button>
                </>
              )}
            </div>
          )}

          {canEdit && (state.entries.length > 0 || state.complete) && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setUndoError(null);
                setConfirmingUndo(true);
              }}
              className="block font-pixel text-pixel text-steel hover:text-banner"
            >
              {state.entries.length > 0 ? "Undo last drop" : "Undo completion"}
            </button>
          )}
          <UndoDropDialog
            target={undoTarget}
            pending={pending}
            error={undoError}
            onConfirm={undo}
            onCancel={() => setConfirmingUndo(false)}
          />
        </div>
      )}
      {error && <p className="bg-banner/30 px-3 py-2 text-limestone text-shadow-pixel">{error}</p>}
    </div>
  );
}

/** What undoing would remove on this tile, and what it means for the team, for the confirmation. */
function describeUndo(tile: ViewTile, state: ViewTileState, teamName: string): UndoTarget {
  const target = targetOf(tile);
  const last = state.entries.at(-1);
  if (!last) {
    return {
      kind: "completion",
      icon: tile.icon,
      headline: `${teamName} completed ${tile.name}`,
      detail: state.completedAt ? new Date(state.completedAt).toLocaleString() : null,
      outcome: `The tile reopens and ${teamName} loses its ${tile.points} points.`,
      fromDink: false,
      hasScreenshot: false,
    };
  }

  const rest = state.entries.slice(0, -1);
  const doneAfter =
    tile.rule === "all"
      ? new Set(rest.map((e) => e.itemId).filter((id) => tile.items.some((i) => i.id === id))).size
      : Math.min(target, rest.reduce((sum, e) => sum + e.amount, 0));
  const reopens = state.complete && doneAfter < target;
  const progress = target > 1 ? `${teamName} goes back to ${doneAfter}/${target}` : null;
  const outcome = reopens
    ? `${progress ? `${progress}, the` : "The"} tile reopens and ${teamName} loses its ${tile.points} points.`
    : progress
      ? `${progress}.`
      : "The drop is removed.";
  const source = last.source === "dink" ? "Dink" : last.source === "open" ? "Added on the open board" : `Added by ${last.addedByName ?? "an admin"}`;

  return {
    kind: "drop",
    icon: tile.items.find((i) => i.id === last.itemId) ?? tile.icon,
    headline: `${who(last.obtainedByName, last.obtainedRsn)} got ${last.amount > 1 ? `${last.amount}× ` : ""}${last.itemName ?? tile.name}`,
    detail: `${source}, ${new Date(last.addedAt).toLocaleString()}`,
    outcome,
    fromDink: last.source === "dink",
    hasScreenshot: last.screenshotUrl !== null,
  };
}
