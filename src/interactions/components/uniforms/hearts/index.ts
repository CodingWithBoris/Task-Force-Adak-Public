import { UniformVariant } from "../types";
import { buildUniformPanel } from "../../info/uniformTemplate";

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
