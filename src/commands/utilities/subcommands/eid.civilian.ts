import { CacheType, ChatInputCommandInteraction } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import {
  addMonths,
  CivilianFields,
  createEidAttachment,
  formatDate,
  formatDisplayDate,
  requireEidPersona,
  saveEidRecord,
  toIsoDate,
} from "../../../utils/eid/eid";
import { Attachment } from "discord.js";
import { assertSizeWithinLimit, FileTooLargeError, formatBytes, MAX_INBOUND_FILE_BYTES } from "../../../utils/fileLimits";

export default class EidCivilian extends SubCommand {
  constructor(client: CustomClient) {
    super(client, { name: "eid.civilian" });
  }

  async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.guild) {
      await interaction.reply({
        content: "This command only works inside a server.",
        ephemeral: true,
      });
      return;
    }

    const persona = interaction.options.getString("persona", true);
    const sexOverride = interaction.options.getString("sex", false);
    const dateOfBirthInput = interaction.options.getString("date_of_birth", false);
    const placeOfBirthOverride = interaction.options.getString("place_of_birth", false);
    const photoUrlInput = interaction.options.getString("photo", false)?.trim();
    const photoFile = interaction.options.getAttachment("photo_file", false) as Attachment | null;
    const nationality = "American";
    const number = `${Math.floor(Math.random() * 20001)}`;

    const profile = await requireEidPersona(interaction, "civi", persona);
    if (!profile) return;
    const stored = profile.data.civilian ?? {};

    const dateOfBirthIso = dateOfBirthInput ? toIsoDate(dateOfBirthInput) : stored.dateOfBirth;
    if (!dateOfBirthIso) {
      await interaction.reply({
        content: "Date of birth must be set in /setup or provided in DD/MM/YYYY or DD-MM-YYYY format.",
        ephemeral: true,
      });
      return;
    }

    const sex = sexOverride ?? stored.sex;
    if (!sex) {
      await interaction.reply({
        content: "Sex must be set in /setup or provided with the command.",
        ephemeral: true,
      });
      return;
    }

    const placeOfBirth = placeOfBirthOverride ?? stored.placeOfBirth;
    if (!placeOfBirth) {
      await interaction.reply({
        content: "Place of birth must be set in /setup or provided with the command.",
        ephemeral: true,
      });
      return;
    }

    if (photoFile) {
      try {
        if (typeof photoFile.size === "number") {
          assertSizeWithinLimit(photoFile.size, MAX_INBOUND_FILE_BYTES);
        }
      } catch (err) {
        if (err instanceof FileTooLargeError) {
          await interaction.reply({
            content: `File too large. Max size is ${formatBytes(MAX_INBOUND_FILE_BYTES)}.`,
            ephemeral: true,
          });
          return;
        }
      }
      if (photoFile.contentType && !photoFile.contentType.startsWith("image/")) {
        await interaction.reply({
          content: "That attachment is not an image. Please upload an image file.",
          ephemeral: true,
        });
        return;
      }
    }

    if (photoUrlInput && !isValidHttpUrl(photoUrlInput)) {
      await interaction.reply({
        content: "The photo must be a valid http(s) link to an image.",
        ephemeral: true,
      });
      return;
    }

    const dateOfBirth = formatDisplayDate(dateOfBirthIso);
    const issuedDate = new Date();
    const expiresDate = addMonths(issuedDate, 6);
    const issuedOn = formatDisplayDate(formatDate(issuedDate));
    const expiresOn = formatDisplayDate(formatDate(expiresDate));
    const expiresIso = formatDate(expiresDate);

    const civilianFields: CivilianFields = {
      nationality,
      name: profile.data.firstName,
      surname: profile.data.lastName,
      sex,
      dateOfBirth,
      placeOfBirth,
      issuedOn,
      expiresOn,
      number,
    };

    const { attachment, label, eidNumber, expires, companyName, paygrade, rankLabel, holderName, kind } =
      await createEidAttachment(interaction, {
        kind: "civi",
        profile: profile.data,
        expiresOverride: expiresIso,
        overrides: {
          holderName: profile.personaName,
          companyName: "Civilian",
          paygrade: "N/A",
          rankLabel: "N/A",
          avatarUrl: photoFile?.url ?? photoUrlInput ?? undefined,
        },
        civilianFields,
      });

    await saveEidRecord(interaction.user.id, {
      eidNumber,
      kind,
      companyName,
      paygrade,
      rankLabel,
      expires,
      holderName,
    }, profile.personaKey);

    await interaction.reply({
      content: `Here is your ${label} (fictional) identification card.`,
      files: [attachment],
      ephemeral: true,
    });
  }
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
