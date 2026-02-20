/**
 * @file src/commands/case/case.ts
 * @description Implements the case command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { ApplicationCommandOptionType, PermissionFlagsBits } from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";

export default class CaseCommand extends Command {
    /**
 * @description Initializes CaseCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "case",
      description: "Investigation case management.",
      category: Category.Moderation,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "request",
          description: "Submit an investigation case request.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "type",
              description: "Case type",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: [
                { name: "External", value: "External" },
                { name: "Foreign", value: "Foreign" },
              ],
            },
            {
              name: "target_id",
              description: "Discord User ID or Guild ID",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "reason",
              description: "Reason for the case request",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
        {
          name: "investigator",
          description: "Manage investigator email records.",
          type: ApplicationCommandOptionType.SubcommandGroup,
          options: [
            {
              name: "add",
              description: "Add an investigator email for a Discord ID.",
              type: ApplicationCommandOptionType.Subcommand,
              options: [
                {
                  name: "discord_id",
                  description: "Discord user ID",
                  type: ApplicationCommandOptionType.String,
                  required: true,
                },
                {
                  name: "email",
                  description: "Investigator email address",
                  type: ApplicationCommandOptionType.String,
                  required: true,
                },
              ],
            },
          ],
        },
        {
          name: "update",
          description: "Update fields for a case document.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "case_id",
              description: "Case ID from the forum post or review queue",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "field",
              description: "Field to update",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: [
                { name: "Discord Nickname", value: "discord_nickname" },
                { name: "Discord Username", value: "discord_username" },
                { name: "Roblox Username", value: "roblox_username" },
                { name: "Roblox ID", value: "roblox_id" },
                { name: "Age", value: "age" },
                { name: "Case Version", value: "case_version" },
                { name: "Case Open Date", value: "case_open_date" },
                { name: "Approval", value: "case_approval" },
                { name: "Security Classification", value: "case_security" },
                { name: "Case Status", value: "case_status" },
                { name: "Faction Name", value: "faction_name" },
                { name: "Owner Discord ID", value: "owner_discord_id" },
                { name: "Owner Roblox ID", value: "owner_roblox_id" },
                { name: "Guild ID (Foreign)", value: "guild_id" },
              ],
            },
            {
              name: "value",
              description: "New value",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
        {
          name: "add",
          description: "Add values to list fields on a case.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "case_id",
              description: "Case ID from the forum post or review queue",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "field",
              description: "List field to add to",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: [
                { name: "Current Factions", value: "current_factions" },
                { name: "Guild IDs", value: "guild_ids" },
                { name: "Allegations", value: "allegations" },
              ],
            },
            {
              name: "value",
              description: "Value(s) to add (comma or newline separated)",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
        {
          name: "remove",
          description: "Remove values from list fields on a case.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "case_id",
              description: "Case ID from the forum post or review queue",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "field",
              description: "List field to remove from",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: [
                { name: "Current Factions", value: "current_factions" },
                { name: "Guild IDs", value: "guild_ids" },
                { name: "Allegations", value: "allegations" },
              ],
            },
            {
              name: "value",
              description: "Value(s) to remove (comma or newline separated)",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
      ],
    });
  }
}
