/**
 * @file src/events/client/auto prefix.ts
 * @description Handles the auto prefix event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, GuildMember } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

export default class GuildMemberUpdateEvent extends Event {
    /**
 * @description Initializes GuildMemberUpdateEvent with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.GuildMemberUpdate,
      description: "Auto-updates member nicknames based on rank role changes",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param oldMember - Input old member required to execute the routine.
 * @param newMember - Input new member required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(oldMember: GuildMember, newMember: GuildMember) {
    const prefixRegex = /^(?:\[[^\]]+\]\s*|[^|]+\s*\|\s*)/;
    const factionPostfixes = this.client.config.alliedFactionPostfixes ?? {};
    const postfixValues = Object.values(factionPostfixes);

        /**
 * @description Handles postfix for event handling.
 * @param name - Input name required to run this routine.
 * @returns Returns the computed result for this routine.
 */
const stripPostfix = (name: string) => {
      for (const postfix of postfixValues) {
        const escaped = postfix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(`\\s*\\|\\s*${escaped}\\s*$`);
        if (regex.test(name)) return name.replace(regex, "");
      }
      return name;
    };

    // Only proceed if roles haven't changed
    if (
      oldMember.roles.cache.size === newMember.roles.cache.size &&
      oldMember.roles.cache.every(r => newMember.roles.cache.has(r.id))
    ) {
      return;
    }

    // Fetch rank configuration
    const rankOrder = this.client.config.rankOrder ?? this.client.config.RankOrder ?? [];
    const rankRoles = this.client.config.rankRoles ?? this.client.config.RankSystem ?? {};

    // Identify the member's rank roles
    const memberRanks = rankOrder.filter(rank => {
      const roleId = rankRoles[rank];
      return roleId && newMember.roles.cache.has(roleId);
    });

    if (!memberRanks.length) {
      // No rank roles: optionally strip any existing prefix
      const currentName = newMember.nickname ?? newMember.user.username;
      const stripped = stripPostfix(currentName.replace(prefixRegex, "")).trim();
      if (currentName !== stripped) {
        try {
          await newMember.setNickname(stripped, "Removed outdated rank prefix");
        } catch (e) {
          logger.error(`Failed to strip prefix for ${newMember.id}`, e);
        }
      }
      return;
    }

    // Highest-priority rank (first in config list)
    const highestRank = memberRanks[0];

    // Strip any existing prefix ([OLD] or OLD | ) to get base name
    const current = newMember.nickname ?? newMember.user.username;
    const base = stripPostfix(current.replace(prefixRegex, "")).trim();

    const factionPostfix = Object.entries(factionPostfixes).find(([roleId]) =>
      newMember.roles.cache.has(roleId)
    )?.[1];

    // Desired new display
    const postfix = factionPostfix ? ` | ${factionPostfix}` : "";
    const desiredNick = `${highestRank} | ${base}${postfix}`;
    if (current === desiredNick) return;

    try {
      await newMember.setNickname(desiredNick, "Auto-updated rank prefix");
    } catch (err) {
      logger.error(`Failed to update nickname for ${newMember.id}`, err);
    }
  }
}
