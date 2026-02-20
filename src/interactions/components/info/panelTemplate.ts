/**
 * @file src/interactions/components/info/panelTemplate.ts
 * @description Defines interaction handling for panel template, mapping Discord component/modal/select behavior to TF-A business actions.
 */
// src/interactions/components/info/panelTemplate.ts
import {
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
  SeparatorBuilder,
} from "discord.js";

/**
 * Reusable definition for a Components V2 info panel.
 * Fill it out per topic (units, ranks, etc.) and pass to buildInfoPanel.
 */
export interface InfoPanelTemplate {
  title: string;
  description?: string;
  heroImageUrl?: string;
  heroImageAlt?: string;
  thumbnailUrl?: string;
  sections?: InfoPanelSection[];
  footer?: string;
}

export interface InfoPanelSection {
  heading?: string;
  body?: string;
  bullets?: string[];
  button?: InfoPanelSectionButton;
}

export interface InfoPanelSectionButton {
  label: string;
  customId: string;
  style?: ButtonStyle;
}

/**
 * @description Builds info panel template for interaction handling.
 * @param template - Input template required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildInfoPanelTemplate(template: InfoPanelTemplate): ContainerBuilder {
  const container = new ContainerBuilder();

  if (template.heroImageUrl) {
    const headerItem = new MediaGalleryItemBuilder()
      .setURL(template.heroImageUrl)
      .setDescription(template.heroImageAlt || template.title);
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(headerItem));
  }

  const heroSection = new SectionBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${template.title}`),
  );

  if (template.description) {
    heroSection.addTextDisplayComponents(new TextDisplayBuilder().setContent(template.description));
  }

  if (template.thumbnailUrl) {
    heroSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(template.thumbnailUrl));
  }

  const bigDivider = new SeparatorBuilder().setDivider(true).setSpacing(2);
  const standardDivider = new SeparatorBuilder().setDivider(true).setSpacing(1);

  container.addSectionComponents(heroSection);
  container.addSeparatorComponents(bigDivider);

  template.sections?.forEach((section, idx) => {
    if (section.button) {
      const sectionBlock = new SectionBuilder();
      if (section.heading) {
        sectionBlock.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## ${section.heading}`),
        );
      }
      if (section.body) {
        sectionBlock.addTextDisplayComponents(new TextDisplayBuilder().setContent(section.body));
      }
      if (section.bullets && section.bullets.length > 0) {
        const bulletText = section.bullets.map((b) => `-# ${b}`).join("\n");
        sectionBlock.addTextDisplayComponents(new TextDisplayBuilder().setContent(bulletText));
      }

      const button = new ButtonBuilder()
        .setCustomId(section.button.customId)
        .setLabel(section.button.label)
        .setStyle(section.button.style ?? ButtonStyle.Secondary);
      sectionBlock.setButtonAccessory(button);
      container.addSectionComponents(sectionBlock);
    } else {
      if (section.heading) {
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## ${section.heading}`),
        );
      }

      if (section.body) {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(section.body));
      }

      if (section.bullets && section.bullets.length > 0) {
        const bulletText = section.bullets.map((b) => `-# ${b}`).join("\n");
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bulletText));
      }
    }

    if (template.sections && idx < template.sections.length - 1) {
      container.addSeparatorComponents(standardDivider);
    }
  });

  if (template.footer) {
    container.addSeparatorComponents(bigDivider);
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(template.footer));
  }

  return container;
}
