import { Attachment, CacheType, ChatInputCommandInteraction } from "discord.js";
import fs from "fs/promises";
import path from "path";
import EidProfileModel from "../../base/schemas/EidProfile";
import { buildPersonaName, normalizePersona } from "./eid";
import {
  assertSizeWithinLimit,
  fetchBufferWithLimit,
  FileTooLargeError,
  formatBytes,
  MAX_INBOUND_FILE_BYTES,
} from "../fileLimits";

type EidSetupKind = "military" | "civi" | "hunter" | "opfor";
type EidSetupCivilian = {
  sex: string;
  dateOfBirth: string;
  placeOfBirth: string;
};

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function resolvePhotoExtension(sourceUrl: string, contentType?: string | null): string {
  const type = contentType?.toLowerCase() ?? "";
  if (type.startsWith("image/")) {
    const ext = type.split("/")[1];
    if (ext === "jpeg") return "jpg";
    if (ext === "svg+xml") return "svg";
    return ext;
  }
  const parsed = new URL(sourceUrl);
  const match = parsed.pathname.match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toLowerCase() : "png";
}

async function downloadToLocal(
  userId: string,
  kind: EidSetupKind,
  sourceUrl: string,
  contentType?: string | null
): Promise<string> {
  const { buffer, contentType: fetchedType } = await fetchBufferWithLimit(sourceUrl, MAX_INBOUND_FILE_BYTES);
  const ext = resolvePhotoExtension(sourceUrl, contentType ?? fetchedType);
  const dir = path.join(process.cwd(), "assets", "eid", "photos");
  await fs.mkdir(dir, { recursive: true });
  const filename = `${userId}-${kind}.${ext}`;
  const outPath = path.join(dir, filename);
  await fs.writeFile(outPath, buffer);
  return path.join("assets", "eid", "photos", filename);
}

export async function handleEidSetup(
  interaction: ChatInputCommandInteraction<CacheType>,
  kind: EidSetupKind,
  civilian?: EidSetupCivilian
): Promise<void> {
  const firstName = interaction.options.getString("first", true).trim();
  const lastName = interaction.options.getString("last", true).trim();
  const photoUrlInput = interaction.options.getString("photo", false)?.trim();
  const photoFile = interaction.options.getAttachment("photo_file", false) as Attachment | null;

  if (!firstName || !lastName) {
    await interaction.reply({
      content: "Please provide both a first name and a last name.",
      ephemeral: true,
    });
    return;
  }

  if (!photoUrlInput && !photoFile) {
    await interaction.reply({
      content: "Provide a photo link or upload an image file.",
      ephemeral: true,
    });
    return;
  }

  if (photoUrlInput && !isValidHttpUrl(photoUrlInput)) {
    await interaction.reply({
      content: "The photo must be a valid http(s) link to an image.",
      ephemeral: true,
    });
    return;
  }

  let storedPhotoPath: string;
  try {
    if (photoFile) {
      if (typeof photoFile.size === "number") {
        assertSizeWithinLimit(photoFile.size, MAX_INBOUND_FILE_BYTES);
      }
      if (photoFile.contentType && !photoFile.contentType.startsWith("image/")) {
        await interaction.reply({
          content: "That attachment is not an image. Please upload an image file.",
          ephemeral: true,
        });
        return;
      }
      storedPhotoPath = await downloadToLocal(
        interaction.user.id,
        kind,
        photoFile.url,
        photoFile.contentType ?? null
      );
    } else {
      storedPhotoPath = await downloadToLocal(interaction.user.id, kind, photoUrlInput as string, null);
    }
  } catch (err) {
    if (err instanceof FileTooLargeError) {
      await interaction.reply({
        content: `File too large. Max size is ${formatBytes(MAX_INBOUND_FILE_BYTES)}.`,
        ephemeral: true,
      });
      return;
    }
    await interaction.reply({
      content: "Failed to download the photo. Please try a different image.",
      ephemeral: true,
    });
    return;
  }

  const personaName = buildPersonaName(firstName, lastName);
  const personaKey = normalizePersona(personaName);
  const updatePath = `profiles.${kind}`;
  const personaPath = `personas.${kind}.${personaKey}`;

  await EidProfileModel.findOneAndUpdate(
    { userId: interaction.user.id },
    {
      $set: {
        [`${updatePath}.firstName`]: firstName,
        [`${updatePath}.lastName`]: lastName,
        [`${updatePath}.photoUrl`]: storedPhotoPath,
        [`${personaPath}.persona`]: personaName,
        [`${personaPath}.firstName`]: firstName,
        [`${personaPath}.lastName`]: lastName,
        [`${personaPath}.photoUrl`]: storedPhotoPath,
        ...(civilian
          ? {
              [`${personaPath}.civilian.sex`]: civilian.sex,
              [`${personaPath}.civilian.dateOfBirth`]: civilian.dateOfBirth,
              [`${personaPath}.civilian.placeOfBirth`]: civilian.placeOfBirth,
            }
          : {}),
      },
      $setOnInsert: { firstName, lastName, photoUrl: storedPhotoPath },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).exec();

  await interaction.reply({
    content:
      `Saved your ${kind.toUpperCase()} EID profile.\n` +
      `• Name: ${firstName} ${lastName}\n` +
      `• Photo: stored locally`,
    ephemeral: true,
  });
}
