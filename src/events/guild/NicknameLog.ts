import {
  AuditLogEvent,
  ContainerBuilder,
  Events,
  GuildMember,
  SeparatorBuilder,
  TextDisplayBuilder,
} from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import { sendModLog } from "../../utils/modLog";

function formatTimestamp(ms: number): string {
  return `<t:${Math.floor(ms / 1000)}:F>`;
}

export default class NicknameLog extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.GuildMemberUpdate,
      description: "Logs nickname changes.",
      once: false,
    });
  }

  public async Execute(oldMember: GuildMember, newMember: GuildMember) {
    if (oldMember.nickname === newMember.nickname) {
      return;
    }

    const client = this.client as CustomClient;
    const oldNick = oldMember.nickname ?? oldMember.user.username;
    const newNick = newMember.nickname ?? newMember.user.username;

    let executorLine = "Changed By: Unknown";
    try {
      const logs = await newMember.guild.fetchAuditLogs({
        type: AuditLogEvent.MemberUpdate,
        limit: 5,
      });
      const entry = logs.entries.find((log) => {
        if (!log.target || log.target.id !== newMember.id) return false;
        const hasNickChange = log.changes?.some((change) => change.key === "nick");
        if (!hasNickChange) return false;
        const ageMs = Date.now() - log.createdTimestamp;
        return ageMs < 15_000;
      });
      if (entry?.executor) {
        executorLine = `Changed By: ${entry.executor.tag} (${entry.executor.id})`;
      }
    } catch {
      // ignore audit log failures
    }

    const header = new TextDisplayBuilder().setContent("# Nickname Changed");
    const details = new TextDisplayBuilder().setContent(
      [
        `User: ${newMember.user.tag} (${newMember.id})`,
        `Old Nickname: ${oldNick}`,
        `New Nickname: ${newNick}`,
        executorLine,
        `At: ${formatTimestamp(Date.now())}`,
      ].join("\n")
    );

    const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);
    const container = new ContainerBuilder()
      .addTextDisplayComponents(header)
      .addSeparatorComponents(divider)
      .addTextDisplayComponents(details);

    await sendModLog(client, "nicknameLog", { components: [container] });
  }
}
