"use client";

import { useActionState } from "react";
import { type DiscordTestState, sendDiscordTestAction } from "../actions";

/** Checks the Discord bot can post to the bingo channel. */
export function DiscordTest() {
  const [state, action, pending] = useActionState<DiscordTestState>(sendDiscordTestAction, null);
  return (
    <form action={action} className="pixel-box space-y-3 p-5">
      <p className="text-steel text-shadow-pixel">
        The bot posts counted drops to the bingo channel. Send a test message to check it can.
      </p>
      <button type="submit" disabled={pending} className="pixel-btn bg-rune text-white disabled:opacity-60">
        {pending ? "Sending..." : "Send test message"}
      </button>
      <div aria-live="polite">
        {state?.ok && (
          <p className="bg-gain/20 px-3 py-2 text-limestone text-shadow-pixel">
            Sent.{" "}
            <a href={state.messageUrl} target="_blank" rel="noreferrer" className="font-pixel text-pixel text-lightning hover:text-limestone">
              Open it in Discord
            </a>
          </p>
        )}
        {state && !state.ok && <p className="bg-banner/30 px-3 py-2 text-limestone text-shadow-pixel">{state.error}</p>}
      </div>
    </form>
  );
}
