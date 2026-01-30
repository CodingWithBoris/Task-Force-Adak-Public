import { UniformVariant } from "../types";
import { buildUniformPanel } from "../../info/uniformTemplate";

const wrap = (lines: string[]) => [lines.join("\n")];
const galleryImages = {
  forest: [
    {
      url: "https://media.discordapp.net/attachments/1439951589543776307/1445097683877498970/Screenshot_2025-12-01_175803.png?ex=692f1b98&is=692dca18&hm=91a0d7c2df59df7e9e6cb284cb0a01fb02b415a3ad0b32cf242f774675164275&=&format=webp&quality=lossless&width=514&height=587",
      description: "Diamonds Forest Reference",
    },
  ],
  arid: [
    {
      url: "https://media.discordapp.net/attachments/1439951589543776307/1445097684187742368/Screenshot_2025-12-01_175840.png?ex=692f1b98&is=692dca18&hm=665bc9d932dd95d7a4b246637d891030496ff48913225bf60b482474fc9293b3&=&format=webp&quality=lossless&width=479&height=631",
      description: "Diamonds Arid Reference",
    },
  ],
  snow: [
    {
      url: "https://media.discordapp.net/attachments/1439951589543776307/1445097684477415597/Screenshot_2025-12-01_180024.png?ex=692f1b98&is=692dca18&hm=7f218a00ba02267ee6ef5e6755b2bbccd8233acb15917ef5749e48229fa6e061&=&format=webp&quality=lossless&width=462&height=653",
      description: "Diamonds Snow Reference",
    },
  ],
  urban: [
    {
      url: "https://media.discordapp.net/attachments/1439951589543776307/1445097684766691439/Screenshot_2025-12-01_180056.png?ex=692f1b98&is=692dca18&hm=c37ae83b4b3fb24d59f5c5533dbfdfbd1e1d13385283638098ab84966d027b61&=&format=webp&quality=lossless&width=515&height=586",
      description: "Diamonds Urban Reference",
    },
  ],
  formal: [
    {
      url: "https://cdn.discordapp.com/attachments/1439951589543776307/1445471172727804025/image_2025-12-02_184551280-removebg-preview.png?ex=6930776f&is=692f25ef&hm=abe4c0318b8386edcdb68b4427d63b6614724d9004442997628ba99ae2a2412b&",
      description: "Diamonds Formal Uniform",
    },
  ],
};

function buildDiamondStyleUniforms(companyKey: string, companyName: string): UniformVariant[] {
  const heading = `# ${companyName} Company`;
  const formalToggle = {
    customId: `uniform_formal_${companyKey}`,
    label: "View Formal Uniform",
  };

  return [
    {
      customId: `uniform_${companyKey}_recon`,
      label: "Forest",
      build: () =>
        buildUniformPanel({
          heading: `${heading} - Forest Uniform`,
          body: wrap([
            "**Uniform**: G3 Combat - Varicam Tropic",
            "**Helmet**: INTEL Rail 3.0 Ballistic - All Green",
            "> Dual/Quad NVGs",
            "> HALBOC 640-01",
            "> Battery Power Supply",
            "**Headgear / Face**:",
            "> Profile NVGs",
            "> Ski mask - Ranger Green",
            "> Any COMSET (not IV)",
            "**Vest**: MPC 2.0 - All Green",
            "> ATAK",
            "> Includes radio",
            "**Backpack**: Minimal-sized - Green",
            "**Belt**: Task Force - Green",
          ]),
          gallery: galleryImages.forest,
          toggle: formalToggle,
        }),
    },
    {
      customId: `uniform_${companyKey}_raid`,
      label: "Arid",
      build: () =>
        buildUniformPanel({
          heading: `${heading} - Arid Uniform`,
          body: wrap([
            "**Uniform**: G3 Combat - Varicam Tropic",
            "**Helmet**: INTEL Rail 3.0 Ballistic - All Arid/Coyote",
            "> Dual/Quad NVGs",
            "> HALBOC 640-01",
            "> Battery Power Supply",
            "**Headgear / Face**:",
            "> Profile NVGs",
            "> Ski mask - Ranger Arid/Coyote",
            "> Any COMSET (not IV)",
            "**Vest**: MPC 2.0 - All Arid/Coyote",
            "> ATAK",
            "> Includes radio",
            "**Backpack**: Minimal-sized - Arid/Coyote",
            "**Belt**: Task Force - Arid/Coyote",
          ]),
          gallery: galleryImages.arid,
          toggle: formalToggle,
        }),
    },
    {
      customId: `uniform_${companyKey}_stealth`,
      label: "Snow",
      build: () =>
        buildUniformPanel({
          heading: `${heading} - Snow`,
          body: wrap([
            "**Uniform**: Overwhites",
            "**Helmet**: INTEL Rail 3.0 Ballistic - All Arid/Coyote",
            "> Dual/Quad NVGs",
            "> HALBOC 640-01",
            "> Battery Power Supply",
            "**Headgear / Face**:",
            "> Profile NVGs",
            "> Ski mask - Ranger flat white/Alpine",
            "> Any COMSET (not IV)",
            "**Vest**: MPC 2.0 - All flat white/Alpine",
            "> ATAK",
            "> Includes radio",
            "**Backpack**: Minimal-sized - flat white/Alpine",
            "**Belt**: Task Force - flat white/Alpine",
          ]),
          gallery: galleryImages.snow,
          toggle: formalToggle,
        }),
    },
    {
      customId: `uniform_${companyKey}_recon_ghillie`,
      label: "Urban",
      build: () =>
        buildUniformPanel({
          heading: `${heading} - Urban`,
          body: wrap([
            "**Uniform**: G3 Combat Varicam Black",
            "**Helmet**: INTEL Rail 3.0 Ballistic - All Default/Black",
            "> Dual/Quad NVGs",
            "> HALBOC 640-01",
            "> Battery Power Supply",
            "**Headgear / Face**:",
            "> Profile NVGs",
            "> Ski mask - Ranger Default/Black",
            "> Any COMSET (not IV)",
            "**Vest**: MPC 2.0 - All Default/Black",
            "> ATAK",
            "> Includes radio",
            "**Backpack**: Minimal-sized - Default/Black",
            "**Belt**: Task Force - Default/Black",
          ]),
          gallery: galleryImages.urban,
          toggle: formalToggle,
        }),
    },
    {
      customId: `uniform_${companyKey}_formal`,
      label: "Formal",
      showInNav: false,
      category: "formal",
      build: () =>
        buildUniformPanel({
          heading: `${heading} - Formal`,
          body: wrap([
            "**Uniform**: G3 Field Varicam Trpoc",
            "**Helmet**: Nothing",
            "**Headgear / Face**: You are permitted glasses",
            "**Vest**: Nothing",
            "**Backpack**: Nothing",
            "**Belt**: Task Force - Default/Black",
          ]),
          gallery: galleryImages.formal,
          toggle: {
            customId: `uniform_operational_${companyKey}`,
            label: "Back to Combat",
          },
        }),
    },
  ];
}

export const createDiamondStyleUniforms = buildDiamondStyleUniforms;
export const diamondsUniforms = createDiamondStyleUniforms("diamonds", "Diamonds");
