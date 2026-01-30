// src/services/PromotionService.ts
import { GuildMember } from "discord.js";
import RosterEntryModel, { IRosterEntry } from "../schemas/RosterEntry";
import CustomClient from "../classes/CustomClient";
import IConfig from "../interfaces/IConfig";
import { canonicalizeRank, storageKeyForRank } from "../../utils/ranks";

export default class PromotionService {
  private config: IConfig;

  constructor(private client: CustomClient) {
    this.config = client.config;
  }

  private getRankRoleId(rank: string): string | undefined {
    return this.config.rankRoles?.[rank] ?? this.config.RankSystem?.[rank];
  }

  /**
   * Promote a single member by one step using promotionPaths.
   *
   * @param skipCooldown if true, ignores the “Less than 7 days” rule
   * @param force if true, bypasses lock/eligibility checks
   */
  public async promoteSingle(
    member: GuildMember,
    department?: string,
    notes?: string,
    chosenNext?: string,
    skipCooldown = false,
    force = false
  ): Promise<{ previous: string; next: string }> {
    // 1) Load entry
    const entry = await RosterEntryModel.findOne({ discordId: member.id });
    if (!entry) throw new Error("Roster entry not found.");

    const currentRank = canonicalizeRank(entry.rank);

    // 2) Check eligibility via virtual
    const eligibility = (entry as any).promotionEligibility as string;
    // Always block if fully locked until a future date:
    if (!force && eligibility.startsWith("No")) {
      throw new Error(`Cannot promote ${member.user.tag}: ${eligibility}`);
    }
    // Block “Less than 7 days” unless skipCooldown===true
    if (!force && !skipCooldown && eligibility.startsWith("Less than")) {
      throw new Error(`Cannot promote ${member.user.tag}: ${eligibility}`);
    }

    // 3) Determine nextRank
    const nextRanks = this.config.promotionPaths?.[currentRank] || [];
    const normalizedNextRanks = nextRanks.map((r) => canonicalizeRank(r));
    if (normalizedNextRanks.length === 0) {
      throw new Error(`No further promotions defined for rank '${entry.rank}'.`);
    }
    let nextRank: string;
    if (normalizedNextRanks.length === 1) {
      nextRank = normalizedNextRanks[0];
    } else {
      const chosenCanonical = chosenNext ? canonicalizeRank(chosenNext) : undefined;
      if (!chosenNext) {
        throw new Error(
          `Multiple promotion paths from '${entry.rank}': ${nextRanks.join(
            ", "
          )}. Please specify one using the next_rank option.`
        );
      }
      if (!chosenCanonical || !normalizedNextRanks.includes(chosenCanonical)) {
        throw new Error(
          `'${chosenNext}' is not a valid next rank from '${entry.rank}'.`
        );
      }
      nextRank = chosenCanonical;
    }

    // 4) Apply the promotion
    const previousRank = currentRank;
    entry.rank = nextRank;
    const promoKey = storageKeyForRank(nextRank) || nextRank;
    entry.promotionDates.set(promoKey, new Date());
    if (notes) entry.promotionNotes = notes;

    // 5) Save to database
    await entry.save();

    // 6) Swap Discord roles
    const guild = await this.client.guilds.fetch(this.config.guildId);
    const guildMember = await guild.members.fetch(member.id);
    const prevRoleId = this.getRankRoleId(previousRank);
    const nextRoleId = this.getRankRoleId(nextRank);
    if (prevRoleId) await guildMember.roles.remove(prevRoleId);
    if (nextRoleId) await guildMember.roles.add(nextRoleId);

    return { previous: previousRank, next: nextRank };
  }

  /**
   * Demote a single member by one step (inverse of promotion).
   * No cooldown enforcement here.
   */
  public async demoteSingle(
    member: GuildMember,
    chosenPrevious?: string,
    notes?: string
  ): Promise<{ previous: string; next: string }> {
    // 1) Load entry
    const entry = await RosterEntryModel.findOne({ discordId: member.id });
    if (!entry) throw new Error("Roster entry not found.");

    // 2) Build inverse paths
    const currentRank = canonicalizeRank(entry.rank);
    const possible = Object.entries(this.config.promotionPaths || {})
      .filter(([, tos]) => tos.map((r) => canonicalizeRank(r)).includes(currentRank))
      .map(([from]) => canonicalizeRank(from));
    if (possible.length === 0) {
      throw new Error(`No demotion path defined for rank '${currentRank}'.`);
    }
    let nextRank: string;
    if (possible.length === 1) {
      nextRank = possible[0];
    } else {
      const chosenCanonical = chosenPrevious ? canonicalizeRank(chosenPrevious) : undefined;
      if (!chosenPrevious) {
        throw new Error(
          `Multiple demotion paths from '${currentRank}': ${possible.join(
            ", "
          )}. Please specify one using the next_rank option.`
        );
      }
      if (!chosenCanonical || !possible.includes(chosenCanonical)) {
        throw new Error(
          `'${chosenPrevious}' is not a valid previous rank for demoting '${currentRank}'.`
        );
      }
      nextRank = chosenCanonical;
    }

    // 3) Apply demotion
    const previousRank = currentRank;
    entry.rank = nextRank;
    const promoKey = storageKeyForRank(nextRank) || nextRank;
    entry.promotionDates.set(promoKey, new Date());
    if (notes) entry.promotionNotes = notes;
    await entry.save();

    // 4) Swap Discord roles
    const guild = await this.client.guilds.fetch(this.config.guildId);
    const guildMember = await guild.members.fetch(member.id);
    const prevRoleId = this.getRankRoleId(previousRank);
    const nextRoleId = this.getRankRoleId(nextRank);
    if (prevRoleId) await guildMember.roles.remove(prevRoleId);
    if (nextRoleId) await guildMember.roles.add(nextRoleId);

    return { previous: previousRank, next: nextRank };
  }
}
