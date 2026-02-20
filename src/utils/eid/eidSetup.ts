/**
 * @file src/utils/eid/eidSetup.ts
 * @description Provides reusable eid setup utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { Attachment, CacheType, ChatInputCommandInteraction } from "discord.js";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import EidProfileModel from "../../base/schemas/EidProfile";
import { buildPersonaName, normalizePersona } from "./eid";
import {
  fetchBufferWithLimit,
  FileTooLargeError as FetchFileTooLargeError,
} from "../fileLimits";
import { InputValidator } from "../InputValidator";
import {
  ImageValidator,
  FileTooLargeError as ImageFileTooLargeError,
  InvalidImageError,
} from "../ImageValidator";
import { eidGenerationLimiter } from "../RateLimiter";
import logger from "../logger";
import AuditLog from "../AuditLog";

type EidSetupKind = "military" | "civi" | "hunter" | "opfor";
type EidSetupCivilian = {
  sex: string;
  dateOfBirth: string;
  placeOfBirth: string;
};

/**
 * @description Handles and validate image for shared utility behavior.
 * @param userId - Input user id required to run this routine.
 * @param kind - Input kind required to run this routine.
 * @param sourceUrl - Input source url required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function downloadAndValidateImage(
  userId: string,
  kind: EidSetupKind,
  sourceUrl: string,
): Promise<string> {
  const { buffer } = await fetchBufferWithLimit(sourceUrl, 10 * 1024 * 1024);
  const processedBuffer = await ImageValidator.validateAndProcess(buffer);

  const hash = crypto
    .createHash("sha256")
    .update(`${userId}-${kind}-${Date.now()}`)
    .digest("hex");
  const filename = `${hash.substring(0, 16)}.jpg`;

  const dir = path.join(process.cwd(), "assets", "eid", "photos");
  await fs.mkdir(dir, { recursive: true });
  const outPath = path.join(dir, filename);
  await fs.writeFile(outPath, processedBuffer);

  return path.join("assets", "eid", "photos", filename);
}

/**
 * @description Handles eid setup for shared utility behavior.
 * @param interaction - Input interaction required to handle this routine.
 * @param kind - Input kind required to handle this routine.
 * @param civilian - Input civilian required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEidSetup(
  interaction: ChatInputCommandInteraction<CacheType>,
  kind: EidSetupKind,
  civilian?: EidSetupCivilian,
): Promise<void> {
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ ephemeral: true }).catch(() => {});
  }

  const firstName = interaction.options.getString("first", true).trim();
  const lastName = interaction.options.getString("last", true).trim();
  const photoUrlInput = interaction.options.getString("photo", false)?.trim();
  const photoFile = interaction.options.getAttachment("photo_file", false) as Attachment | null;

  const allowed = await eidGenerationLimiter.checkLimit(interaction.user.id, "eid_generation");
  if (!allowed) {
    const waitTime = Math.ceil(
      eidGenerationLimiter.getRemainingTime(interaction.user.id, "eid_generation") / 1000,
    );
    await interaction.editReply({
      content: `Rate limit exceeded. Please wait ${waitTime} seconds before trying again.`,
    });
    return;
  }

  const firstNameValidation = InputValidator.validateName(firstName);
  if (!firstNameValidation.valid) {
    await interaction.editReply({
      content: `Invalid first name: ${firstNameValidation.error}`,
    });
    return;
  }

  const lastNameValidation = InputValidator.validateName(lastName);
  if (!lastNameValidation.valid) {
    await interaction.editReply({
      content: `Invalid last name: ${lastNameValidation.error}`,
    });
    return;
  }

  if (!photoUrlInput && !photoFile) {
    await interaction.editReply({
      content: "Provide a photo link or upload an image file.",
    });
    return;
  }

  if (photoUrlInput) {
    const urlValidation = InputValidator.validateUrl(photoUrlInput);
    if (!urlValidation.valid) {
      await interaction.editReply({
        content: urlValidation.error ?? "The photo must be a valid http(s) link to an image.",
      });
      return;
    }
  }

  let storedPhotoPath: string;
  try {
    if (photoFile) {
      const validation = ImageValidator.validateAttachment(photoFile);
      if (!validation.valid) {
        await interaction.editReply({ content: validation.error! });
        return;
      }

      storedPhotoPath = await downloadAndValidateImage(
        interaction.user.id,
        kind,
        photoFile.url,
      );
    } else {
      storedPhotoPath = await downloadAndValidateImage(
        interaction.user.id,
        kind,
        photoUrlInput as string,
      );
    }
  } catch (err) {
    if (err instanceof ImageFileTooLargeError || err instanceof FetchFileTooLargeError) {
      await interaction.editReply({ content: err.message });
      return;
    }
    if (err instanceof InvalidImageError) {
      await interaction.editReply({ content: err.message });
      return;
    }
    logger.error("[EID] Image processing failed", err);
    await interaction.editReply({
      content: "Failed to process the image. Please try a different file.",
    });
    return;
  }

  const personaName = buildPersonaName(firstName, lastName);
  const personaKey = normalizePersona(personaName);
  const updatePath = `profiles.${kind}`;
  const personaPath = `personas.${kind}.${personaKey}`;
  const userId = interaction.user.id;
  let profile = await EidProfileModel.findOne({ userId }).exec();
  if (!profile) {
    profile = new EidProfileModel({ userId });
  }

  profile.set(`${updatePath}.firstName`, firstName);
  profile.set(`${updatePath}.lastName`, lastName);
  profile.set(`${updatePath}.photoUrl`, storedPhotoPath);

  profile.set(`${personaPath}.persona`, personaName);
  profile.set(`${personaPath}.firstName`, firstName);
  profile.set(`${personaPath}.lastName`, lastName);
  profile.set(`${personaPath}.photoUrl`, storedPhotoPath);
  if (civilian) {
    profile.set(`${personaPath}.civilian.sex`, civilian.sex);
    profile.set(`${personaPath}.civilian.dateOfBirth`, civilian.dateOfBirth);
    profile.set(`${personaPath}.civilian.placeOfBirth`, civilian.placeOfBirth);
  }

  if (!profile.firstName) profile.firstName = firstName;
  if (!profile.lastName) profile.lastName = lastName;
  if (!profile.photoUrl) profile.photoUrl = storedPhotoPath;

  await profile.save();

  await AuditLog.log(
    interaction.user.id,
    "eid_generated",
    {
      kind,
      firstName,
      lastName,
      hasPhoto: true,
    },
    interaction.guildId || undefined,
    interaction.channelId,
  );

  await interaction.editReply({
    content:
      `Saved your ${kind.toUpperCase()} EID profile.\n` +
      `- Name: ${firstName} ${lastName}\n` +
      `- Photo: stored locally`,
  });
}
