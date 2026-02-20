/**
 * @file src/commands/utilities/setup.ts
 * @description Implements the setup command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { ApplicationCommandOptionType, PermissionFlagsBits } from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";

const BASE_REQUIRED_OPTIONS = [
  { name: "first", description: "Your first name", type: ApplicationCommandOptionType.String, required: true },
  { name: "last", description: "Your last name", type: ApplicationCommandOptionType.String, required: true },
];

const BASE_OPTIONAL_OPTIONS = [
  {
    name: "photo",
    description: "Link to the image that should appear on your EID",
    type: ApplicationCommandOptionType.String,
    required: false,
  },
  {
    name: "photo_file",
    description: "Upload the image to use on your EID",
    type: ApplicationCommandOptionType.Attachment,
    required: false,
  },
];

const CIVILIAN_SETUP_OPTIONS = [
  ...BASE_REQUIRED_OPTIONS,
  {
    name: "sex",
    description: "Gender (M/F/X)",
    type: ApplicationCommandOptionType.String,
    required: true,
    choices: [
      { name: "M", value: "M" },
      { name: "F", value: "F" },
      { name: "X", value: "X" },
    ],
  },
  {
    name: "date_of_birth",
    description: "Date of birth (DD/MM/YYYY or DD-MM-YYYY)",
    type: ApplicationCommandOptionType.String,
    required: true,
  },
  {
    name: "place_of_birth",
    description: "Place of birth",
    type: ApplicationCommandOptionType.String,
    required: true,
    choices: [
      { name: "Adak Island, Alaska, United States", value: "Adak Island, Alaska, United States" },
      { name: "Adak Island, Alaska", value: "Adak Island, Alaska" },
    ],
  },
  ...BASE_OPTIONAL_OPTIONS,
];

export default class SetupCommand extends Command {
    /**
 * @description Initializes SetupCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "setup",
      description: "Set up your EID profile (name + photo).",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.SendMessages,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "military",
          description: "Set up your Military EID profile",
          type: ApplicationCommandOptionType.Subcommand,
          options: [...BASE_REQUIRED_OPTIONS, ...BASE_OPTIONAL_OPTIONS],
        },
        {
          name: "civilian",
          description: "Set up your Civilian EID profile",
          type: ApplicationCommandOptionType.Subcommand,
          options: CIVILIAN_SETUP_OPTIONS,
        },
        {
          name: "hunter",
          description: "Set up your Hunter EID profile",
          type: ApplicationCommandOptionType.Subcommand,
          options: [...BASE_REQUIRED_OPTIONS, ...BASE_OPTIONAL_OPTIONS],
        },
        {
          name: "opfor",
          description: "Set up your OPFOR EID profile",
          type: ApplicationCommandOptionType.Subcommand,
          options: [...BASE_REQUIRED_OPTIONS, ...BASE_OPTIONAL_OPTIONS],
        },
      ],
    });
  }
}
