/**
 * @file src/interactions/components/events/eventPanels.ts
 * @description Defines interaction handling for event panels, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from "discord.js";

import { DEFAULT_THUMBNAIL, getPanelCopy } from "./eventPanelCopy";
import { getFormatKind, getFormatTemplate } from "./eventPanelTemplates";
import { getRulesText } from "./eventPanelRules";

/**
 * @description Builds hero section for event handling.
 * @param copy - Input copy required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildHeroSection(copy: ReturnType<typeof getPanelCopy>): SectionBuilder {
  const title = new TextDisplayBuilder().setContent(`# ${copy.displayName}`);
  const summary = new TextDisplayBuilder().setContent(copy.summary);
  const section = new SectionBuilder().addTextDisplayComponents(title).addTextDisplayComponents(summary);
  if (copy.thumbnailUrl) {
    section.setThumbnailAccessory(new ThumbnailBuilder().setURL(copy.thumbnailUrl));
  }
  return section;
}

/**
 * @description Builds event channel hub for event handling.
 * @param channelKey - Input channel key required to build the required output.
 * @param ids - Input ids required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildEventChannelHub(
  channelKey: string,
  ids: { format: string; rules: string },
): ContainerBuilder {
  const copy = getPanelCopy(channelKey);
  const container = new ContainerBuilder();

  if (copy.headerImageUrl) {
    const heroImage = new MediaGalleryItemBuilder().setURL(copy.headerImageUrl);
    if (copy.headerImageDescription) {
      heroImage.setDescription(copy.headerImageDescription);
    }
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(heroImage));
  }

  const separator = new SeparatorBuilder().setDivider(true).setSpacing(2);
  container.addSeparatorComponents(separator).addSectionComponents(buildHeroSection(copy));

  const buttonIntro = new TextDisplayBuilder().setContent(
    "-# Quick Actions\nUse the buttons below to surface the latest format and rule set for this channel.",
  );

  const buttonRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(ids.format).setLabel("View Format").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(ids.rules).setLabel("View Rules").setStyle(ButtonStyle.Secondary),
  );

  container
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
    .addTextDisplayComponents(buttonIntro)
    .addActionRowComponents(buttonRow);

  return container;
}

/**
 * @description Builds event format panel for event handling.
 * @param channelKey - Input channel key required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildEventFormatPanel(channelKey: string): ContainerBuilder {
  const copy = getPanelCopy(channelKey);
  const header = new TextDisplayBuilder().setContent(`# ${copy.displayName} Posting Format`);
  const intro = new TextDisplayBuilder().setContent(copy.formatSummary);
  const formatKind = getFormatKind(channelKey);
  const formatLabel = formatKind.charAt(0).toUpperCase() + formatKind.slice(1);
  const instructions = new TextDisplayBuilder().setContent(
    `-# Copy the ${formatLabel} template below, fill in the blanks, and post it to the appropriate channel.`,
  );
  const template = new TextDisplayBuilder().setContent(`\`\`\`md\n${getFormatTemplate(formatKind)}\n\`\`\``);

  const heroSection = new SectionBuilder().addTextDisplayComponents(header).addTextDisplayComponents(intro);
  const thumbUrl = copy.thumbnailUrl ?? DEFAULT_THUMBNAIL;
  if (thumbUrl) {
    heroSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbUrl));
  }

  const container = new ContainerBuilder();
  if (copy.headerImageUrl) {
    const heroImage = new MediaGalleryItemBuilder().setURL(copy.headerImageUrl);
    if (copy.headerImageDescription) {
      heroImage.setDescription(copy.headerImageDescription);
    }
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(heroImage));
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(2));
  }

  return container
    .addSectionComponents(heroSection)
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
    .addTextDisplayComponents(instructions)
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
    .addTextDisplayComponents(template);
}

/**
 * @description Builds event rules panel for event handling.
 * @param channelKey - Input channel key required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildEventRulesPanel(channelKey: string): ContainerBuilder {
  const copy = getPanelCopy(channelKey);
  const header = new TextDisplayBuilder().setContent(`# ${copy.displayName} Rules & Expectations`);
  const intro = new TextDisplayBuilder().setContent(copy.rulesSummary);
  const heroSection = new SectionBuilder().addTextDisplayComponents(header).addTextDisplayComponents(intro);
  const thumbUrl = copy.thumbnailUrl ?? DEFAULT_THUMBNAIL;
  if (thumbUrl) {
    heroSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbUrl));
  }

  const container = new ContainerBuilder();
  if (copy.headerImageUrl) {
    const heroImage = new MediaGalleryItemBuilder().setURL(copy.headerImageUrl);
    if (copy.headerImageDescription) {
      heroImage.setDescription(copy.headerImageDescription);
    }
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(heroImage));
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(2));
  }

  container.addSectionComponents(heroSection);
  container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(getRulesText(channelKey)));

  return container;
}
