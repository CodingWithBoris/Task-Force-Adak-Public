/**
 * @file src/commands/lore/lore.ts
 * @description Implements the lore command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { ApplicationCommandOptionType } from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";

export default class LoreCommand extends Command {
    /**
 * @description Initializes LoreCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "lore",
      description: "Lore theater management.",
      category: Category.Moderation,
      default_member_permissions: BigInt(0),
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "start",
          description: "Start a new lore theater thread.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "theater",
              description: "Theater name",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "summary",
              description: "Optional summary for the opening post",
              type: ApplicationCommandOptionType.String,
              required: false,
            },
          ],
        },
        {
          name: "update",
          description: "Update fields for a lore theater document.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "theater_id",
              description: "Lore theater thread ID",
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
                { name: "Theater Name", value: "theater_name" },
                { name: "Lore Version", value: "lore_version" },
                { name: "Lore Creation Date", value: "lore_date" },
                { name: "Approval", value: "approval_label" },
                { name: "Security Classification", value: "security_label" },
                { name: "Status", value: "status_label" },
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
          description: "Add values to list fields on a lore theater.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "theater_id",
              description: "Lore theater thread ID",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "field",
              description: "List field to add to",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: [
                { name: "Involved Factions", value: "factions" },
                { name: "Writers", value: "writers" },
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
          description: "Remove values from list fields on a lore theater.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "theater_id",
              description: "Lore theater thread ID",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "field",
              description: "List field to remove from",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: [
                { name: "Involved Factions", value: "factions" },
                { name: "Writers", value: "writers" },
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
        {
          name: "member",
          description: "Manage lore theater members.",
          type: ApplicationCommandOptionType.SubcommandGroup,
          options: [
            {
              name: "add",
              description: "Add a member to a lore theater.",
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
              description: "Email address for document access",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
        {
          name: "remove",
          description: "Remove a member from a lore theater.",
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
              description: "Email address to remove",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
            },
          ],
        },
        {
          name: "document",
          description: "Manage lore theater documents.",
          type: ApplicationCommandOptionType.SubcommandGroup,
          options: [
            {
              name: "add",
              description: "Add a document to the current lore theater.",
              type: ApplicationCommandOptionType.Subcommand,
              options: [
                {
                  name: "title",
                  description: "Document title",
                  type: ApplicationCommandOptionType.String,
                  required: true,
                },
                {
                  name: "url",
                  description: "Document URL",
                  type: ApplicationCommandOptionType.String,
                  required: true,
                },
              ],
            },
          ],
        },
      ],
    });
  }
}
