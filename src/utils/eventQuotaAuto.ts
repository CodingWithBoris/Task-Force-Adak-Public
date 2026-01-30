import { Message } from "discord.js";
import EventQuotaModel from "../base/schemas/EventQuota";

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF\u2060]/g;

function extractMentionId(line: string): string | null {
  const match = line.match(/<@!?(\d+)>/);
  return match ? match[1] : null;
}

export function parseEventLogParticipants(content: string): {
  hostId?: string;
  coHostId?: string;
} | null {
  const cleaned = content.normalize("NFKC").replace(ZERO_WIDTH_RE, "");
  if (!/##\s*participants/i.test(cleaned)) return null;

  const lines = cleaned
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/[*`]/g, "")
        .replace(/^>+\s?/, "")
        .trim()
    );

  let hostId: string | undefined;
  let coHostId: string | undefined;

  for (const line of lines) {
    if (/co[-\s]?host\s*:/i.test(line)) {
      const id = extractMentionId(line);
      if (id) coHostId = id;
      continue;
    }
    if (/host\s*:/i.test(line)) {
      const id = extractMentionId(line);
      if (id) hostId = id;
    }
  }

  if (!hostId && !coHostId) return null;
  if (coHostId && coHostId === hostId) coHostId = undefined;

  return { hostId, coHostId };
}

export async function upsertEventQuotaFromLog(message: Message) {
  const parsed = parseEventLogParticipants(message.content ?? "");
  if (!parsed) return { created: false, updated: false };

  const hostId = parsed.hostId;
  const coHostId = parsed.coHostId;

  const existing = await EventQuotaModel.findOne({ messageId: message.id }).exec();
  if (!existing) {
    if (!hostId) return { created: false, updated: false };

    await EventQuotaModel.create({
      guildId: message.guildId,
      channelId: message.channelId,
      messageId: message.id,
      eventTimestamp: message.createdAt,
      hostUserId: hostId,
      hostClaimedAt: message.createdAt,
      coHostUserId: coHostId,
      coHostClaimedAt: coHostId ? message.createdAt : undefined,
    });

    return { created: true, updated: false, hostId, coHostId };
  }

  let changed = false;
  if (hostId && hostId !== existing.hostUserId) {
    existing.hostUserId = hostId;
    existing.hostClaimedAt = message.editedAt ?? new Date();
    changed = true;
  }

  if (coHostId && coHostId !== existing.coHostUserId) {
    existing.coHostUserId = coHostId;
    existing.coHostClaimedAt = message.editedAt ?? new Date();
    changed = true;
  }

  if (changed) await existing.save();

  return { created: false, updated: changed, hostId, coHostId };
}
