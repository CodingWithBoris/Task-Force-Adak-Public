/**
 * @file src/events/guild/ChefFoodChannelGuard.ts
 * @description Enforces chef food channel posting rules and auto-creates rating threads for valid posts.
 */
import {
  Attachment,
  Events,
  Message,
  TextChannel,
  ThreadAutoArchiveDuration,
} from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "bmp",
  "tiff",
  "heic",
  "heif",
  "avif",
]);

/**
 * @description Checks whether attachment is an image.
 * @param attachment - Input attachment required to evaluate current condition.
 * @returns True when the check passes; otherwise false.
 */
function isImageAttachment(attachment: Attachment): boolean {
  const contentType = attachment.contentType?.toLowerCase() ?? "";
  if (contentType.startsWith("image/")) {
    return true;
  }

  const fileName = (attachment.name ?? "").toLowerCase();
  const ext = fileName.includes(".") ? fileName.split(".").pop() ?? "" : "";
  return IMAGE_EXTENSIONS.has(ext);
}

/**
 * @description Checks whether message should be allowed in the chef food parent channel.
 * @param message - Input message required to evaluate current condition.
 * @returns True when the check passes; otherwise false.
 */
function isAllowedFoodPost(message: Message): boolean {
  if (message.attachments.size === 0) return false;
  return message.attachments.every((attachment) => isImageAttachment(attachment));
}

/**
 * @description Builds rating thread name.
 * @param message - Input message required to build outgoing data.
 * @returns Returns the computed result for this routine.
 */
function buildThreadName(message: Message): string {
  const author = message.member?.displayName ?? message.author.username;
  const base = `Food Rating - ${author}`;
  return base.slice(0, 100);
}

export default class ChefFoodChannelGuard extends Event {
  private warnedPerms = false;

    /**
 * @description Initializes ChefFoodChannelGuard with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Enforces chef food channel media-only posting and creates rating threads.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param message - Input message required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
async Execute(message: Message): Promise<void> {
    if (!message.guild || message.author.bot) return;

    const chefFoodChannelId = this.client.config.chefFoodChannelId;
    if (!chefFoodChannelId) return;

    if (message.channel.isThread()) {
      if (message.channel.parentId === chefFoodChannelId) {
        return;
      }
      return;
    }

    if (message.channelId !== chefFoodChannelId) return;

    if (!isAllowedFoodPost(message)) {
      await message.delete().catch((err) => {
        logger.warn("[ChefFoodChannelGuard] Failed to delete non-photo post", err);
      });
      return;
    }

    if (message.hasThread) return;

    const channel = message.channel as TextChannel;
    const perms = channel.permissionsFor(this.client.user!);
    const hasThreadPerms = Boolean(
      perms?.has("CreatePublicThreads") && perms?.has("SendMessagesInThreads"),
    );

    if (!hasThreadPerms) {
      if (!this.warnedPerms) {
        logger.warn("[ChefFoodChannelGuard] Missing thread permissions in chef food channel", {
          channelId: chefFoodChannelId,
        });
        this.warnedPerms = true;
      }
      return;
    }

    try {
      const thread = await message.startThread({
        name: buildThreadName(message),
        autoArchiveDuration: ThreadAutoArchiveDuration.OneDay,
        reason: "Create food rating thread",
      });

      await thread.send({
        content: [
          "Use this thread to rate the food post.",
          "Format:",
          "```txt",
          "Rating: 1-10/10",
          "Feedback:",
          "```",
        ].join("\n"),
        allowedMentions: { parse: [] },
      });
    } catch (err) {
      logger.warn("[ChefFoodChannelGuard] Failed to create rating thread", err);
    }
  }
}
