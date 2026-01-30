import {
  ApplicationCommandOptionType,
  CacheType,
  ChatInputCommandInteraction,
  EmbedBuilder,
  User,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import GuildStatsModel from "../../base/schemas/GuildStats";
import UserStatsModel from "../../base/schemas/UserStats";
import StatisticsService, { StatsMode, StatsTimeframe } from "../../base/services/StatisticsService";

type StatCounts = {
  daily: number;
  weekly: number;
  monthly: number;
  alltime: number;
};
type EventLogCounts = StatCounts;

function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${secs}s`;
  if (minutes > 0) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

function formatAverageDuration(value: number): string {
  return formatDuration(Math.round(value));
}

function buildCountLines(counts: StatCounts, formatter: (value: number) => string): string {
  return [
    `Daily: ${formatter(counts.daily)}`,
    `Weekly: ${formatter(counts.weekly)}`,
    `Monthly: ${formatter(counts.monthly)}`,
    `All-time: ${formatter(counts.alltime)}`,
  ].join("\n");
}

function buildAverageLines(counts: StatCounts, formatter: (value: number) => string): string {
  return [
    `Avg/day (today): ${formatter(counts.daily)}`,
    `Avg/day (week): ${formatter(counts.weekly)}`,
    `Avg/day (month): ${formatter(counts.monthly)}`,
    `Avg/day (all-time): ${formatter(counts.alltime)}`,
  ].join("\n");
}

function buildEventParticipantAverageLines(counts: StatCounts): string {
  return [
    `Avg/event (day): ${formatAverage(counts.daily)}`,
    `Avg/event (week): ${formatAverage(counts.weekly)}`,
    `Avg/event (month): ${formatAverage(counts.monthly)}`,
    `Avg/event (all-time): ${formatAverage(counts.alltime)}`,
  ].join("\n");
}

function getMessageCounts(doc: any, dayKey: string, weekKey: string, monthKey: string): StatCounts {
  return {
    daily: doc && doc.messageDayKey === dayKey ? doc.messageDaily ?? 0 : 0,
    weekly: doc && doc.messageWeekKey === weekKey ? doc.messageWeekly ?? 0 : 0,
    monthly: doc && doc.messageMonthKey === monthKey ? doc.messageMonthly ?? 0 : 0,
    alltime: doc?.messageAllTime ?? 0,
  };
}

function getVoiceCounts(doc: any, dayKey: string, weekKey: string, monthKey: string): StatCounts {
  return {
    daily: doc && doc.voiceDayKey === dayKey ? doc.voiceSecondsDaily ?? 0 : 0,
    weekly: doc && doc.voiceWeekKey === weekKey ? doc.voiceSecondsWeekly ?? 0 : 0,
    monthly: doc && doc.voiceMonthKey === monthKey ? doc.voiceSecondsMonthly ?? 0 : 0,
    alltime: doc?.voiceSecondsAllTime ?? 0,
  };
}

function getEventCounts(doc: any, dayKey: string, weekKey: string, monthKey: string): StatCounts {
  return {
    daily: doc && doc.eventDayKey === dayKey ? doc.eventDaily ?? 0 : 0,
    weekly: doc && doc.eventWeekKey === weekKey ? doc.eventWeekly ?? 0 : 0,
    monthly: doc && doc.eventMonthKey === monthKey ? doc.eventMonthly ?? 0 : 0,
    alltime: doc?.eventAllTime ?? 0,
  };
}

function getEventLogCounts(doc: any, dayKey: string, weekKey: string, monthKey: string): EventLogCounts {
  return {
    daily: doc && doc.eventLogDayKey === dayKey ? doc.eventLogDaily ?? 0 : 0,
    weekly: doc && doc.eventLogWeekKey === weekKey ? doc.eventLogWeekly ?? 0 : 0,
    monthly: doc && doc.eventLogMonthKey === monthKey ? doc.eventLogMonthly ?? 0 : 0,
    alltime: doc?.eventLogAllTime ?? 0,
  };
}

function sortFieldFor(mode: "messages" | "voice" | "events", timeframe: StatsTimeframe): string {
  if (mode === "messages") {
    if (timeframe === "daily") return "messageDaily";
    if (timeframe === "weekly") return "messageWeekly";
    if (timeframe === "monthly") return "messageMonthly";
    return "messageAllTime";
  }
  if (mode === "voice") {
    if (timeframe === "daily") return "voiceSecondsDaily";
    if (timeframe === "weekly") return "voiceSecondsWeekly";
    if (timeframe === "monthly") return "voiceSecondsMonthly";
    return "voiceSecondsAllTime";
  }
  if (timeframe === "daily") return "eventDaily";
  if (timeframe === "weekly") return "eventWeekly";
  if (timeframe === "monthly") return "eventMonthly";
  return "eventAllTime";
}

function filterFor(
  guildId: string,
  mode: "messages" | "voice" | "events",
  timeframe: StatsTimeframe,
  dayKey: string,
  weekKey: string,
  monthKey: string
) {
  const filter: Record<string, any> = { guildId };
  if (mode === "messages") {
    if (timeframe === "daily") filter.messageDayKey = dayKey;
    if (timeframe === "weekly") filter.messageWeekKey = weekKey;
    if (timeframe === "monthly") filter.messageMonthKey = monthKey;
  } else if (mode === "voice") {
    if (timeframe === "daily") filter.voiceDayKey = dayKey;
    if (timeframe === "weekly") filter.voiceWeekKey = weekKey;
    if (timeframe === "monthly") filter.voiceMonthKey = monthKey;
  } else {
    if (timeframe === "daily") filter.eventDayKey = dayKey;
    if (timeframe === "weekly") filter.eventWeekKey = weekKey;
    if (timeframe === "monthly") filter.eventMonthKey = monthKey;
  }
  return filter;
}

function formatTopList(
  users: Array<{ userId: string; value: number }>,
  formatter: (value: number) => string
): string {
  if (!users.length) return "No data yet.";
  return users
    .map((entry, index) => `#${index + 1} <@${entry.userId}> - ${formatter(entry.value)}`)
    .join("\n");
}

function averageParticipants(
  participantCounts: StatCounts,
  eventCounts: EventLogCounts,
  timeframe: StatsTimeframe
): number {
  const participants =
    timeframe === "daily"
      ? participantCounts.daily
      : timeframe === "weekly"
      ? participantCounts.weekly
      : timeframe === "monthly"
      ? participantCounts.monthly
      : participantCounts.alltime;
  const events =
    timeframe === "daily"
      ? eventCounts.daily
      : timeframe === "weekly"
      ? eventCounts.weekly
      : timeframe === "monthly"
      ? eventCounts.monthly
      : eventCounts.alltime;
  if (!events) return 0;
  return participants / events;
}

async function getTopUsers(
  guildId: string,
  mode: "messages" | "voice" | "events",
  timeframe: StatsTimeframe,
  dayKey: string,
  weekKey: string,
  monthKey: string
): Promise<Array<{ userId: string; value: number }>> {
  const sortField = sortFieldFor(mode, timeframe);
  const filter = filterFor(guildId, mode, timeframe, dayKey, weekKey, monthKey);
  filter[sortField] = { $gt: 0 };

  const docs = await UserStatsModel.find(filter, { userId: 1, [sortField]: 1 })
    .sort({ [sortField]: -1 })
    .limit(5)
    .lean();

  return docs.map((doc) => ({
    userId: doc.userId,
    value: (doc as unknown as Record<string, number>)[sortField] ?? 0,
  }));
}

function formatAverage(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return value.toFixed(2);
}

function daysInMonth(date = new Date()): number {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

function daysSince(date?: Date | null): number {
  if (!date) return 1;
  const diffMs = Date.now() - new Date(date).getTime();
  return Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
}

function weeksSince(date?: Date | null): number {
  if (!date) return 0;
  const diffMs = Date.now() - new Date(date).getTime();
  const weeks = diffMs / (7 * 24 * 60 * 60 * 1000);
  return Math.max(1, weeks);
}

function monthsSince(date?: Date | null): number {
  if (!date) return 0;
  const start = new Date(date);
  const now = new Date();
  const months =
    (now.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (now.getUTCMonth() - start.getUTCMonth()) +
    1;
  return Math.max(1, months);
}

export default class StatisticsCommand extends Command {
  constructor(client: CustomClient) {
    super(client, {
      name: "statistics",
      description: "View message and voice statistics.",
      category: Category.Utilities,
      default_member_permissions: 0 as unknown as bigint,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "user",
          description: "User to view stats for",
          type: ApplicationCommandOptionType.User,
          required: false,
        },
        {
          name: "mode",
          description: "Which stats to show",
          type: ApplicationCommandOptionType.String,
          required: false,
          choices: [
            { name: "Messages", value: "messages" },
            { name: "Voice", value: "voice" },
            { name: "Events", value: "events" },
            { name: "Average", value: "average" },
            { name: "All", value: "all" },
          ],
        },
      ],
    });
  }

  public async Execute(interaction: ChatInputCommandInteraction<CacheType>) {
    if (!interaction.guildId) {
      return interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
    }

    const guildId = interaction.guildId;
    const targetUser = interaction.options.getUser("user") as User | null;
    const timeframe: StatsTimeframe = "alltime";
    const mode = (interaction.options.getString("mode") ?? "all") as StatsMode;

    const dayKey = StatisticsService.getDayKey();
    const weekKey = StatisticsService.getWeekKey();
    const monthKey = StatisticsService.getMonthKey();

    await interaction.deferReply({ ephemeral: true });

    if (targetUser) {
      const doc = await UserStatsModel.findOne({ guildId, userId: targetUser.id }).lean();
      const messageCounts = getMessageCounts(doc, dayKey, weekKey, monthKey);
      const voiceCounts = getVoiceCounts(doc, dayKey, weekKey, monthKey);
      const eventCounts = getEventCounts(doc, dayKey, weekKey, monthKey);

      const embed = new EmbedBuilder()
        .setTitle(`Statistics for ${targetUser.tag}`)
        .setDescription(mode === "average" ? "Averages (UTC)" : "Totals (daily / weekly / monthly / all-time)")
        .setColor("Blue");

      if (mode === "messages" || mode === "all") {
        embed.addFields({
          name: "Messages",
          value: buildCountLines(messageCounts, formatNumber),
          inline: false,
        });
      }

      if (mode === "voice" || mode === "all") {
        embed.addFields({
          name: "Voice",
          value: buildCountLines(voiceCounts, formatDuration),
          inline: false,
        });
      }

      if (mode === "events" || mode === "all") {
        const avgWeek = weeksSince(doc?.eventFirstAt)
          ? eventCounts.alltime / weeksSince(doc?.eventFirstAt)
          : 0;
        const avgMonth = monthsSince(doc?.eventFirstAt)
          ? eventCounts.alltime / monthsSince(doc?.eventFirstAt)
          : 0;
        embed.addFields({
          name: "Event Participation",
          value: [
            buildCountLines(eventCounts, formatNumber),
            `Avg/week: ${formatAverage(avgWeek)}`,
            `Avg/month: ${formatAverage(avgMonth)}`,
          ].join("\n"),
          inline: false,
        });
      }

      if (mode === "average") {
        const createdAt = (doc as any)?.createdAt as Date | undefined;
        const daysTotal = daysSince(createdAt);
        const avgMessages = {
          daily: messageCounts.daily,
          weekly: messageCounts.weekly / 7,
          monthly: messageCounts.monthly / daysInMonth(),
          alltime: messageCounts.alltime / daysTotal,
        };
        const avgVoice = {
          daily: voiceCounts.daily,
          weekly: voiceCounts.weekly / 7,
          monthly: voiceCounts.monthly / daysInMonth(),
          alltime: voiceCounts.alltime / daysTotal,
        };
        const avgEvents = {
          daily: eventCounts.daily,
          weekly: eventCounts.weekly / 7,
          monthly: eventCounts.monthly / daysInMonth(),
          alltime: eventCounts.alltime / daysTotal,
        };

        embed.addFields(
          {
            name: "Messages (Avg)",
            value: buildAverageLines(avgMessages, formatAverage),
            inline: true,
          },
          {
            name: "Voice (Avg)",
            value: buildAverageLines(avgVoice, formatAverageDuration),
            inline: true,
          },
          {
            name: "Event Participation (Avg)",
            value: buildAverageLines(avgEvents, formatAverage),
            inline: true,
          }
        );
      }

      return interaction.editReply({ embeds: [embed] });
    }

    const guildDoc = await GuildStatsModel.findOne({ guildId }).lean();
    const messageCounts = getMessageCounts(guildDoc, dayKey, weekKey, monthKey);
    const voiceCounts = getVoiceCounts(guildDoc, dayKey, weekKey, monthKey);
    const eventCounts = getEventCounts(guildDoc, dayKey, weekKey, monthKey);
    const eventLogCounts = getEventLogCounts(guildDoc, dayKey, weekKey, monthKey);

    const embed = new EmbedBuilder()
      .setTitle("Server Statistics")
      .setDescription(mode === "average" ? "Averages (UTC)" : "Totals (daily / weekly / monthly / all-time)")
      .setColor("Blue");

    if (mode === "messages") {
      embed.addFields({
        name: "Messages",
        value: buildCountLines(messageCounts, formatNumber),
        inline: true,
      });
    } else if (mode === "voice") {
      embed.addFields({
        name: "Voice",
        value: buildCountLines(voiceCounts, formatDuration),
        inline: true,
      });
    } else if (mode === "all") {
      embed.addFields({
        name: "Messages",
        value: buildCountLines(messageCounts, formatNumber),
        inline: true,
      });
      embed.addFields({
        name: "Voice",
        value: buildCountLines(voiceCounts, formatDuration),
        inline: true,
      });
    }

    if (mode === "events" || mode === "all") {
      const avgParticipants = averageParticipants(eventCounts, eventLogCounts, timeframe);
      embed.addFields(
        {
          name: "Events",
          value: buildCountLines(eventLogCounts, formatNumber),
          inline: true,
        },
        {
          name: "Event Participants",
          value: [
            buildCountLines(eventCounts, formatNumber),
            `Avg/event (${timeframe}): ${formatAverage(avgParticipants)}`,
          ].join("\n"),
          inline: true,
        }
      );
    }

    if (mode === "average") {
      const createdAt = (guildDoc as any)?.createdAt as Date | undefined;
      const daysTotal = daysSince(createdAt);
      const avgMessages = {
        daily: messageCounts.daily,
        weekly: messageCounts.weekly / 7,
        monthly: messageCounts.monthly / daysInMonth(),
        alltime: messageCounts.alltime / daysTotal,
      };
      const avgVoice = {
        daily: voiceCounts.daily,
        weekly: voiceCounts.weekly / 7,
        monthly: voiceCounts.monthly / daysInMonth(),
        alltime: voiceCounts.alltime / daysTotal,
      };
      const avgEvents = {
        daily: eventLogCounts.daily,
        weekly: eventLogCounts.weekly / 7,
        monthly: eventLogCounts.monthly / daysInMonth(),
        alltime: eventLogCounts.alltime / daysTotal,
      };
      const avgParticipants = {
        daily: averageParticipants(eventCounts, eventLogCounts, "daily"),
        weekly: averageParticipants(eventCounts, eventLogCounts, "weekly"),
        monthly: averageParticipants(eventCounts, eventLogCounts, "monthly"),
        alltime: averageParticipants(eventCounts, eventLogCounts, "alltime"),
      };

      embed.addFields(
        {
          name: "Messages (Avg)",
          value: buildAverageLines(avgMessages, formatAverage),
          inline: true,
        },
        {
          name: "Voice (Avg)",
          value: buildAverageLines(avgVoice, formatAverageDuration),
          inline: true,
        },
        {
          name: "Events (Avg)",
          value: buildAverageLines(avgEvents, formatAverage),
          inline: true,
        },
        {
          name: "Event Participants (Avg)",
          value: buildEventParticipantAverageLines(avgParticipants),
          inline: true,
        }
      );
    }

    if (mode === "messages" || mode === "all") {
      const topMessages = await getTopUsers(
        guildId,
        "messages",
        timeframe,
        dayKey,
        weekKey,
        monthKey
      );
      embed.addFields({
        name: "Top Message Senders (All-time)",
        value: formatTopList(topMessages, formatNumber),
        inline: false,
      });
    }

    if (mode === "voice" || mode === "all") {
      const topVoice = await getTopUsers(
        guildId,
        "voice",
        timeframe,
        dayKey,
        weekKey,
        monthKey
      );
      embed.addFields({
        name: "Top Voice Users (All-time)",
        value: formatTopList(topVoice, formatDuration),
        inline: false,
      });
    }

    if (mode === "events" || mode === "all") {
      const topEvents = await getTopUsers(
        guildId,
        "events",
        timeframe,
        dayKey,
        weekKey,
        monthKey
      );
      embed.addFields({
        name: "Top Event Participants (All-time)",
        value: formatTopList(topEvents, formatNumber),
        inline: false,
      });
    }

    return interaction.editReply({ embeds: [embed] });
  }
}
