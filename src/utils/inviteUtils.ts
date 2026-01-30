import { Collection, Invite } from "discord.js";

export type InviteUsesMap = Map<string, number>;

export function buildInviteUsesMap(invites: Collection<string, Invite>): InviteUsesMap {
  const map: InviteUsesMap = new Map();
  invites.forEach((invite) => {
    map.set(invite.code, invite.uses ?? 0);
  });
  return map;
}

export function findUsedInvite(
  cached: InviteUsesMap | undefined,
  invites: Collection<string, Invite>
): Invite | null {
  if (!cached) return null;

  let used = invites.find((invite) => {
    const previous = cached.get(invite.code) ?? 0;
    const current = invite.uses ?? 0;
    return current > previous;
  });

  if (!used) {
    used = invites.find((invite) => {
      const previous = cached.get(invite.code);
      const current = invite.uses ?? 0;
      return previous === undefined && current > 0;
    });
  }

  return used ?? null;
}
