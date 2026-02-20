/**
 * @file src/events/guild/AutoModerationFilter.ts
 * @description Handles the auto moderation filter event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Message, TextChannel } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import {
  ModerationDecision,
  ModerationFilterService,
} from "../../utils/moderationFilter";
import { sendModLog } from "../../utils/modLog";

/**
 * @description Handles logic for event handling.
 * @param text - Input text required to run this routine.
 * @param max - Input max required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function truncate(text: string, max = 1500): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}...`;
}

/**
 * @description Formats hit summary for event handling.
 * @param decision - Input decision required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatHitSummary(decision: ModerationDecision): string {
  const hitParts: string[] = [];

    /**
 * @description Formats hits for event handling.
 * @param label - Input label required to format outgoing content.
 * @param hits - Input hits required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
const formatHits = (label: string, hits: string[]) => {
    if (!hits.length) return "";
    const list = hits.slice(0, 3).join("|");
    const suffix = hits.length > 3 ? `+${hits.length - 3}` : "";
    return `${label}(${list}${suffix ? ` ${suffix}` : ""})`;
  };

  const nsfw = formatHits("NSFW", decision.hits.nsfw);
  const hate = formatHits("Hate", decision.hits.hate);
  const pii = formatHits("PII", decision.hits.pii);
  const exploits = formatHits("Exploits", decision.hits.exploits);
  const ads = formatHits("Ads", decision.hits.ads);

  if (nsfw) hitParts.push(nsfw);
  if (hate) hitParts.push(hate);
  if (pii) hitParts.push(pii);
  if (exploits) hitParts.push(exploits);
  if (ads) hitParts.push(ads);

  const regexHits = decision.hits.regex;
  if (regexHits.email) hitParts.push(`Email(${regexHits.email})`);
  if (regexHits.phone) hitParts.push(`Phone(${regexHits.phone})`);
  if (regexHits.ipv4) hitParts.push(`IPv4(${regexHits.ipv4})`);
  if (regexHits.invite) hitParts.push(`Invite(${regexHits.invite})`);
  if (regexHits.address) hitParts.push(`Address(${regexHits.address})`);
  if (regexHits.scam) hitParts.push(`Scam(${regexHits.scam})`);
  if (decision.hits.englishOnly) hitParts.push("EnglishOnly");
  if (decision.spam.score > 0) hitParts.push(`Spam(${decision.spam.score})`);

  return hitParts.length ? hitParts.join(", ") : "None";
}

/**
 * @description Sends temp notice for event handling.
 * @param channel - Input channel required to send outgoing data.
 * @param content - Input content required to send outgoing data.
 * @param userId - Input user id required to send outgoing data.
 * @returns Resolves when the routine has finished.
 */
async function sendTempNotice(channel: TextChannel, content: string, userId: string) {
  try {
    const notice = await channel.send({
      content: `<@${userId}> ${content}`,
      allowedMentions: { users: [userId], roles: [], parse: [] },
    });
    setTimeout(() => notice.delete().catch(() => null), 8000);
  } catch {
    // ignore failures
  }
}

/**
 * @description Builds auto mod log content for event handling.
 * @param message - Input message required to build the required output.
 * @param decision - Input decision required to build the required output.
 * @param timeoutApplied - Input timeout applied required to build the required output.
 * @param timeoutMinutes - Input timeout minutes required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildAutoModLogContent(
  message: Message,
  decision: ModerationDecision,
  timeoutApplied: boolean,
  timeoutMinutes: number
): string {
  const redacted = decision.redacted ? truncate(decision.redacted) : "No content.";
  const hitSummary = formatHitSummary(decision);
  const contextInfo = decision.contextMatches.length
    ? `Context: ${decision.contextMatches.join(", ")}`
    : "Context: None";

  const spamInfo = decision.spam.score
    ? `Spam: ${decision.spam.reasons.join(", ")}`
    : "Spam: None";

  return [
    "# AutoMod Action",
    `Action: ${decision.action.toUpperCase()}`,
    `Reason: ${decision.reason}`,
    `Score: ${decision.totalScore} (base ${decision.score} + spam ${decision.spam.score})`,
    `User: ${message.author.tag} (${message.author.id})`,
    `Channel: <#${message.channelId}>`,
    `Message ID: ${message.id}`,
    `Jump: ${message.url}`,
    `Hash: ${decision.normalizedHash}`,
    `Hits: ${hitSummary}`,
    contextInfo,
    spamInfo,
    `Timeout Applied: ${timeoutApplied ? `Yes (${timeoutMinutes}m)` : "No"}`,
    `At: <t:${Math.floor(Date.now() / 1000)}:F>`,
    "Redacted Content:",
    redacted,
  ].join("\n");
}

/**
 * @description Builds mod queue content for event handling.
 * @param message - Input message required to build the required output.
 * @param decision - Input decision required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildModQueueContent(message: Message, decision: ModerationDecision): string {
  const redacted = decision.redacted ? truncate(decision.redacted) : "No content.";
  const hitSummary = formatHitSummary(decision);
  return [
    "# AutoMod Queue",
    `Reason: ${decision.reason}`,
    `Score: ${decision.totalScore}`,
    `User: ${message.author.tag} (${message.author.id})`,
    `Channel: <#${message.channelId}>`,
    `Message ID: ${message.id}`,
    `Jump: ${message.url}`,
    `Hash: ${decision.normalizedHash}`,
    `Hits: ${hitSummary}`,
    `At: <t:${Math.floor(Date.now() / 1000)}:F>`,
    "Redacted Content:",
    redacted,
  ].join("\n");
}

export default class AutoModerationFilter extends Event {
  private filter: ModerationFilterService;

    /**
 * @description Initializes AutoModerationFilter with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Auto moderation filter for safety, spam, and compliance rules.",
      once: false,
    });
    this.filter = new ModerationFilterService(client.config.moderationFilter);
  }

    /**
 * @description Executes the main routine for event handling.
 * @param message - Input message required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(message: Message): Promise<void> {
    const client = this.client as CustomClient;
    const cfg = this.filter.getConfig();

    if (!cfg || !this.filter.isEnabled()) return;
    if (!message.guild || message.author.bot || message.system || message.webhookId) return;

    const modLogIds = Object.values(client.config.modLogChannelIds ?? {}).map((id) => String(id));
    if (modLogIds.includes(message.channelId)) return;

    if (cfg.ignoreChannelIds.includes(message.channelId)) return;
    if (cfg.ignoreRoleIds.length && message.member) {
      const hasIgnoredRole = cfg.ignoreRoleIds.some((roleId) =>
        message.member?.roles.cache.has(roleId)
      );
      if (hasIgnoredRole) return;
    }

    const evaluation = this.filter.evaluateContent(message.content ?? "");
    const mentionCount =
      message.mentions.users.size +
      message.mentions.roles.size +
      (message.mentions.everyone ? 1 : 0);
    const spam = this.filter.scoreSpam(
      message.author.id,
      evaluation.normalizedHash,
      mentionCount,
      message.mentions.everyone,
      message.content ?? ""
    );

    const decision = this.filter.decideAction(evaluation, spam);
    if (decision.action === "allow") return;

    const timeoutMinutes = cfg.actions.timeoutMinutes;
    let timeoutApplied = false;

    if (decision.action === "delete") {
      try {
        if (message.deletable) await message.delete();
      } catch (err) {
        logger.warn("[AutoMod] Failed to delete message", err);
      }
    }

    if (decision.action === "warn" || decision.action === "delete") {
      const offenseCount = this.filter.bumpOffense(message.author.id);
      if (offenseCount >= cfg.actions.repeatOffenseThreshold && message.member?.moderatable) {
        try {
          await message.member.timeout(timeoutMinutes * 60_000, "Auto moderation escalation");
          timeoutApplied = true;
        } catch (err) {
          logger.warn("[AutoMod] Failed to apply timeout", err);
        }
      }
    }

    if (decision.action === "warn") {
      const channel = message.channel as TextChannel;
      await sendTempNotice(
        channel,
        "Please keep chat safe and appropriate. Review the server rules.",
        message.author.id
      );
    }

    if (decision.action === "delete") {
      const channel = message.channel as TextChannel;
      await sendTempNotice(
        channel,
        "Your message was removed for safety reasons. Please review the rules.",
        message.author.id
      );
    }

    if (decision.action === "mod-queue") {
      const modQueueId =
        cfg.modQueueChannelId ?? client.config.Moderation?.Channels?.internalCase;
      if (modQueueId) {
        try {
          const channel = await client.channels.fetch(modQueueId);
          if (channel && channel.isTextBased()) {
            await (channel as TextChannel).send({
              content: buildModQueueContent(message, decision),
            });
          }
        } catch (err) {
          logger.warn("[AutoMod] Failed to send mod-queue message", err);
        }
      }
    }

    const logContent = buildAutoModLogContent(
      message,
      decision,
      timeoutApplied,
      timeoutMinutes
    );

    if (cfg.logChannelId) {
      try {
        const channel = await client.channels.fetch(cfg.logChannelId);
        if (channel && channel.isTextBased()) {
          await (channel as TextChannel).send({ content: logContent });
        }
      } catch (err) {
        logger.warn("[AutoMod] Failed to send log content", err);
      }
    } else {
      await sendModLog(client, "moderationLog", logContent);
    }
  }
}
