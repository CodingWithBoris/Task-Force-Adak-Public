/**
 * @file src/commands/utilities/config.ts
 * @description Implements the config command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  AutocompleteInteraction,
  CacheType,
  ChatInputCommandInteraction,
  GuildMember,
  PermissionFlagsBits,
} from "discord.js";
import fs from "fs";
import path from "path";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import ConfigSectionModel from "../../base/schemas/ConfigSection";
import logger from "../../utils/logger";
import { loadConfig } from "../../utils/configLoader";

const SECTION_CHOICES = [
  { name: "config", value: "config" },
  { name: "core", value: "core" },
  { name: "moderation", value: "moderation" },
  { name: "department", value: "department" },
  { name: "rank", value: "rank" },
  { name: "training", value: "training" },
  { name: "sheets", value: "sheets" },
  { name: "units", value: "units" },
  { name: "roles", value: "roles" },
  { name: "rge", value: "rge" },
  { name: "cases", value: "cases" },
  { name: "forms", value: "forms" },
  { name: "integrations", value: "integrations" },
  { name: "factions", value: "factions" },
  { name: "channels", value: "channels" },
  { name: "services", value: "services" },
  { name: "secrets", value: "secrets" },
].map((choice) => ({ name: choice.name, value: choice.value }));

/**
 * @description Retrieves section path for command processing.
 * @param section - Input section required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getSectionPath(section: string): string | null {
  if (section === "config") {
    return path.resolve(process.cwd(), "data", "config.json");
  }

  const fileName = `${section}.config.json`;
  return path.resolve(process.cwd(), "data", "config", fileName);
}

/**
 * @description Handles section for command processing.
 * @param section - Input section required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function readSection(section: string): Record<string, any> {
  const sectionPath = getSectionPath(section);
  if (!sectionPath || !fs.existsSync(sectionPath)) return {};
  const raw = fs.readFileSync(sectionPath, "utf-8");
  return JSON.parse(raw) as Record<string, any>;
}

/**
 * @description Handles section for command processing.
 * @param section - Input section required to run this routine.
 * @param data - Input data required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
function writeSection(section: string, data: Record<string, any>): void {
  const sectionPath = getSectionPath(section);
  if (!sectionPath) return;
  fs.writeFileSync(sectionPath, JSON.stringify(data, null, 2), "utf-8");
}

/**
 * @description Handles keys for command processing.
 * @param obj - Input obj required to run this routine.
 * @param prefix - Input prefix required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function flattenKeys(obj: Record<string, any>, prefix = ""): string[] {
  const results: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key;
    results.push(next);
    if (value && typeof value === "object" && !Array.isArray(value)) {
      results.push(...flattenKeys(value as Record<string, any>, next));
    }
  }
  return results;
}

/**
 * @description Retrieves value at path for command processing.
 * @param obj - Input obj required to retrieve the required data.
 * @param pathValue - Input path value required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getValueAtPath(obj: Record<string, any>, pathValue: string | null): any {
  if (!pathValue) return obj;
  const parts = pathValue.split(".").filter(Boolean);
  let current: any = obj;
  for (const part of parts) {
    if (!current || typeof current !== "object") return undefined;
    current = current[part];
  }
  return current;
}

/**
 * @description Sets value at path for command processing.
 * @param obj - Input obj required to apply state updates.
 * @param pathValue - Input path value required to apply state updates.
 * @param value - Input value required to apply state updates.
 * @returns Completes after applying side effects for this routine.
 */
function setValueAtPath(obj: Record<string, any>, pathValue: string, value: any): void {
  const parts = pathValue.split(".").filter(Boolean);
  let current: any = obj;
  for (let i = 0; i < parts.length; i++) {
    const key = parts[i];
    if (i === parts.length - 1) {
      current[key] = value;
      return;
    }
    if (!current[key] || typeof current[key] !== "object") {
      current[key] = {};
    }
    current = current[key];
  }
}

/**
 * @description Parses value for command processing.
 * @param raw - Input raw required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
function parseValue(raw: string): any {
  const trimmed = raw.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed === "null") return null;
  if (!Number.isNaN(Number(trimmed)) && trimmed !== "") return Number(trimmed);
  if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return raw;
    }
  }
  return raw;
}

/**
 * @description Checks whether config permission meets expected conditions for command processing.
 * @param interaction - Input interaction required to evaluate the current condition.
 * @param client - Input client required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function hasConfigPermission(interaction: ChatInputCommandInteraction<CacheType>, client: CustomClient): boolean {
  if (!interaction.inGuild() || !interaction.member) return false;
  if (interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return true;

  const allowed = client.config.configEditorsRoleIds ?? [];
  if (!allowed.length) return false;

  const member = interaction.member as GuildMember;
  return member.roles.cache.some((role) => allowed.includes(role.id));

}

/**
 * @description Logs config edit for command processing.
 * @param client - Input client required to record the operation.
 * @param message - Input message required to record the operation.
 * @returns Completes after applying side effects for this routine.
 */
async function logConfigEdit(client: CustomClient, message: string): Promise<void> {
    const logChannelId = client.config.configEditLogChannelId;
    if (!logChannelId) return;
    try {
      const channel = await client.channels.fetch(logChannelId);
      if (channel && channel.isTextBased() && "send" in channel) {
        await channel.send({ content: message });
      }
    } catch (err) {
      logger.warn("[config] Failed to log config edit", err);
    }
  }

export default class ConfigCommand extends Command {
    /**
 * @description Initializes ConfigCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "config",
      description: "View or update bot configuration.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageGuild,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "get",
          description: "Get a config value.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "section",
              description: "Config section",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: SECTION_CHOICES,
            },
            {
              name: "field",
              description: "Field path inside the section",
              type: ApplicationCommandOptionType.String,
              required: false,
              autocomplete: true,
            },
          ],
        },
        {
          name: "set",
          description: "Set a config value.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "section",
              description: "Config section",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: SECTION_CHOICES,
            },
            {
              name: "field",
              description: "Field path inside the section",
              type: ApplicationCommandOptionType.String,
              required: true,
              autocomplete: true,
            },
            {
              name: "value",
              description: "Value to set",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
        {
          name: "add",
          description: "Add a value to a list.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "section",
              description: "Config section",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: SECTION_CHOICES,
            },
            {
              name: "field",
              description: "Field path inside the section",
              type: ApplicationCommandOptionType.String,
              required: true,
              autocomplete: true,
            },
            {
              name: "value",
              description: "Value to add",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
        {
          name: "remove",
          description: "Remove a value from a list.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "section",
              description: "Config section",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: SECTION_CHOICES,
            },
            {
              name: "field",
              description: "Field path inside the section",
              type: ApplicationCommandOptionType.String,
              required: true,
              autocomplete: true,
            },
            {
              name: "value",
              description: "Value to remove",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
        {
          name: "reload",
          description: "Reload config from disk.",
          type: ApplicationCommandOptionType.Subcommand,
        },
      ],
    });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.inGuild() || !interaction.guild) {
      await interaction.reply({ content: "This command can only be used in a server.", ephemeral: true });
      return;
    }

    const client = this.client as CustomClient;
    if (interaction.guildId !== client.config.guildId) {
      await interaction.reply({ content: "This command is not allowed in this server.", ephemeral: true });
      return;
    }

    if (!hasConfigPermission(interaction, client)) {
      await interaction.reply({ content: "You are not allowed to edit config.", ephemeral: true });
      return;
    }

    const sub = interaction.options.getSubcommand();

    if (sub === "reload") {
      client.config = loadConfig();
      await interaction.reply({ content: "Config reloaded from disk.", ephemeral: true });
      return;
    }

    const section = interaction.options.getString("section", true);
    const field = interaction.options.getString("field");
    const valueRaw = interaction.options.getString("value");

    const sectionData = readSection(section);
    if (!Object.keys(sectionData).length && section !== "config") {
      await interaction.reply({ content: "That config section could not be found on disk.", ephemeral: true });
      return;
    }

    if (sub === "get") {
      const value = getValueAtPath(sectionData, field ?? null);
      const formatted = typeof value === "string" ? value : JSON.stringify(value, null, 2);
      await interaction.reply({ content: `\`/${section}${field ? `.${field}` : ""}\`\n\`\`\`json\n${formatted ?? "(empty)"}\n\`\`\`` , ephemeral: true });
      return;
    }

    if (!field || valueRaw === null) {
      await interaction.reply({ content: "Field and value are required.", ephemeral: true });
      return;
    }

    const parsedValue = parseValue(valueRaw);

    if (sub === "set") {
      setValueAtPath(sectionData, field, parsedValue);
    }

    if (sub === "add" || sub === "remove") {
      const existing = getValueAtPath(sectionData, field);
      if (!Array.isArray(existing)) {
        await interaction.reply({ content: "That field is not a list.", ephemeral: true });
        return;
      }
      if (sub === "add") {
        if (!existing.includes(parsedValue)) {
          existing.push(parsedValue);
        }
      } else {
        const index = existing.findIndex((item) => item === parsedValue || String(item) === String(parsedValue));
        if (index >= 0) {
          existing.splice(index, 1);
        }
      }
      setValueAtPath(sectionData, field, existing);
    }

    writeSection(section, sectionData);

    try {
      await ConfigSectionModel.findOneAndUpdate(
        { _id: section },
        { _id: section, data: sectionData, updatedAt: new Date() },
        { upsert: true }
      );
    } catch (err) {
      logger.error("[config] Failed to update config section in Mongo", err);
    }

    client.config = loadConfig();

    await interaction.reply({ content: `Updated ${section}.${field}`, ephemeral: true });
    await logConfigEdit(client, `${interaction.user.tag} updated ${section}.${field}`);
  }

    /**
 * @description Handles complete for command processing.
 * @param interaction - Input interaction required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public async AutoComplete(interaction: AutocompleteInteraction): Promise<void> {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== "field") return;

    const section = interaction.options.getString("section");
    if (!section) {
      await interaction.respond([]);
      return;
    }

    const data = readSection(section);
    const keys = flattenKeys(data);
    const matches = keys
      .filter((key) => key.toLowerCase().includes(focused.value.toLowerCase()))
      .slice(0, 25)
      .map((key) => ({ name: key, value: key }));

    await interaction.respond(matches);
  }
}
