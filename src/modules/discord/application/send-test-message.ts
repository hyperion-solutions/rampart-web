import type { DiscordMessenger, PostedMessage } from "../domain/discord-messenger";

export type TestMessageResult =
  | { readonly ok: true; readonly value: PostedMessage }
  | { readonly ok: false; readonly error: string };

/** Admins check the bot works: it posts a short message to a channel. */
export class SendTestMessage {
  /** @param messenger null when the bot isn't set up (no `DISCORD_BOT_TOKEN`). */
  constructor(private readonly messenger: DiscordMessenger | null) {}

  async execute(input: { readonly channelId: string | null; readonly sentBy: string }): Promise<TestMessageResult> {
    if (!this.messenger) {
      return { ok: false, error: "The Discord bot isn't set up. Add DISCORD_BOT_TOKEN in Vercel, then redeploy." };
    }
    if (!input.channelId) {
      return { ok: false, error: "No bingo channel is set. Add its id as bingoChannelId in site.ts." };
    }
    try {
      const posted = await this.messenger.post(input.channelId, {
        content: `Test message from the Rampart website, sent by ${input.sentBy}. The bot can post in this channel.`,
      });
      return { ok: true, value: posted };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Discord didn't accept the message." };
    }
  }
}
