/** An image attached to a Discord message, e.g. a drop screenshot. */
export interface DiscordImage {
  readonly fileName: string;
  readonly contentType: string;
  readonly data: Uint8Array;
}

export interface DiscordMessage {
  /** Plain text, up to 2,000 characters. Mentions in it never ping anyone. */
  readonly content: string;
  readonly image?: DiscordImage;
}

/** Where a message landed. Message links built from these never expire. */
export interface PostedMessage {
  readonly guildId: string | null;
  readonly channelId: string;
  readonly messageId: string;
}

/**
 * Port: posts messages as the bot. Takes the channel on every call and never assumes one Discord
 * server, so the same bot can serve many clans (docs/decisions/0008-platform-for-many-clans.md).
 */
export interface DiscordMessenger {
  post(channelId: string, message: DiscordMessage): Promise<PostedMessage>;
}

/** A link that opens the message in Discord. */
export function messageUrl(m: PostedMessage): string {
  return `https://discord.com/channels/${m.guildId ?? "@me"}/${m.channelId}/${m.messageId}`;
}
