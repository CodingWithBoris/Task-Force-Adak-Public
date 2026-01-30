import { ApplicationCommandOptionType, PermissionFlagsBits } from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import { OFFICER_DOC_SECTION_CHOICES } from "../../utils/officerDocuments";

export default class RemoveCommand extends Command {
  constructor(client: CustomClient) {
    super(client, {
      name: "remove",
      description: "Remove documents and other resources.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "document",
          description: "Remove an officer document from a section.",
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
          ],
        },
      ],
    });
  }
}
