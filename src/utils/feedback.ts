import {
  BaseGuildTextChannel,
  ContainerBuilder,
  DMChannel,
  Embed,
  Message,
  MessageFlagsBitField,
  SeparatorBuilder,
  TextDisplayBuilder,
  ThreadChannel,
} from "discord.js";

export type FeedbackTone = "success" | "error" | "warning" | "info";

export type FeedbackOptions = {
  title?: string;
  body: string;
  tone?: FeedbackTone;
};

const DEFAULT_TITLES: Record<FeedbackTone, string> = {
  success: "Success",
  error: "Action Failed",
  warning: "Heads Up",
  info: "Update",
};

export function buildFeedbackContainer(options: FeedbackOptions): ContainerBuilder {
  const title = options.title ?? DEFAULT_TITLES[options.tone ?? "info"];
  const header = new TextDisplayBuilder().setContent(`# ${title}`);
  const body = new TextDisplayBuilder().setContent(options.body);
  const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);

  return new ContainerBuilder()
    .addTextDisplayComponents(header)
    .addSeparatorComponents(divider)
    .addTextDisplayComponents(body);
}

export function buildFeedbackPayload(
  options: FeedbackOptions & { flags?: number }
): { components: [ContainerBuilder]; flags: number } {
  const container = buildFeedbackContainer(options);
  return {
    components: [container],
    flags: (options.flags ?? 0) | MessageFlagsBitField.Flags.IsComponentsV2,
  };
}

function inferFeedbackTone(body: string): FeedbackTone {
  const lower = body.toLowerCase();
  const errorHints = [
    "error",
    "failed",
    "unable",
    "cannot",
    "can't",
    "must",
    "only",
    "not allowed",
    "not permitted",
    "permission",
    "invalid",
    "unknown",
    "missing",
    "not found",
    "not configured",
    "no ",
    "denied",
    "rejected",
  ];
  if (errorHints.some((hint) => lower.includes(hint))) return "error";

  const warningHints = ["already", "cooldown", "slow down", "rate limit", "expired"];
  if (warningHints.some((hint) => lower.includes(hint))) return "warning";

  const successHints = [
    "success",
    "added",
    "updated",
    "created",
    "submitted",
    "logged",
    "saved",
    "assigned",
    "completed",
    "accepted",
    "removed",
    "started",
    "stopped",
  ];
  if (successHints.some((hint) => lower.includes(hint))) return "success";

  return "info";
}

function inferFeedbackTitle(body: string, tone: FeedbackTone): string {
  const lower = body.toLowerCase();
  if (lower.includes("permission") || lower.includes("not allowed")) return "Permission Required";
  if (lower.includes("server") || lower.includes("guild")) return "Guild Required";
  if (lower.includes("not found")) return "Not Found";
  if (lower.includes("not configured") || lower.includes("config")) return "Configuration Missing";
  if (lower.includes("invalid") || lower.includes("malformed")) return "Invalid Request";
  if (lower.includes("missing") || lower.includes("required")) return "Missing Information";
  if (lower.includes("already")) return "Already Updated";
  if (lower.includes("cooldown") || lower.includes("slow down") || lower.includes("rate limit")) {
    return "Slow Down";
  }
  if (lower.includes("denied") || lower.includes("rejected")) return "Request Denied";
  if (tone === "success") return "Success";
  if (tone === "error") return "Action Failed";
  if (tone === "warning") return "Heads Up";
  return "Update";
}

function hasContainerComponent(components?: unknown[]): boolean {
  if (!components?.length) return false;
  return components.some((component) => component instanceof ContainerBuilder);
}

function resolveEmbedSummary(embeds?: unknown): { title?: string; body?: string } | null {
  if (!Array.isArray(embeds) || embeds.length === 0) return null;
  const first = embeds[0] as Embed | undefined;
  if (!first) return null;
  const title = first.title ?? undefined;
  const body = first.description ?? undefined;
  if (!title && !body) return null;
  return { title, body };
}

export function applyFeedbackToMessageOptions<
  T extends { content?: unknown; components?: unknown; flags?: number; embeds?: unknown }
>(options: T): T {
  if (!options || typeof options !== "object") return options;
  const components = Array.isArray(options.components) ? options.components : [];
  if (hasContainerComponent(components)) {
    return {
      ...options,
      flags: (options.flags ?? 0) | MessageFlagsBitField.Flags.IsComponentsV2,
    };
  }

  const content = typeof options.content === "string" ? options.content.trim() : "";
  if (content) {
    const tone = inferFeedbackTone(content);
    const title = inferFeedbackTitle(content, tone);
    const container = buildFeedbackContainer({ tone, title, body: content });
    const nextComponents = [container, ...components];
    const { content: _content, ...rest } = options as T & { content?: unknown };
    return {
      ...(rest as T),
      components: nextComponents,
      flags: (options.flags ?? 0) | MessageFlagsBitField.Flags.IsComponentsV2,
    };
  }

  const embedSummary = resolveEmbedSummary(options.embeds);
  if (!embedSummary) {
    if (Array.isArray(options.embeds) && options.embeds.length > 0) {
      const container = buildFeedbackContainer({
        tone: "info",
        title: "Update",
        body: "Details below.",
      });
      return {
        ...options,
        components: [container, ...components],
        flags: (options.flags ?? 0) | MessageFlagsBitField.Flags.IsComponentsV2,
      };
    }
    if (components.length > 0) {
      const container = buildFeedbackContainer({
        tone: "info",
        title: "Update",
        body: "Use the options below.",
      });
      return {
        ...options,
        components: [container, ...components],
        flags: (options.flags ?? 0) | MessageFlagsBitField.Flags.IsComponentsV2,
      };
    }
    return options;
  }
  const tone = embedSummary.body ? inferFeedbackTone(embedSummary.body) : "info";
  const title = embedSummary.title ?? inferFeedbackTitle(embedSummary.body ?? "", tone);
  const body = embedSummary.body ?? "Details below.";
  const container = buildFeedbackContainer({ tone, title, body });
  const nextComponents = [container, ...components];
  return {
    ...options,
    components: nextComponents,
    flags: (options.flags ?? 0) | MessageFlagsBitField.Flags.IsComponentsV2,
  };
}

export function applyFeedbackToInteraction(interaction: {
  reply?: (...args: any[]) => any;
  editReply?: (...args: any[]) => any;
  followUp?: (...args: any[]) => any;
  update?: (...args: any[]) => any;
}): void {
  const wrap = (method: "reply" | "editReply" | "followUp" | "update") => {
    const original = interaction[method];
    if (!original) return;
    interaction[method] = (options: any, ...rest: any[]) => {
      if (typeof options === "string") {
        return original.call(interaction, applyFeedbackToMessageOptions({ content: options }), ...rest);
      }
      if (options && typeof options === "object") {
        return original.call(interaction, applyFeedbackToMessageOptions(options), ...rest);
      }
      return original.call(interaction, options, ...rest);
    };
  };

  wrap("reply");
  wrap("editReply");
  wrap("followUp");
  wrap("update");
}

let structuresPatched = false;

function wrapPrototypeMethod<T extends object>(
  proto: T,
  method: keyof T,
): void {
  const original = proto[method];
  if (typeof original !== "function") return;
  const fn = original as (...args: any[]) => any;
  if ((fn as any).__feedbackWrapped) return;

  const wrapped = function (this: unknown, options: any, ...rest: any[]) {
    if (typeof options === "string") {
      return fn.call(this, applyFeedbackToMessageOptions({ content: options }), ...rest);
    }
    if (options && typeof options === "object") {
      return fn.call(this, applyFeedbackToMessageOptions(options), ...rest);
    }
    return fn.call(this, options, ...rest);
  };
  (wrapped as any).__feedbackWrapped = true;
  (proto as any)[method] = wrapped;
}

export function applyFeedbackToDiscordStructures(): void {
  if (structuresPatched) return;
  structuresPatched = true;

  wrapPrototypeMethod(Message.prototype, "reply");
  wrapPrototypeMethod(Message.prototype, "edit");
  if (BaseGuildTextChannel?.prototype) {
    wrapPrototypeMethod(BaseGuildTextChannel.prototype, "send");
  }
  if (ThreadChannel?.prototype) {
    wrapPrototypeMethod(ThreadChannel.prototype, "send");
  }
  if (DMChannel?.prototype) {
    wrapPrototypeMethod(DMChannel.prototype, "send");
  }
}
