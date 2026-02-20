/**
 * @file src/commands/utilities/add.ts
 * @description Implements the add command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { ApplicationCommandOptionType, PermissionFlagsBits } from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import { OFFICER_DOC_SECTION_CHOICES } from "../../utils/officerDocuments";

export default class AddCommand extends Command {
    /**
 * @description Initializes AddCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "add",
      description: "Add documents and other resources.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "document",
          description: "Add an officer document to a section.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "section",
              description: "Which section this document belongs to",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: OFFICER_DOC_SECTION_CHOICES,
            },
            {
              name: "title",
              description: "Document title",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "description",
              description: "Short description shown under the title",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "link",
              description: "Link to the document",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
      ],
    });
  }
}
