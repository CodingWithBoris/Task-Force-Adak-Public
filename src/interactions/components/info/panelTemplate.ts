// src/interactions/components/info/panelTemplate.ts
import {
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
}

/**
 * Builds a ContainerBuilder with consistent styling for the information buttons.
 * This keeps the serialization logic in one place so you only worry about content.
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
    if (section.heading) {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${section.heading}`));
    }

    if (section.body) {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(section.body));
    }

    if (section.bullets && section.bullets.length > 0) {
      const bulletText = section.bullets.map((b) => `-# ${b}`).join("\n");
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bulletText));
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
