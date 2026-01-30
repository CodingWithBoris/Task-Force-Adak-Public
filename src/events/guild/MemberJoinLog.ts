import { ContainerBuilder, Events, GuildMember, SeparatorBuilder, TextDisplayBuilder } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import { buildInviteUsesMap, findUsedInvite } from "../../utils/inviteUtils";
import { sendModLog } from "../../utils/modLog";
import logger from "../../utils/logger";

function formatTimestamp(date: Date): string {
  return `<t:${Math.floor(date.getTime() / 1000)}:F>`;
}

export default class MemberJoinLog extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.GuildMemberAdd,
      description: "Logs member joins with invite info.",
      once: false,
    });
  }

  public async Execute(member: GuildMember) {
    const client = this.client as CustomClient;
    const guild = member.guild;
    const cachedInvites = client.inviteCache.get(guild.id);

    let inviteInfo = "Unknown (missing permissions or vanity invite)";
    try {
      const invites = await guild.invites.fetch();
      const usedInvite = findUsedInvite(cachedInvites, invites);
      client.inviteCache.set(guild.id, buildInviteUsesMap(invites));

      if (usedInvite) {
        const inviter = usedInvite.inviter ? `<@${usedInvite.inviter.id}>` : "Unknown inviter";
        const url = usedInvite.url ?? `https://discord.gg/${usedInvite.code}`;
        inviteInfo = `Inviter: ${inviter}\nInvite: ${url}`;
      }
    } catch (err) {
      logger.warn("[MemberJoinLog] Could not fetch invites", err);
    }

    const header = new TextDisplayBuilder().setContent("# Member Joined");
    const details = new TextDisplayBuilder().setContent(
      [
        `User: <@${member.id}> (${member.user.tag})`,
        `User ID: ${member.id}`,
        `Account Created: ${formatTimestamp(member.user.createdAt)}`,
        `Joined At: ${formatTimestamp(new Date())}`,
      ].join("\n")
    );
    const inviteBlock = new TextDisplayBuilder().setContent(`## Invite\n${inviteInfo}`);

    const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);
    const container = new ContainerBuilder()
      .addTextDisplayComponents(header)
      .addSeparatorComponents(divider)
      .addTextDisplayComponents(details)
      .addSeparatorComponents(divider)
      .addTextDisplayComponents(inviteBlock);

    await sendModLog(client, "joinLeaveLog", { components: [container] });
  }
}
