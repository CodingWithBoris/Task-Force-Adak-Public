/**
 * @file src/interactions/buttons/equipmentButtons.ts
 * @description Defines interaction handling for equipment buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
// src/interactions/buttons/equipmentButtons.ts
import {
  ButtonInteraction,
  MessageFlagsBitField,
  ContainerBuilder,
  TextDisplayBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SeparatorBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  InteractionReplyOptions,
  InteractionEditReplyOptions,
  InteractionUpdateOptions,
} from "discord.js";

type EquipmentKey =
  | "commander"
  | "squadLeader"
  | "rifleman"
  | "grenadier"
  | "medic"
  | "sniper"
  | "marksman"
  | "pilot"
  | "logistics";

type ClassRoleMap = Partial<Record<EquipmentKey, string>>;

interface EquipmentPanelData {
  label: string;
  title: string;
  body: string[];
  image?: string;
}

const sharedWeaponsText =
  "# Weapons\nYou are authorized to use any **5.45mm or 5.56mm chambered weapons**. You may only equip optics up to a **maximum of 4x magnification**.";

const sharedGrenadeLoadout =
  "# Loadout Requirements\nYou must carry a majority of the squad’s grenades/signals. Recommended loadout includes:\n- **10–12 magazines**\n- **6–8 vitamins**\n- **3 flares**\n- **3 smoke grenades**\n- **3 fragmentation grenades**\n- Binoculars\n- Range Finder";

const equipmentPanels: Record<EquipmentKey, EquipmentPanelData> = {
  commander: {
    label: "Commander",
    title: "Commander Class",
    body: [sharedWeaponsText, sharedGrenadeLoadout],
    image:
      "https://cdn.discordapp.com/attachments/1371898164612956236/1378049796903796888/image.png",
  },
  squadLeader: {
    label: "Squad Leader",
    title: "Squad Leader Class",
    body: [sharedWeaponsText, sharedGrenadeLoadout],
    image:
      "https://cdn.discordapp.com/attachments/1371898164612956236/1378049796903796888/image.png",
  },
  rifleman: {
    label: "Rifleman",
    title: "Rifleman Class",
    body: [
      sharedWeaponsText,
      "# Loadout Requirements\nYou must carry a majority of the squad’s ammunition. Recommended loadout includes:\n- **10–12 magazines**\n- **6–8 vitamins**\n- Remaining space dedicated to grenades, Binoculars, Range finder\n\nBackpack contents should be ammo focused.",
    ],
    image:
      "https://cdn.discordapp.com/attachments/1371898164612956236/1378051218726715442/image.png",
  },
  grenadier: {
    label: "Grenadier",
    title: "Grenadier Class",
    body: [sharedWeaponsText, sharedGrenadeLoadout],
    image:
      "https://cdn.discordapp.com/attachments/1371898164612956236/1378049796903796888/image.png",
  },
  medic: {
    label: "Medic",
    title: "Medic Class",
    body: [
      sharedWeaponsText,
      "# Loadout Requirements\nYou must carry the majority of the squad’s medical supplies. Recommended loadout includes:\n- **10–12 magazines**\n- **6–8 vitamins**\n- All remaining space dedicated to medical gear\n\nBackpack contents should be medical only.",
    ],
    image:
      "https://cdn.discordapp.com/attachments/1371898164612956236/1378053432337891530/image.png",
  },
  sniper: {
    label: "Sniper",
    title: "Sniper Class",
    body: [
      "## Authorized Weapons\n- **Hecate II**\n- **L115A3**\n- **M2010**\n- **M24**",
      "# Loadout Requirements\nOperate independently with ample ammunition and medical supplies. Avoid grenades but carry at least one flare or smoke for extraction. Don't forget the Binoculars and Range Finders\nPlan for self-sufficiency and stealth.",
    ],
    image:
      "https://cdn.discordapp.com/attachments/1371898164612956236/1378057291160490264/image.png",
  },
  marksman: {
    label: "Marksman",
    title: "Marksman Class",
    body: [
      "# Weapons\nUse any long-barrel **5.45mm/5.56mm** platform as well as the **M110(A3)**.\n Don't forget the Binoculars and Range Finder",
    ],
    image:
      "https://cdn.discordapp.com/attachments/1368640721787293817/1378065676261920809/image.png",
  },
  pilot: {
    label: "Pilot",
    title: "Pilot Class",
    body: [
      sharedWeaponsText,
      "# Loadout Requirements\nPilots rarely need heavy ammo but must carry:\n- **1x Flare**\n- **1x Smoke Grenade**\nOptional extras include a few magazines and vitamins.",
    ],
    image:
      "https://cdn.discordapp.com/attachments/1371898164612956236/1378058160308359198/image.png",
  },
  logistics: {
    label: "Logistics",
    title: "Logistics Officer Class",
    body: [
      sharedWeaponsText,
      "# Loadout Requirements\nResponsible for supplies—carry:\n- **1x Flare**\n- **1x Smoke Grenade**\n- Additional magazines/vitamins as needed",
    ],
    image:
      "https://cdn.discordapp.com/attachments/1371898164612956236/1378058160308359198/image.png",
  },
};

const equipmentOrder: EquipmentKey[] = [
  "commander",
  "squadLeader",
  "rifleman",
  "grenadier",
  "medic",
  "sniper",
  "marksman",
  "pilot",
  "logistics",
];

export type EquipmentPanelExport = {
  key: EquipmentKey;
  label: string;
  title: string;
  body: string[];
  image?: string;
};

/**
 * @description Retrieves equipment panels for export for interaction handling.
 * @returns Returns the computed result for this routine.
 */
export function getEquipmentPanelsForExport(): EquipmentPanelExport[] {
  return equipmentOrder.map((key) => {
    const panel = equipmentPanels[key];
    return {
      key,
      label: panel.label,
      title: panel.title,
      body: panel.body,
      image: panel.image,
    };
  });
}

/**
 * @description Handles class name for interaction handling.
 * @param name - Input name required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeClassName(name: string): string {
  return name.toLowerCase().replace(/[^a-z]/g, "");
}

/**
 * @description Handles name to equipment key for interaction handling.
 * @param name - Input name required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function classNameToEquipmentKey(name: string): EquipmentKey | null {
  const normalized = normalizeClassName(name);
  switch (normalized) {
    case "commander":
      return "commander";
    case "squadleader":
      return "squadLeader";
    case "rifleman":
      return "rifleman";
    case "grenadier":
      return "grenadier";
    case "medic":
      return "medic";
    case "sniper":
      return "sniper";
    case "marksman":
    case "marksmen":
      return "marksman";
    case "pilot":
      return "pilot";
    case "logistics":
    case "logisticsofficer":
      return "logistics";
    default:
      return null;
  }
}

/**
 * @description Builds class role map for interaction handling.
 * @param classRoles - Input class roles required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildClassRoleMap(classRoles?: Record<string, string>): ClassRoleMap {
  if (!classRoles) return {};
  return Object.entries(classRoles).reduce<ClassRoleMap>((acc, [name, roleId]) => {
    const key = classNameToEquipmentKey(name);
    if (key) acc[key] = roleId;
    return acc;
  }, {});
}

/**
 * @description Builds nav rows for interaction handling.
 * @param active - Input active required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildNavRows(active?: EquipmentKey): Array<ActionRowBuilder<ButtonBuilder>> {
  const navButtons = equipmentOrder.map((key) =>
    new ButtonBuilder()
      .setCustomId(`equipment_show_${key}`)
      .setLabel(equipmentPanels[key].label)
      .setStyle(key === active ? ButtonStyle.Primary : ButtonStyle.Secondary),
  );

  const rows: Array<ActionRowBuilder<ButtonBuilder>> = [];
  for (let i = 0; i < navButtons.length; i += 5) {
    rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(...navButtons.slice(i, i + 5)));
  }
  return rows;
}

/**
 * @description Builds equipment chooser container for interaction handling.
 * @returns Returns the computed result for this routine.
 */
export function buildEquipmentChooserContainer(): ContainerBuilder {
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent("Select a class to view the guns and equipment guidance."),
  );
  buildNavRows().forEach((row) => container.addActionRowComponents(row));
  return container;
}

/**
 * @description Builds equipment container for interaction handling.
 * @param active - Input active required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildEquipmentContainer(active: EquipmentKey): ContainerBuilder {
  const data = equipmentPanels[active] ?? equipmentPanels.commander;
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${data.title}`),
  );

  data.body.forEach((text) =>
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(text)),
  );

  if (data.image) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(data.image).setDescription(data.title),
      ),
    );
  }

  const separator = new SeparatorBuilder().setDivider(true).setSpacing(1);
  container.addSeparatorComponents(separator);

  buildNavRows(active).forEach((row) => container.addActionRowComponents(row));

  return container;
}

/**
 * @description Resolves equipment key by roles for interaction handling.
 * @param interaction - Input interaction required to resolve runtime values.
 * @param classRoles - Input class roles required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
export function resolveEquipmentKeyByRoles(
  interaction: ButtonInteraction,
  classRoles?: Record<string, string>,
): EquipmentKey | null {
  const member: any = interaction.member;
  const roleCache = member?.roles?.cache;
  if (!roleCache) return null;

  const classRoleMap = buildClassRoleMap(classRoles);
  for (const key of equipmentOrder) {
    const roleId = classRoleMap[key];
    if (roleId && roleCache.has(roleId)) {
      return key;
    }
  }

  return null;
}

/**
 * @description Handles equipment panel for interaction handling.
 * @param interaction - Input interaction required to run this routine.
 * @param key - Input key required to run this routine.
 * @param mode - Input mode required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function openEquipmentPanel(
  interaction: ButtonInteraction,
  key: EquipmentKey | null = "commander",
  mode: "reply" | "edit" = "reply",
): Promise<void> {
  const container = key ? buildEquipmentContainer(key) : buildEquipmentChooserContainer();
  const basePayload = {
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
    components: [container],
  };

  if (mode === "reply") {
    await interaction.reply({ ...basePayload, ephemeral: true } as InteractionReplyOptions);
  } else {
    await interaction.editReply(basePayload as InteractionEditReplyOptions);
  }
}

/**
 * @description Handles equipment button for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEquipmentButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const key = interaction.customId.replace("equipment_show_", "") as EquipmentKey;
  if (!equipmentPanels[key as EquipmentKey]) {
    await interaction.reply({
      content: "That equipment panel is not available.",
      ephemeral: true,
    });
    return;
  }

  await interaction.update({
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
    components: [buildEquipmentContainer(key as EquipmentKey)],
  } as InteractionUpdateOptions);
}
