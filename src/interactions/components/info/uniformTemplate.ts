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
 * Helper to build a uniform panel (combat/ceremonial/etc.) using Components V2.
 * Provide the markdown copy + optional button and image and this returns a ContainerBuilder ready to send.
 */
export function buildUniformPanel(template: UniformPanelTemplate): ContainerBuilder {
  const container = new ContainerBuilder();
  const section = new SectionBuilder();

  section.addTextDisplayComponents(new TextDisplayBuilder().setContent(template.heading));

  template.body.forEach((text) => {
    section.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  });

  if (template.toggle) {
    const button = new ButtonBuilder()
      .setCustomId(template.toggle.customId)
      .setLabel(template.toggle.label)
      .setStyle(template.toggle.style ?? ButtonStyle.Secondary)
      .setDisabled(Boolean(template.toggle.disabled));
    section.setButtonAccessory(button);
  }

  container.addSectionComponents(section);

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
