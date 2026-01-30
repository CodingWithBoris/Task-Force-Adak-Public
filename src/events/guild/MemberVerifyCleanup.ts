import { Events, GuildMember } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

export default class MemberVerifyCleanup extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.GuildMemberUpdate,
      description: "Removes unverified role after verified role is granted.",
      once: false,
    });
  }

  public async Execute(oldMember: GuildMember, newMember: GuildMember) {
    const client = this.client as CustomClient;
    const verifiedRoleId = client.config.VerifiedRoleId;
    const unverifiedRoleId = client.config.UnverifiedRoleId;

    if (!verifiedRoleId || !unverifiedRoleId) return;
    if (oldMember.guild.id !== client.config.guildId) return;

    const hadVerified = oldMember.roles.cache.has(verifiedRoleId);
    const hasVerified = newMember.roles.cache.has(verifiedRoleId);
    const hasUnverified = newMember.roles.cache.has(unverifiedRoleId);

    if (!hasVerified || !hasUnverified) return;
    if (hadVerified && !hasUnverified) return;

    try {
      await newMember.roles.remove(unverifiedRoleId, "Verified role detected");
    } catch (err) {
      logger.warn(`[MemberVerifyCleanup] Failed to remove unverified from ${newMember.id}`, err);
    }
  }
}
