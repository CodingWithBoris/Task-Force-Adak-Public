/**
 * @file src/commands/utilities/eid.ts
 * @description Implements the eid command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  AutocompleteInteraction,
  CacheType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import {
  FAKE_AS_OPTION,
  NAME_OPTION,
  PERSONA_OPTION,
  RANK_OPTION,
  RealEidKind,
  getEidProfile,
  getPersonaNamesForKind,
} from "../../utils/eid/eid";

const KIND_CHOICES = [
  { name: "Military", value: "military" },
  { name: "Civilian", value: "civi" },
  { name: "Hunter", value: "hunter" },
  { name: "OPFOR", value: "opfor" },
];

export default class EidCommand extends Command {
    /**
 * @description Initializes EidCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "eid",
      description: "Generate fictional identification cards and licenses.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.SendMessages,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "fake",
          description: "Generate a fake ID for roleplay checkpoints",
          type: ApplicationCommandOptionType.Subcommand,
          options: [FAKE_AS_OPTION, PERSONA_OPTION, NAME_OPTION, RANK_OPTION],
        },
        {
          name: "military",
          description: "Generate a fictional military EID",
          type: ApplicationCommandOptionType.Subcommand,
          options: [PERSONA_OPTION, NAME_OPTION, RANK_OPTION],
        },
        {
          name: "civilian",
          description: "Generate a fictional civilian EID",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            PERSONA_OPTION,
            {
              name: "sex",
              description: "Gender (M/F/X)",
              type: ApplicationCommandOptionType.String,
              required: false,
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
              required: false,
            },
            {
              name: "place_of_birth",
              description: "Place of birth",
              type: ApplicationCommandOptionType.String,
              required: false,
              choices: [
                { name: "Adak Island, Alaska, United States", value: "Adak Island, Alaska, United States" },
                { name: "Adak Island, Alaska", value: "Adak Island, Alaska" },
              ],
            },
            {
              name: "photo",
              description: "Override the persona photo with a link",
              type: ApplicationCommandOptionType.String,
              required: false,
            },
            {
              name: "photo_file",
              description: "Override the persona photo with an upload",
              type: ApplicationCommandOptionType.Attachment,
              required: false,
            },
          ],
        },
        {
          name: "hunter",
          description: "Generate a fictional hunter license",
          type: ApplicationCommandOptionType.Subcommand,
          options: [PERSONA_OPTION, NAME_OPTION, RANK_OPTION],
        },
        {
          name: "opfor",
          description: "Generate a fictional OPFOR EID",
          type: ApplicationCommandOptionType.Subcommand,
          options: [PERSONA_OPTION, NAME_OPTION, RANK_OPTION],
        },
        {
          name: "validator",
          description: "Validate whether an EID Doc ID matches a member and details.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            { name: "docid", description: "Doc ID string from the card", type: ApplicationCommandOptionType.String, required: true },
            {
              name: "expires",
              description: "Expiration date from the card (DD/MM/YYYY or DD-MM-YYYY)",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "name",
              description: "Name printed on the card",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "rank",
              description: "Rank printed on the card",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "company",
              description: "Company printed on the card",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "kind",
              description: "Type of EID presented",
              type: ApplicationCommandOptionType.String,
              required: false,
              choices: KIND_CHOICES,
            },
            {
              name: "paygrade",
              description: "Paygrade printed on the card (leave blank to auto-compute from rank)",
              type: ApplicationCommandOptionType.String,
              required: false,
            },
          ],
        },
        {
          name: "renew",
          description: "Renew your most recent EID by updating its expiration date",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            PERSONA_OPTION,
            {
              name: "kind",
              description: "Which EID to renew",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: [
                { name: "Military", value: "military" },
                { name: "Civilian", value: "civi" },
                { name: "Hunter", value: "hunter" },
                { name: "OPFOR", value: "opfor" },
              ],
            },
          ],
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
    const profile = await getEidProfile(interaction.user.id);
    const kinds: RealEidKind[] = ["military", "civi", "hunter", "opfor"];
    const statusLines = kinds
      .map((k) => {
        const personas = profile ? getPersonaNamesForKind(profile, k) : [];
        return `- ${k.toUpperCase()}: ${personas.length ? `ready (${personas.length})` : "setup required"}`;
      })
      .join("\n");

    await interaction.reply({
      content:
        "Use /setup (military/civilian/hunter/opfor) to configure your name/photo, then run /eid.\n\nSetup status:\n" +
        statusLines +
        "\n\nIf any show \"setup required\", run `/setup` for that kind first.",
      ephemeral: true,
    });
  }

    /**
 * @description Handles complete for command processing.
 * @param interaction - Input interaction required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public async AutoComplete(interaction: AutocompleteInteraction<CacheType>): Promise<void> {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== "persona") {
      await interaction.respond([]);
      return;
    }

    const subcommand = interaction.options.getSubcommand(false);
    let kind: RealEidKind | null = null;

    if (subcommand === "military") kind = "military";
    if (subcommand === "civilian") kind = "civi";
    if (subcommand === "hunter") kind = "hunter";
    if (subcommand === "opfor") kind = "opfor";
    if (subcommand === "renew") {
      const chosen = interaction.options.getString("kind", false) as RealEidKind | null;
      kind = chosen ?? "military";
    }
    if (subcommand === "fake") {
      const spoof = interaction.options.getString("spoof", false) as RealEidKind | null;
      kind = spoof ?? "civi";
    }

    const profile = await getEidProfile(interaction.user.id);
    if (!profile) {
      await interaction.respond([]);
      return;
    }

    const allNames = kind
      ? getPersonaNamesForKind(profile, kind)
      : Array.from(
          new Set(
            (["military", "civi", "hunter", "opfor"] as RealEidKind[]).flatMap((k) =>
              getPersonaNamesForKind(profile, k)
            )
          )
        );

    const query = focused.value.toLowerCase();
    const choices = allNames
      .filter((name) => name.toLowerCase().includes(query))
      .slice(0, 25)
      .map((name) => ({ name, value: name }));

    await interaction.respond(choices);
  }
}
