/**
 * A link to a Discord message (right-click the screenshot → Copy Message Link). Image links
 * (cdn.discordapp.com) expire after a day, so they don't count.
 */
const DISCORD_MESSAGE_LINK = /https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/channels\/(?:\d+|@me)\/\d+\/\d+/;

/** True when the note holds a Discord message link: required for drops on open boards. */
export const hasDiscordMessageLink = (note: string | null | undefined): boolean => DISCORD_MESSAGE_LINK.test(note ?? "");

export const MISSING_SCREENSHOT_LINK =
  "Paste the Discord link to your screenshot: right-click it (on phone, press and hold) and pick Copy Message Link.";
