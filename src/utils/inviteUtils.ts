/**
 * @file src/utils/inviteUtils.ts
 * @description Provides reusable invite utils utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { Collection, Invite } from "discord.js";

export type InviteUsesMap = Map<string, number>;

/**
 * @description Builds invite uses map for shared utility behavior.
 * @param invites - Input invites required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildInviteUsesMap(invites: Collection<string, Invite>): InviteUsesMap {
  const map: InviteUsesMap = new Map();
  invites.forEach((invite) => {
    map.set(invite.code, invite.uses ?? 0);
  });
  return map;
}

/**
 * @description Handles used invite for shared utility behavior.
 * @param cached - Input cached required to run this routine.
 * @param invites - Input invites required to run this routine.
 * @returns Returns the computed result for this routine.
 */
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
