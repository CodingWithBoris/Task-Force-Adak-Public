import { UniformVariant } from "../types";
import { buildUniformPanel } from "../../info/uniformTemplate";

const wrap = (lines: string[]) => [lines.join("\n")];
const heading = "# Spades Company";
const formalToggle = {
  customId: "uniform_formal_spades",
  label: "View Formal Uniform",
};
const galleryImages = {
  temperate: [
    {
      url: "https://cdn.discordapp.com/attachments/1439680261326377174/1455346485821702317/7xmQ8Aj.png?ex=69546489&is=69531309&hm=31fb080be9b92e4f81b8d19eb8fc5000f277d500bd9002e1e08876eef6082bb6&animated=true",
      description: "Spades Forest",
    },
  ],
  arid: [
    {
      url: "https://cdn.discordapp.com/attachments/1439680261326377174/1455346486098530547/VaBTSrD.png?ex=69546489&is=69531309&hm=6062fe482f0a667b6c5c652e0fde1b4e062e97a946d4c1fb06e8cc77d02b8fdc&animated=true",
      description: "Spades Arid",
    },
  ],
  snow: [
    {
      url: "https://cdn.discordapp.com/attachments/1439680261326377174/1455346486371029123/ldDNpfQ.png?ex=69546489&is=69531309&hm=c6c4d2a6f9d494a20c514be64bf8dd488aa57073b9a54276694e1df33fe0cce3&animated=true",
      description: "Spades Snow",
    },
  ],
  urban: [
    {
      url: "https://cdn.discordapp.com/attachments/1439680261326377174/1455346486660563216/1nwWgMa.png?ex=69546489&is=69531309&hm=40765008934b944dea934d1eb294b94507ca99563e37bd912fafcc28d32b6c5a&animated=true",
      description: "Spades urban",
    },
  ],
  formal: [
    {
      url: "https://cdn.discordapp.com/attachments/1439680261326377174/1455346486929002579/WIgB1nl.png?ex=69546489&is=69531309&hm=2ebb5cce3d56bb0b8e57638f90653b5a052e742e6d4c06671319eaa5895d0483&animated=true",
      description: "Spades Formal",
    },
  ],
};

export const spadesUniforms: UniformVariant[] = [
  {
    customId: "uniform_spades_temperate",
    label: "Forest",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Forest Combat`,
        body: wrap([
          "**Uniform**: G3 Combat - Ranger Green/Varicam Tropic",
          "**Helmet**: INTEL Rail 3.0 Ballistic/all AEGIS - Ranger Green",
          "> Dual NVGs",
          "> HALBOC 640-01 + battery pack",
          "**Headgear / Face**:",
          "> Profile NVGs",
          "> Ski mask/Gaiter/Balaclava - Ranger Green",
          "> Any COMSET (not IV)",
          "**Vest**: MPC 2.0/CVS - Ranger Green",
          "> ATAK",
          "> Includes radio + 4-6 mags",
          "**Backpack**: Big-sized - Green",
          "**Belt**: Task Force - Ranger Green",
        ]),
        gallery: galleryImages.temperate,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_spades_arid",
    label: "Arid",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Arid Combat`,
        body: wrap([
          "**Uniform**: G3 Combat - Varicam Arid/Coyote",
          "**Helmet**: INTEL Rail 3.0 Ballistic/all AEGIS - Coyote",
          "> Dual NVGs",
          "> HALBOC 640-01 + battery pack",
          "**Headgear / Face**:",
          "> Profile NVGs",
          "> Ski mask/Gaiter/Balaclava - Coyote",
          "> Any COMSET (not IV)",
          "**Vest**: MPC 2.0/CVS - Coyote",
          "> ATAK",
          "> Radio routed to left shoulder",
          "**Backpack**: Big-sized - Arid/Coyote",
          "**Belt**: Task Force - Arid/Coyote",
        ]),
        gallery: galleryImages.arid,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_spades_snow",
    label: "Snow",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Snow Combat`,
        body: wrap([
          "**Uniform**: Overwhites",
          "**Helmet**: INTEL Rail 3.0 Ballistic/all AEGIS - Flat white/Alpine",
          "> Dual NVGs",
          "> HALBOC 640-01 + battery pack",
          "**Headgear / Face**:",
          "> Profile NVGs/Balistic Glasses",
          "> Ski mask/Gaiter/Balaclava - Flat white/Alpine",
          "> Any COMSET (not IV)",
          "**Vest**: MPC 2.0/CVS - Flat white/Alpine",
          "> ATAK",
          "> Includes radio + tourniquet slots",
          "**Backpack**: Big-sized - Flat white/Alpine",
          "**Belt**: Task Force - Flat white/Alpine",
        ]),
        gallery: galleryImages.snow,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_spades_urban",
    label: "Urban",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Urban Combat`,
        body: wrap([
          "**Uniform**: G3 Combat - Varicam Black",
          "**Helmet**: INTEL Rail 3.0 Ballistic/all AEGIS - Black/Default",
          "> Dual NVGs",
          "> HALBOC 640-01 + battery pack",
          "**Headgear / Face**:",
          "> Profile NVGs/Balistic Glasses",
          "> Ski mask/Gaiter/Balaclava - Black/Default",
          "> Any COMSET (not IV)",
          "**Vest**: MPC 2.0/CVS - Black/Default",
          "> ATAK",
          "> Includes radio + tourniquet slots",
          "**Backpack**: Big-sized - Black/Default",
          "**Belt**: Task Force - Black/Default",
        ]),
        gallery: galleryImages.urban,
        toggle: formalToggle,
      }),
  },
  {
    customId: "uniform_spades_formal",
    label: "Formal",
    showInNav: false,
    category: "formal",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Formal`,
        body: wrap([
          "**Uniform**: G3 Field Varicam Tropic",
          "**Helmet**: Beret, Maroon",
          "**Headgear / Face**: glasses",
          "**Vest**: None",
          "**Backpack**: None",
          "**Belt**: Task Force - Black",
          "**Notes**: Keep gloves simple; no night vision or packs.",
        ]),
        gallery: galleryImages.formal,
        toggle: {
          customId: "uniform_operational_spades",
          label: "Back to Combat",
        },
      }),
  },
];
