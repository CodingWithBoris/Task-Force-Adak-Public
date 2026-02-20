/**
 * @file src/utils/officerDocuments.ts
 * @description Provides reusable officer documents utilities that centralize shared helper behavior used throughout TF-A features.
 */
import {
  ActionRowBuilder,
  ApplicationCommandOptionChoiceData,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
} from "discord.js";
import { OfficerDocumentSection } from "../base/schemas/OfficerDocument";

export const OFFICER_DOC_HEADER_IMAGE_URL =
  "https://via.placeholder.com/1200x300?text=Officer+Documents";
const FORMAT_LINKS = [
  {
    label: "OP Brief Format",
    url: "https://docs.google.com/document/d/1I8ERilIax8NnKwvrQ51pdITYMYaFB9Vs4IGqX-eS32c/edit?usp=sharing",
  },
  {
    label: "AAR Format",
    url: "https://docs.google.com/document/d/1qniKSh3SaPk_t8eQZxdzO_LOTWwiq7PJ7YF0Z-SC45A/edit?usp=sharing",
  },
  {
    label: "Document Format",
    url: "https://docs.google.com/document/d/1c9I3Md8btIwccIoiwBYcGkrCFuqlhHgKlGb1mOJq-Jo/edit?usp=sharing",
  },
];

const SECTION_DEFINITIONS: Array<{
  key: OfficerDocumentSection;
  title: string;
  description: string;
  commandLabel: string;
}> = [
  {
    key: "training",
    title: "Training Documents",
    description:
      "If you click this button you will be given all the general training documents that we have made and collected over the last couple of months.\n-# If you mess up using the command then please let <@1059219590724456458> know",
    commandLabel: "Training document",
  },
  {
    key: "event",
    title: "Event Documents",
    description:
      "If you click this button you will see all the event related documents we have made over the past couple of months.\n-# If you mess up using the command then please let <@1059219590724456458> know",
    commandLabel: "Event document",
  },
  {
    key: "company",
    title: "Company/Platoon Documents",
    description:
      "Company and platoon level references, SOPs, and materials.\n-# If you mess up using the command then please let <@1059219590724456458> know",
    commandLabel: "Company/Platoon document",
  },
  {
    key: "other",
    title: "Other Documents",
    description:
      "This section is for documents that we have made but don't really matter to us.\n-# If you mess up using the command then please let <@1059219590724456458> know",
    commandLabel: "Other document",
  },
];

export const OFFICER_DOC_SECTION_CHOICES: ApplicationCommandOptionChoiceData<string>[] =
  SECTION_DEFINITIONS.map((section) => ({
    name: section.commandLabel,
    value: section.key,
  }));

/**
 * @description Retrieves officer doc section label for shared utility behavior.
 * @param section - Input section required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getOfficerDocSectionLabel(section: OfficerDocumentSection): string {
  return SECTION_DEFINITIONS.find((entry) => entry.key === section)?.title ?? "Documents";
}

/**
 * @description Builds officer documents home for shared utility behavior.
 * @returns Returns the computed result for this routine.
 */
export function buildOfficerDocumentsHome(): ContainerBuilder {
  const headerItem = new MediaGalleryItemBuilder()
    .setURL(OFFICER_DOC_HEADER_IMAGE_URL)
    .setDescription("Officer Documents");
  const headerGallery = new MediaGalleryBuilder().addItems(headerItem);

  const introTitle = new TextDisplayBuilder().setContent("# Officer Documents");
  const introBody = new TextDisplayBuilder().setContent(
    "Choose a section below to view documents. Use the buttons to navigate between sections."
  );

  const separator = new SeparatorBuilder().setDivider(true).setSpacing(1);
  const formatsRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    FORMAT_LINKS.map((link) =>
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(link.label).setURL(link.url)
    )
  );

  const container = new ContainerBuilder()
    .addMediaGalleryComponents(headerGallery)
    .addSeparatorComponents(separator)
    .addTextDisplayComponents(introTitle)
    .addTextDisplayComponents(introBody)
    .addSeparatorComponents(separator);

  for (const section of SECTION_DEFINITIONS) {
    const button = new ButtonBuilder()
      .setCustomId(`officer_docs:${section.key}:0`)
      .setLabel(section.title)
      .setStyle(ButtonStyle.Primary);

    const sectionBlock = new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${section.title}`))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(section.description))
      .setButtonAccessory(button);

    container.addSectionComponents(sectionBlock).addSeparatorComponents(separator);
  }

  container.addActionRowComponents(formatsRow);

  return container;
}

/**
 * @description Formats document entry for shared utility behavior.
 * @param title - Input title required to format outgoing content.
 * @param link - Input link required to format outgoing content.
 * @param dateLabel - Input date label required to format outgoing content.
 * @param description - Input description required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
export function formatDocumentEntry(
  title: string,
  link: string,
  dateLabel: string,
  description: string
): string {
  const safeTitle = title.trim() || "Untitled";
  const safeLink = link.trim();
  const safeDescription = description.trim() || "No description provided.";

  return `## [${safeTitle}](${safeLink})\n**\`${dateLabel}\`**\n${safeDescription}`;
}

/**
 * @description Builds officer documents section for shared utility behavior.
 * @param section - Input section required to build the required output.
 * @param entries - Input entries required to build the required output.
 * @param page - Input page required to build the required output.
 * @param totalPages - Input total pages required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildOfficerDocumentsSection(
  section: OfficerDocumentSection,
  entries: Array<{ title: string; link: string; description: string; createdAt: Date }>,
  page: number,
  totalPages: number
): ContainerBuilder {
  const label = getOfficerDocSectionLabel(section);
  const header = new TextDisplayBuilder().setContent(`# ${label}`);
  const pageInfo = new TextDisplayBuilder().setContent(`-# Page ${page + 1} of ${totalPages}`);

  const headerItem = new MediaGalleryItemBuilder()
    .setURL(OFFICER_DOC_HEADER_IMAGE_URL)
    .setDescription(label);
  const headerGallery = new MediaGalleryBuilder().addItems(headerItem);

  const content =
    entries.length === 0
      ? "No documents have been added yet."
      : entries
          .map((entry) =>
            formatDocumentEntry(
              entry.title,
              entry.link,
              entry.createdAt.toISOString().slice(0, 10),
              entry.description
            )
          )
          .join("\n\n");

  const listBlock = new TextDisplayBuilder().setContent(content);
  const separator = new SeparatorBuilder().setDivider(true).setSpacing(1);

  const navRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`officer_docs:${section}:${page}:prev`)
      .setLabel("Prev")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page <= 0),
    new ButtonBuilder()
      .setCustomId(`officer_docs:${section}:${page}:next`)
      .setLabel("Next")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page >= totalPages - 1),
    new ButtonBuilder()
      .setCustomId("officer_docs:home")
      .setLabel("Back")
      .setStyle(ButtonStyle.Primary)
  );

  return new ContainerBuilder()
    .addMediaGalleryComponents(headerGallery)
    .addSeparatorComponents(separator)
    .addTextDisplayComponents(header)
    .addTextDisplayComponents(pageInfo)
    .addSeparatorComponents(separator)
    .addTextDisplayComponents(listBlock)
    .addSeparatorComponents(separator)
    .addActionRowComponents(navRow);
}
