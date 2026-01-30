import { GuildMember } from "discord.js";
import IConfig from "../base/interfaces/IConfig";

function addRoleId(set: Set<string>, roleId?: string | null) {
  if (roleId && typeof roleId === "string") set.add(roleId);
}

export function getEventLogRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();
  const subDepts = config.subDepartments?.["Department of Entertainment"];
  if (subDepts) {
    addRoleId(ids, subDepts["Sub-Department of Lore/Operations"]);
    addRoleId(ids, subDepts["Sub-Department of Off-Duty Entertainment"]);
  }
  return [...ids];
}

export function canUseEventLogs(member: GuildMember, config: IConfig): boolean {
  const roleIds = getEventLogRoleIds(config);
  if (!roleIds.length) return false;
  return member.roles.cache.some((role) => roleIds.includes(role.id));
}
