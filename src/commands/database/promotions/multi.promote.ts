/**
 * @file src/commands/database/promotions/multi.promote.ts
 * @description Implements the multi promote command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ChatInputCommandInteraction,
  CacheType,
  GuildMember,
} from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import PromotionService from "../../../base/services/promoteservice";
import RosterEntryModel from "../../../base/schemas/RosterEntry";

export default class MultiPromoteCommand extends SubCommand {
    /**
 * @description Initializes MultiPromoteCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "multi.promote" });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>) {
    if (!interaction.guild) {
      return interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
    }

    const member = interaction.guild.members.cache.get(
      interaction.user.id
    ) as GuildMember;
    if (!member) {
      return interaction.reply({
        content: "Could not retrieve your member data.",
        ephemeral: true,
      });
    }

    // Defer the reply to allow extra processing time
    await interaction.deferReply({ ephemeral: true });

    // Retrieve options
    const raw = interaction.options.getString("users", true);
    const chosenNext =
      interaction.options.getString("next_rank") ?? undefined;
    const notes = interaction.options.getString("notes") ?? "";
    const skipCooldown =
      interaction.options.getBoolean("skip_cooldown") ?? false;
    const guild = interaction.guild!;

    // Parse user IDs or mentions
    const ids = raw
      .split(/\s*,\s*/)
      .map((s) => s.replace(/^<@!?(\d+)>$/, "$1"))
      .filter(Boolean);

    const svc = new PromotionService(this.client as CustomClient);

    type PromoResult = {
      memberTag: string;
      previous: string;
      next: string;
      error?: string;
    };

    const results: PromoResult[] = [];

    for (const id of ids) {
      let target: GuildMember;
      try {
        target = await guild.members.fetch(id);
      } catch {
        results.push({
          memberTag: `<@!${id}>`,
          previous: "",
          next: "",
          error: "Member not found",
        });
        continue;
      }

      // Block if actively locked
      const entry = await RosterEntryModel.findOne({
        discordId: target.id,
      });
      if (entry?.promoLockedUntil && entry.promoLockedUntil > new Date()) {
        results.push({
          memberTag: target.user.tag,
          previous: "",
          next: "",
          error: `Locked until ${entry.promoLockedUntil
            .toISOString()
            .slice(0, 10)}`,
        });
        continue;
      }

      // Attempt promotion (bypass 7-day if skipCooldown=true)
      try {
        const { previous, next } = await svc.promoteSingle(
          target,
          undefined,
          notes,
          chosenNext,
          skipCooldown
        );
        results.push({ memberTag: target.user.tag, previous, next });
      } catch (err: any) {
        results.push({
          memberTag: target.user.tag,
          previous: "",
          next: "",
          error: err.message,
        });
      }
    }

    // Group & format as code block
    const groups = new Map<
      string,
      { previous: string; next: string; names: string[] }
    >();
    for (const r of results.filter((r) => !r.error)) {
      const key = `${r.previous}=>${r.next}`;
      if (!groups.has(key)) {
        groups.set(key, {
          previous: r.previous,
          next: r.next,
          names: [],
        });
      }
      groups.get(key)!.names.push(r.memberTag);
    }

    const lines: string[] = [];
    for (const { previous, next, names } of groups.values()) {
      lines.push(
        `Name: ${names.join(" ")}\nRank: ${previous} => ${next}`
      );
    }
    for (const r of results.filter((r) => r.error)) {
      lines.push(`❌ ${r.memberTag}: ${r.error}`);
    }
    if (notes) lines.push(`\nReason: ${notes}`);

    // Send the final grouped results
    await interaction.editReply({
      content: "```" + lines.join("\n\n") + "```",
    });
  }
}
