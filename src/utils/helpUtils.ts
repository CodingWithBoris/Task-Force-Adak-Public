import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from "discord.js";
import CustomClient from "../base/classes/CustomClient";
import Command from "../base/classes/Command";

type CommandOption = {
  name: string;
  description?: string;
  type?: number;
  options?: CommandOption[];
};

type HelpSubcommand = {
  displayName: string;
  fullName: string;
  description: string;
};

type HelpEntry = {
  name: string;
  description: string;
  subcommands: HelpSubcommand[];
};

const HELP_PAGE_SIZE = 6;

function normalizeOptions(options: unknown): CommandOption[] {
  return Array.isArray(options) ? (options as CommandOption[]) : [];
}

function extractSubcommands(commandName: string, options: CommandOption[]): HelpSubcommand[] {
  const subcommands: HelpSubcommand[] = [];

  for (const option of options) {
    if (option.type === ApplicationCommandOptionType.Subcommand) {
      const description = option.description ?? "No description provided.";
      subcommands.push({
        displayName: option.name,
        fullName: `${commandName} ${option.name}`,
        description,
      });
      continue;
    }

    if (option.type === ApplicationCommandOptionType.SubcommandGroup && option.options) {
      for (const nested of option.options) {
        if (nested.type !== ApplicationCommandOptionType.Subcommand) continue;
        const description = nested.description ?? "No description provided.";
        const displayName = `${option.name} ${nested.name}`;
        subcommands.push({
          displayName,
          fullName: `${commandName} ${displayName}`,
          description,
        });
      }
    }
  }

  return subcommands;
}

function buildHelpEntries(client: CustomClient): HelpEntry[] {
  const commands = Array.from(client.commands.values()).sort((a: Command, b: Command) =>
    a.name.localeCompare(b.name)
  );

  const entries = new Map<string, HelpEntry>();

  for (const command of commands) {
    const description = command.description || "No description provided.";
    const options = normalizeOptions(command.options);
    const subcommands = extractSubcommands(command.name, options);
    entries.set(command.name, {
      name: command.name,
      description,
      subcommands,
    });
  }

  for (const subcommand of client.subCommands.values()) {
    const [parent, child] = subcommand.name.split(".", 2);
    if (!parent || !child) continue;

    let entry = entries.get(parent);
    if (!entry) {
      entry = {
        name: parent,
        description: "No description provided.",
        subcommands: [],
      };
      entries.set(parent, entry);
    }

    if (!entry.subcommands.some((existing) => existing.displayName === child)) {
      entry.subcommands.push({
        displayName: child,
        fullName: `${parent} ${child}`,
        description: "No description provided.",
      });
    }
  }

  return Array.from(entries.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function formatEntry(entry: HelpEntry): string[] {
  const lines: string[] = [];
  lines.push(`/${entry.name} - ${entry.description}`);
  for (const subcommand of entry.subcommands) {
    lines.push(`  - /${subcommand.fullName}: ${subcommand.description}`);
  }
  return lines;
}

export function buildHelpPage(
  client: CustomClient,
  pageIndex: number,
  userId: string
): { embed: EmbedBuilder; components: ActionRowBuilder<ButtonBuilder>[]; totalPages: number } {
  const entries = buildHelpEntries(client);
  const totalPages = Math.max(1, Math.ceil(entries.length / HELP_PAGE_SIZE));
  const safeIndex = Math.min(Math.max(pageIndex, 0), totalPages - 1);

  const start = safeIndex * HELP_PAGE_SIZE;
  const pageEntries = entries.slice(start, start + HELP_PAGE_SIZE);
  const lines = pageEntries.flatMap(formatEntry);

  const embed = new EmbedBuilder()
    .setTitle("Help")
    .setDescription(lines.join("\n") || "No commands available.")
    .setFooter({
      text: `Page ${safeIndex + 1}/${totalPages} | Use buttons below to navigate.`,
    })
    .setColor(0x2b2d31);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`help_nav:${userId}:${safeIndex}:prev`)
      .setLabel("Prev")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safeIndex === 0),
    new ButtonBuilder()
      .setCustomId(`help_nav:${userId}:${safeIndex}:next`)
      .setLabel("Next")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safeIndex >= totalPages - 1)
  );

  return { embed, components: [row], totalPages };
}
