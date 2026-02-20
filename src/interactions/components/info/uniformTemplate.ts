/**
 * @file src/interactions/components/info/uniformTemplate.ts
 * @description Defines interaction handling for uniform template, mapping Discord component/modal/select behavior to TF-A business actions.
 */
// src/interactions/components/info/uniformTemplate.ts
import {
  ContainerBuilder,
  SectionBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ButtonBuilder,
  ButtonStyle,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
} from "discord.js";

export interface UniformPanelTemplate {
  /** Title text (e.g. "# 501st Motorized Infantry - Combat") */
  heading: string;
  /** Additional paragraphs or bullet blocks that should appear under the title */
  body: string[];
  /** Optional toggle button (e.g. "Show Ceremony") */
  toggle?: {
    customId: string;
    label: string;
    style?: ButtonStyle;
    disabled?: boolean;
  };
  /** Optional gallery items to showcase the outfit */
  gallery?: Array<{
    url: string;
    description?: string;
  }>;
  /** Whether to append a divider after the text section (defaults to true) */
  showDivider?: boolean;
}

/**
 * @description Builds uniform panel for interaction handling.
 * @param template - Input template required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildUniformPanel(template: UniformPanelTemplate): ContainerBuilder {
  const container = new ContainerBuilder();
  const textBlocks = [template.heading, ...template.body];
  const textDisplays = textBlocks.map((text) => new TextDisplayBuilder().setContent(text));

  if (template.toggle) {
    const section = new SectionBuilder();
    const sectionBlocks =
      textBlocks.length <= 3
        ? textBlocks
        : [textBlocks[0], textBlocks[1], textBlocks.slice(2).join("\n\n")];

    section.addTextDisplayComponents(
      ...sectionBlocks.map((text) => new TextDisplayBuilder().setContent(text)),
    );

    const button = new ButtonBuilder()
      .setCustomId(template.toggle.customId)
      .setLabel(template.toggle.label)
      .setStyle(template.toggle.style ?? ButtonStyle.Secondary)
      .setDisabled(Boolean(template.toggle.disabled));
    section.setButtonAccessory(button);

    container.addSectionComponents(section);
  } else {
    container.addTextDisplayComponents(...textDisplays);
  }

  if (template.showDivider !== false) {
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
  }

  if (template.gallery?.length) {
    const gallery = new MediaGalleryBuilder();
    template.gallery.forEach((item) => {
      gallery.addItems(
        new MediaGalleryItemBuilder().setURL(item.url).setDescription(item.description ?? template.heading),
      );
    });
    container.addMediaGalleryComponents(gallery);
  }

  return container;
}
