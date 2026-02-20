/**
 * @file src/commands/database/promotions/multi.demote.ts
 * @description Implements the multi demote command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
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

export default class MultiDemoteCommand extends SubCommand {
    /**
 * @description Initializes MultiDemoteCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "multi.demote" });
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

    const raw = interaction.options.getString("users", true);
    const chosenPrev = interaction.options.getString("previous_rank") ?? undefined;
    const notes = interaction.options.getString("notes") ?? "";
    const skipCooldown = interaction.options.getBoolean("skip_cooldown") ?? false;
    const guild = interaction.guild!;

    // Parse comma-separated IDs or mentions
    const ids = raw
      .split(/\s*,\s*/)
      .map(s => s.replace(/^<@!?(\d+)>$/, "$1"))
      .filter(Boolean);

    const svc = new PromotionService(this.client as CustomClient);

    type DemoteResult = {
      memberTag: string;
      previous: string;
      next: string;
      error?: string;
    };
    const results: DemoteResult[] = [];

    for (const id of ids) {
      let member: GuildMember;
      try {
        member = await guild.members.fetch(id);
      } catch {
        results.push({
          memberTag: `<@!${id}>`,
          previous: "",
          next: "",
          error: "Member not found",
        });
        continue;
      }

      // Block if actively locked AND not skipping cooldown
      const entry = await RosterEntryModel.findOne({ discordId: member.id });
      if (
        entry?.promoLockedUntil &&
        entry.promoLockedUntil > new Date() &&
        !skipCooldown
      ) {
        results.push({
          memberTag: member.user.tag,
          previous: "",
          next: "",
          error: `Locked until ${entry.promoLockedUntil.toISOString().slice(0,10)}`,
        });
        continue;
      }

      // Perform demotion
      try {
        const { previous, next } = await svc.demoteSingle(
          member,
          chosenPrev,
          notes
        );
        results.push({ memberTag: member.user.tag, previous, next });
      } catch (err: any) {
        results.push({
          memberTag: member.user.tag,
          previous: "",
          next: "",
          error: err.message,
        });
      }
    }

    // Group successes by previous=>next
    const groups = new Map<string, { previous: string; next: string; names: string[] }>();
    for (const r of results.filter(r => !r.error)) {
      const key = `${r.previous}=>${r.next}`;
      if (!groups.has(key)) {
        groups.set(key, { previous: r.previous, next: r.next, names: [] });
      }
      groups.get(key)!.names.push(r.memberTag);
    }

    // Build summary lines
    const lines: string[] = [];
    for (const { previous, next, names } of groups.values()) {
      lines.push(
        `Name: ${names.join(" ")}\n` +
        `Rank: ${previous} => ${next}`
      );
    }
    // Failures
    for (const r of results.filter(r => r.error)) {
      lines.push(`❌ ${r.memberTag}: ${r.error}`);
    }
    // Shared notes
    if (notes) {
      lines.push(`\nReason: ${notes}`);
    }

    // Reply as a code block for easy copy-paste
    await interaction.reply({
      content: `\`\`\`\n${lines.join("\n\n")}\n\`\`\``,
      ephemeral: true,
    });
  }
}
