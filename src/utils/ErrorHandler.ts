/**
 * @file src/utils/ErrorHandler.ts
 * @description Provides reusable error handler utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { ChatInputCommandInteraction, Message } from "discord.js";
import { AppError } from "../errors/CustomErrors";
import logger from "./logger";

export class ErrorHandler {
    /**
 * @description Handles interaction error for shared utility behavior.
 * @param error - Input error required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @param context - Input context required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
static async handleInteractionError(
    error: Error,
    interaction: ChatInputCommandInteraction,
    context?: Record<string, any>,
  ): Promise<void> {
    logger.error("[ErrorHandler] Interaction error", {
      error: error.message,
      stack: error.stack,
      userId: interaction.user.id,
      command: interaction.commandName,
      ...context,
    });

    let userMessage = "An unexpected error occurred. Please try again later.";

    if (error instanceof AppError) {
      userMessage = error.userMessage;

      if (error.isOperational) {
        logger.warn(`[ErrorHandler] Operational error: ${error.code}`, {
          message: error.message,
          userId: interaction.user.id,
        });
      }
    }

    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({ content: userMessage });
      } else {
        await interaction.reply({ content: userMessage, ephemeral: true });
      }
    } catch (replyError) {
      logger.error("[ErrorHandler] Failed to send error message", replyError);
    }
  }

    /**
 * @description Handles message error for shared utility behavior.
 * @param error - Input error required to handle this routine.
 * @param message - Input message required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
static async handleMessageError(error: Error, message: Message): Promise<void> {
    logger.error("[ErrorHandler] Message error", {
      error: error.message,
      stack: error.stack,
      userId: message.author.id,
    });

    let userMessage = "An error occurred while processing your message.";

    if (error instanceof AppError) {
      userMessage = error.userMessage;
    }

    try {
      await message.reply(userMessage);
    } catch (replyError) {
      logger.error("[ErrorHandler] Failed to send error message", replyError);
    }
  }

    /**
 * @description Handles uncaught error for shared utility behavior.
 * @param error - Input error required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
static handleUncaughtError(error: Error): void {
    logger.error("[ErrorHandler] Uncaught error", {
      error: error.message,
      stack: error.stack,
    });

    if (error instanceof AppError && !error.isOperational) {
      logger.error("[ErrorHandler] Non-operational error detected. Exiting...");
      process.exit(1);
    }
  }
}

process.on("unhandledRejection", (reason: Error | any) => {
  const error = reason instanceof Error ? reason : new Error(String(reason));
  ErrorHandler.handleUncaughtError(error);
});

process.on("uncaughtException", (error: Error) => {
  ErrorHandler.handleUncaughtError(error);
});

export default ErrorHandler;
