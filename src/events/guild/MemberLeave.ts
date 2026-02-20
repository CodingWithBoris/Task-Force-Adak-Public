/**
 * @file src/events/guild/MemberLeave.ts
 * @description Handles the member leave event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { ContainerBuilder, Events, GuildMember, SeparatorBuilder, TextDisplayBuilder } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import RosterEntryModel from "../../base/schemas/RosterEntry";
import logger from "../../utils/logger";
import { sendModLog } from "../../utils/modLog";

export default class MemberLeaveEvent extends Event {
    /**
 * @description Initializes MemberLeaveEvent with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.GuildMemberRemove,
      description: "Mark roster entry as Left when a member leaves the guild",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param member - Input member required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(member: GuildMember) {
    const client = this.client as CustomClient;
    const goodbyeChannelId = client.config.goodbyeChannelId;

    if (goodbyeChannelId) {
      try {
        const channel = await member.guild.channels.fetch(goodbyeChannelId);
        if (channel?.isTextBased()) {
          const displayName = member.user?.id ?? member.id;
          await channel.send(`👋 <@${displayName}> has left the server.`);
        }
      } catch (err) {
        logger.error("[MemberLeave] Failed to send goodbye message", err);
      }
    }

    try {
      const header = new TextDisplayBuilder().setContent("# Member Left");
      const details = new TextDisplayBuilder().setContent(
        [
          `User: <@${member.id}> (${member.user.tag})`,
          `User ID: ${member.id}`,
          `Left At: <t:${Math.floor(Date.now() / 1000)}:F>`,
        ].join("\n")
      );

      const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);
      const container = new ContainerBuilder()
        .addTextDisplayComponents(header)
        .addSeparatorComponents(divider)
        .addTextDisplayComponents(details);

      await sendModLog(client, "joinLeaveLog", { components: [container] });
    } catch (err) {
      logger.error("[MemberLeave] Failed to log leave", err);
    }

    try {
      const entry = await RosterEntryModel.findOne({ discordId: member.id });
      if (!entry) return;

      entry.role = "Left";
      await entry.save();
    } catch (err) {
      logger.error(`[MemberLeave] Failed to mark ${member.id} as Left`, err);
    }
  }
}
