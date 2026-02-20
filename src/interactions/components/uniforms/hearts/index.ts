/**
 * @file src/interactions/components/uniforms/hearts/index.ts
 * @description Defines interaction handling for hearts module, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { UniformVariant } from "../types";
import { buildUniformPanel } from "../../info/uniformTemplate";

/**
 * @description Handles logic for interaction handling.
 * @param lines - Input lines required to run this routine.
 * @returns Returns the computed result for this routine.
 */
const wrap = (lines: string[]) => [lines.join("\n")];
const heading = "# Hearts Company";
const formalToggle = {
  customId: "uniform_formal_hearts",
  label: "View Formal Uniform",
};
const galleryImages = {
  medic: [
    { url: "https://picsum.photos/seed/hearts-medic-1/512/768", description: "Hearts Medic" },
  ],
  logistics: [
    { url: "https://picsum.photos/seed/hearts-logistics-1/512/768", description: "Hearts Logistics" },
  ],
  comms: [
    { url: "https://picsum.photos/seed/hearts-comms-1/512/768", description: "Hearts Comms" },
  ],
  winter: [
    { url: "https://picsum.photos/seed/hearts-winter-1/512/768", description: "Hearts Winter" },
  ],
  urban: [
    { url: "https://picsum.photos/seed/hearts-urban-1/512/768", description: "Hearts Urban" },
  ],
  formal: [
    { url: "https://picsum.photos/seed/hearts-formal-1/512/768", description: "Hearts Formal" },
  ],
};

export const heartsUniforms: UniformVariant[] = [
  {
    customId: "uniform_hearts_medic",
    label: "Medic",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Field Medic`,
        body: wrap([
          "**Uniform**: G3 Combat - Ranger Green",
          "**Helmet**: INTEL Rail 3.0 Ballistic - Ranger Green",
          "> Dual/Quad NVGs",
          "> HALBOC 640-01 + battery pack",
          "**Headgear / Face**:",
          "> Profile NVGs",
          "> Ski mask - Ranger Green",
          "> Any COMSET (not IV)",
          "**Vest**: SPC 2.0 - Ranger Green",
          "> ATAK",
          "> Medical pouches marked red/white",
          "**Backpack**: Medic pack - Green",
          "**Belt**: Task Force - Ranger Green",
          "**Notes**: Carry 2x red smoke and bandages for CASEVAC.",
        ]),
        gallery: galleryImages.medic,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_hearts_logistics",
    label: "Logistics",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Logistics / Supply`,
        body: wrap([
          "**Uniform**: G3 Combat - Varicam Arid/Coyote",
          "**Helmet**: INTEL Rail 3.0 Ballistic - Coyote",
          "> NVG mount ready for night resupply",
          "**Headgear / Face**:",
          "> Eye pro mandatory",
          "> Any COMSET (not IV)",
          "**Vest**: MPC 2.0 - Coyote with radio",
          "> Add tool and repair pouches",
          "**Backpack**: Large ruck - Arid/Coyote",
          "**Belt**: Task Force - Arid/Coyote",
          "**Notes**: Keep toolkit, spare batteries, and ammo resupply ready.",
        ]),
        gallery: galleryImages.logistics,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_hearts_arid",
    label: "Arid",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Arid`,
        body: wrap([
          "**Uniform**: G3 Combat - Varicam Arid/Coyote",
          "**Helmet**: Aegis MT - Coyote",
          "**Vest**: MPC 2.0 - Coyote",
          "**Backpack**: 1476A - Coyote",
          "**Belt**: Task Force - Coyote",
          "**Gloves**: Marksman Mits",
        ]),
        gallery: galleryImages.logistics,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_hearts_comms",
    label: "Comms",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - RTO / Comms`,
        body: wrap([
          "**Uniform**: G3 Combat - Ranger Green",
          "**Helmet**: INTEL Rail 3.0 Ballistic - Ranger Green",
          "> Dual/Quad NVGs",
          "> Battery Power Supply",
          "**Headgear / Face**:",
          "> Profile NVGs",
          "> Ski mask - Ranger Green",
          "> Any COMSET (not IV) with boom mic",
          "**Vest**: SPC 2.0 - Ranger Green",
          "> ATAK with maps/overlays",
          "> Radio routed to left shoulder + long whip",
          "**Backpack**: Minimal-sized - Green with spare batteries",
          "**Belt**: Task Force - Ranger Green",
          "**Notes**: Maintain map board, signal panel, and chemlights for marking.",
        ]),
        gallery: galleryImages.comms,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_hearts_winter",
    label: "Winter",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Winter Camo`,
        body: wrap([
          "**Uniform**: Winter camo (as issued)",
          "**Helmet**: Aegis MT (Urban tan 478)",
          "> Shell exterior accessory: Maritime Helmet cover solid stretch (White)",
          "> Night vision shroud accessory: Profile NVG (stow) or NVGs (PVS-31 Charlie articulate pods + stow mount)",
          "> Peripheral type: Commset V position (AFT)",
          "> Loop face accessory: battery pack",
          "> Loop face accessory: counterweight",
          "> Loop face accessory: HALBOC 640-01",
          "> Patches: any",
          "**Vest**: CVS or MPC.20 (Coyote 498)",
          "> Must include 3x STANAG magazines (or the type of mag your gun uses)",
        ]),
        gallery: galleryImages.winter,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_hearts_urban",
    label: "Urban",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Urban`,
        body: wrap([
          "**Uniform Top**: APC Rapid Long Sleeve shirt - Black",
          "**Uniform Bottom**: Specter U(Brown Grey)",
          "**Helmet**: Aegis MT - All Black",
          "**Vest**: MPC 2.0 - All Black",
          "**Backpack**: 1476A - All Black",
          "**Belt**: Task Force - Ranger Green",
          "**Gloves**: HOG Alpha",
          "**Notes**: Accessories must be black or dark colors.",
        ]),
        gallery: galleryImages.urban,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_hearts_formal",
    label: "Formal",
    showInNav: false,
    category: "formal",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Formal`,
        body: wrap([
          "**Uniform**: G3 Field Varicam Tropic",
          "**Helmet**: None",
          "**Headgear / Face**: Optional beret or glasses",
          "**Vest**: None",
          "**Backpack**: None",
          "**Belt**: Task Force - Black",
          "**Notes**: Keep medical gear stowed; no NVGs or packs on parade.",
        ]),
        gallery: galleryImages.formal,
        toggle: {
          customId: "uniform_operational_hearts",
          label: "Back to Operational",
        },
      }),
  },
];
