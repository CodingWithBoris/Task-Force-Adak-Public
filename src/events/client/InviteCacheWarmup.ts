/**
 * @file src/events/client/InviteCacheWarmup.ts
 * @description Handles the invite cache warmup event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Guild } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import { buildInviteUsesMap } from "../../utils/inviteUtils";

export default class InviteCacheWarmup extends Event {
    /**
 * @description Initializes InviteCacheWarmup with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "Warm up invite cache for join/leave logging.",
      once: true,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @returns Resolves when the routine has finished.
 */
public async Execute() {
    const client = this.client as CustomClient;
    const guilds = client.guilds.cache.values();

    for (const guild of guilds) {
      await this.refreshGuildInvites(guild, client);
    }
  }

    /**
 * @description Handles guild invites for event handling.
 * @param guild - Input guild required to run this routine.
 * @param client - Input client required to run this routine.
 * @returns Resolves when the routine has finished.
 */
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
