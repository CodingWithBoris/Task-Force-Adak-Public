/**
 * @file src/utils/messages.ts
 * @description Provides reusable messages utilities that centralize shared helper behavior used throughout TF-A features.
 */
export type MessageOptions = {
  body: string;
  flags?: number;
  tone?: string;
  title?: string;
};

/**
 * @description Builds message payload for shared utility behavior.
 * @param options - Input options required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildMessagePayload(
  options: MessageOptions
): { content: string; components: []; flags?: number } {
  return {
    content: options.body,
    components: [],
    flags: options.flags,
  };
}
