import "server-only";
import type { DiscordMessage, DiscordMessenger, PostedMessage } from "../domain/discord-messenger";
import type { DiscordRestClient } from "./discord-rest-client";

interface DiscordMessageResponse {
  id: string;
  channel_id: string;
  guild_id?: string;
}

interface DiscordChannelResponse {
  guild_id?: string;
}

/** Adapter: posts messages through Discord's REST API. Images go as multipart attachments. */
export class DiscordBotMessenger implements DiscordMessenger {
  constructor(private readonly client: DiscordRestClient) {}

  async post(channelId: string, message: DiscordMessage): Promise<PostedMessage> {
    // Never ping anyone, whatever the text contains.
    const payload = { content: message.content, allowed_mentions: { parse: [] } };
    let body: object | FormData = payload;
    if (message.image) {
      const { fileName, contentType, data } = message.image;
      const form = new FormData();
      form.append("payload_json", JSON.stringify({ ...payload, attachments: [{ id: 0, filename: fileName }] }));
      form.append("files[0]", new Blob([new Uint8Array(data)], { type: contentType }), fileName);
      body = form;
    }

    const sent = await this.client.request<DiscordMessageResponse>("POST", `/channels/${channelId}/messages`, body);
    // Message responses don't always include the server; the channel does.
    const guildId =
      sent.guild_id ?? (await this.client.request<DiscordChannelResponse>("GET", `/channels/${sent.channel_id}`)).guild_id ?? null;
    return { guildId, channelId: sent.channel_id, messageId: sent.id };
  }
}
