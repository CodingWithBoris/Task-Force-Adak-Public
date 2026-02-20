/**
 * @file src/utils/ticketUtils.ts
 * @description Provides reusable ticket utils utilities that centralize shared helper behavior used throughout TF-A features.
 */
// src/utils/ticketUtils.ts
import fs from "fs";
import path from "path";
import os from "os";
import TicketModel, { ITicket } from "../base/schemas/Ticket";
import CustomClient from "../base/classes/CustomClient";
import { Collection, Message } from "discord.js";
import { collectDepartmentRoleIds as collectDeptRoleIds } from "./departmentConfig";

/**
 * @description Retrieves next ticket id for shared utility behavior.
 * @param guildId - Input guild id required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
export async function getNextTicketId(guildId: string): Promise<number> {
  const last = await TicketModel.findOne({ guildId }).sort({ ticketId: -1 }).lean();
  return last ? last.ticketId + 1 : 0;
}

/**
 * @description Handles department role ids for shared utility behavior.
 * @param config - Input config required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function collectDepartmentRoleIds(config: any): string[] {
  if (!config) return [];
  return collectDeptRoleIds(config);
}

/**
 * @description Creates transcript file for shared utility behavior.
 * @param messages - Input messages required to create the required output.
 * @returns Resolves when the routine has finished.
 */
export async function createTranscriptFile(messages: Collection<string, Message>): Promise<string> {
  // messages expected in ascending chronological order
  const lines: string[] = [];
  for (const msg of messages.values()) {
    const timestamp = new Date(msg.createdTimestamp).toISOString();
    const author = `${msg.author.tag} (${msg.author.id})`;
    let content = msg.content ?? "";
    // If attachments exist, add URLs after content
    if (msg.attachments.size) {
      const urls = msg.attachments.map(a => a.url).join(" ");
      content = content ? `${content}\n[Attachments] ${urls}` : `[Attachments] ${urls}`;
    }
    lines.push(`[${timestamp}] ${author}: ${content}`);
    // include embeds summary if no content
    if (!msg.content && msg.embeds.length) {
      lines.push(`[${timestamp}] ${author}: [EMBED] ${JSON.stringify(msg.embeds.map(e => e.toJSON()), null, 2)}`);
    }
  }

  const out = lines.join(os.EOL);
  const filename = `ticket-transcript-${Date.now()}.txt`;
  const filepath = path.join(os.tmpdir(), filename);
  fs.writeFileSync(filepath, out, { encoding: "utf8" });
  return filepath;
}

/**
 * @description Fetches all messages for shared utility behavior.
 * @param channel - Input channel required to fetch required data.
 * @returns Resolves when the routine has finished.
 */
export async function fetchAllMessages(channel: any) {
  const all = new Collection<string, Message>();
  let lastId: string | undefined = undefined;
  while (true) {
    const options: any = { limit: 100 };
    if (lastId) options.before = lastId;
    const msgs = await channel.messages.fetch(options);
    if (!msgs.size) break;
    // prepend (we are fetching newest->older), add to collection
    msgs.forEach((m: Message<boolean>) => all.set(m.id, m));
    lastId = msgs.last()?.id;
    if (msgs.size < 100) break;
  }

  // messages were fetched newest->oldest, reverse them to chronological (oldest -> newest)
  const ordered = new Collection<string, Message>();
  Array.from(all.values()).reverse().forEach(m => ordered.set(m.id, m));
  return ordered;
}
