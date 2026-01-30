import { UniformVariant } from "../types";
import { buildUniformPanel } from "../../info/uniformTemplate";

const wrap = (lines: string[]) => [lines.join("\n")];
const heading = "# Clubs Company";
const formalToggle = {
  customId: "uniform_formal_clubs",
  label: "View Formal Uniform",
};
const galleryImages = {
  pilot: [
    { url: "https://picsum.photos/seed/clubs-pilot-1/512/768", description: "Clubs Pilot" },
  ],
  aircrew: [
    { url: "https://picsum.photos/seed/clubs-aircrew-1/512/768", description: "Clubs Aircrew" },
  ],
  convoy: [
    { url: "https://picsum.photos/seed/clubs-convoy-1/512/768", description: "Clubs Convoy" },
  ],
  formal: [
    { url: "https://picsum.photos/seed/clubs-formal-1/512/768", description: "Clubs Formal" },
  ],
};

export const clubsUniforms: UniformVariant[] = [
  {
    customId: "uniform_clubs_pilot",
    label: "Pilot",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Flight (Pilot)`,
        body: wrap([
          "**Uniform**: Flight Suit - Sage/Green",
          "**Helmet**: HGU or INTEL Flight - Sage",
          "> NVG mount approved for night sorties",
          "> Visor down during rotor ops",
          "**Headgear / Face**:",
          "> Aviation headset or boom mic",
          "> O2 mask optional",
          "**Vest**: Aircrew survival vest - Sage/Green",
          "> Radio + med pouch + signal panel",
          "**Backpack**: Small assault/medic pack - Green",
          "**Belt**: Rigger/Rescue - Sage/Green",
          "**Notes**: Secure loose items; kneeboard/tablet ready for ATC calls.",
        ]),
        gallery: galleryImages.pilot,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_clubs_aircrew",
    label: "Aircrew",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Crew Chief / Door Gunner`,
        body: wrap([
          "**Uniform**: G3 Combat - Ranger Green",
          "**Helmet**: INTEL Rail 3.0 Ballistic - Ranger Green",
          "> Dual NVGs",
          "> Battery Power Supply",
          "**Headgear / Face**:",
          "> Profile NVGs",
          "> Ski mask - Ranger Green",
          "> Any COMSET (not IV)",
          "**Vest**: MPC 2.0 - Ranger Green",
          "> ATAK",
          "> Radio + door-gunner ammo",
          "**Backpack**: Minimal-sized - Green",
          "**Belt**: Task Force - Green",
          "**Notes**: Gloves and eye pro required while on the gun.",
        ]),
        gallery: galleryImages.aircrew,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_clubs_convoy",
    label: "Convoy",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Convoy / Driver`,
        body: wrap([
          "**Uniform**: G3 Combat - Varicam Arid/Coyote",
          "**Helmet**: INTEL Rail 3.0 Ballistic - Coyote",
          "> NVG mount ready for night moves",
          "**Headgear / Face**:",
          "> Eye pro mandatory",
          "> Any COMSET (not IV)",
          "**Vest**: SPC 2.0 - Coyote with radio",
          "> Add tool/repair pouch",
          "**Backpack**: Minimal-sized - Arid/Coyote",
          "**Belt**: Task Force - Arid/Coyote",
          "**Notes**: Kneepads required; keep hearing protection on.",
        ]),
        gallery: galleryImages.convoy,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_clubs_formal",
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
          "**Notes**: No aviation gear or NVGs on parade.",
        ]),
        gallery: galleryImages.formal,
        toggle: {
          customId: "uniform_operational_clubs",
          label: "Back to Operational",
        },
      }),
  },
];
