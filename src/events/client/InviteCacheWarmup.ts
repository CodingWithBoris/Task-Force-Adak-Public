import { Events, Guild } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import { buildInviteUsesMap } from "../../utils/inviteUtils";

export default class InviteCacheWarmup extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "Warm up invite cache for join/leave logging.",
      once: true,
    });
  }

  public async Execute() {
    const client = this.client as CustomClient;
    const guilds = client.guilds.cache.values();

    for (const guild of guilds) {
      await this.refreshGuildInvites(guild, client);
    }
  }

  private async refreshGuildInvites(guild: Guild, client: CustomClient) {
    try {
      const invites = await guild.invites.fetch();
      client.inviteCache.set(guild.id, buildInviteUsesMap(invites));
      logger.info(`[InviteCacheWarmup] Cached ${invites.size} invites for ${guild.id}.`);
    } catch (err) {
      logger.warn(`[InviteCacheWarmup] Unable to fetch invites for ${guild.id}.`, err);
    }
  }
}
