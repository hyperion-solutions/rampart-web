import "server-only";

const DISCORD_API = "https://discord.com/api/v10";
/** Retries after a 429 before giving up. */
const MAX_RETRIES = 2;
/** Longer waits than this fail instead: a Vercel function shouldn't sit idle. */
const MAX_WAIT_SECONDS = 10;

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * Discord REST API as the bot (no gateway connection). Handles rate limits by waiting for
 * `retry_after` and trying again, and turns other failures into errors that say what to fix.
 */
export class DiscordRestClient {
  /** @param siteUrl goes in the User-Agent, which Discord requires for bots. */
  constructor(
    private readonly botToken: string,
    private readonly siteUrl: string,
  ) {}

  async request<T>(method: Method, path: string, body?: object | FormData): Promise<T> {
    const isForm = body instanceof FormData;
    const headers: Record<string, string> = {
      Authorization: `Bot ${this.botToken}`,
      "User-Agent": `DiscordBot (${this.siteUrl}, 1)`,
    };
    if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";

    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`${DISCORD_API}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        cache: "no-store",
      });

      if (res.status === 429 && attempt < MAX_RETRIES) {
        const { retry_after } = (await res.json().catch(() => ({}))) as { retry_after?: number };
        const wait = retry_after ?? 1;
        if (wait <= MAX_WAIT_SECONDS) {
          await new Promise((resolve) => setTimeout(resolve, wait * 1000));
          continue;
        }
      }
      if (!res.ok) throw new Error(describeFailure(res.status, method, path, await res.text()));
      return (res.status === 204 ? undefined : await res.json()) as T;
    }
  }
}

function describeFailure(status: number, method: Method, path: string, body: string): string {
  let detail = "";
  try {
    detail = (JSON.parse(body) as { message?: string }).message ?? "";
  } catch {
    // Not JSON: keep the status only.
  }
  const what = `Discord ${method} ${path} failed (${status}${detail ? `: ${detail}` : ""}).`;
  switch (status) {
    case 401:
      return `${what} The bot token is wrong or was reset: update DISCORD_BOT_TOKEN.`;
    case 403:
      return `${what} The bot is missing a permission there: check its role and the channel's permissions.`;
    case 404:
      return `${what} The channel doesn't exist or the bot isn't in that server.`;
    case 429:
      return `${what} Discord is rate limiting the bot: try again in a minute.`;
    default:
      return what;
  }
}
