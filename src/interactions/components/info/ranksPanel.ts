/**
 * @file src/interactions/components/info/ranksPanel.ts
 * @description Defines interaction handling for ranks panel, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
} from "discord.js";
import IConfig from "../../../base/interfaces/IConfig";

const LEGACY_MENTIONS = {
  O5: "<@&1439680258319319204>",
  O4: "<@&1371898163736219769>",
  O3: "<@&1371898163715113000>",
  O2: "<@&1371898163715112999>",
  O1: "<@&1371898163715112998>",

  SGM: "<@&1371898163715112997>",
  FirstSergeant: "<@&1371898163715112996>",
  MSG: "<@&1371898163715112995>",
  SFC: "<@&1371898163715112994>",

  SSG: "<@&1371898163715112993>",
  SGT: "<@&1371898163715112992>",
  CPL: "<@&1371898163715112991>",
  OCDT: "<@&1371898163702661159>",

  CW5: "<@&1371898163702661157>",
  CW4: "<@&1371898163702661156>",
  CW3: "<@&1371898163702661155>",
  CW2: "<@&1371898163702661154>",
  WO1: "<@&1371898163702661153>",

  SPC: "<@&1371898163702661152>",
  PFC: "<@&1371898163702661151>",
  PV2: "<@&1371898163702661150>",
  E1: "<@&1371898163681693898>",
  PIT: "<@&1439680258239496339>",
  Trainee: "<@&1371898163681693897>",
};

const RANK_KEYS: Record<keyof typeof LEGACY_MENTIONS, string | string[] | null> = {
  O5: ["O-5", "LTC"],
  O4: ["O-4", "MAJ"],
  O3: ["O-3", "CPT"],
  O2: ["O-2", "LT"],
  O1: ["O-1", "2LT"],

  SGM: ["E-9", "SGM", "CSM"],
  FirstSergeant: ["E-8B", "1SG"],
  MSG: ["E-8A", "MSG"],
  SFC: ["E-7", "SFC"],

  SSG: ["E-6", "SSG"],
  SGT: ["E-5", "SGT"],
  CPL: ["E-4B", "CPL"],
  OCDT: ["OCdt", "O. Cdt.", "O_Cdt"],

  CW5: ["CW-5", "CW5"],
  CW4: ["CW-4", "CW4"],
  CW3: ["CW-3", "CW3"],
  CW2: ["CW-2", "CW2"],
  WO1: ["WO-1", "WO1"],

  SPC: ["E-4A", "SPC"],
  PFC: ["E-3", "PFC"],
  PV2: ["E-2", "PV2"],
  E1: ["E-1", "PVT"],
  PIT: ["E-0", "PIT"],
  Trainee: ["Trainee", "T"],
};

/**
 * @description Handles logic for interaction handling.
 * @param config - Input config required to run this routine.
 * @param key - Input key required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function mention(config: IConfig, key: keyof typeof LEGACY_MENTIONS): string {
  const rankKey = RANK_KEYS[key];
  if (rankKey) {
    const mapping = config.rankRoles ?? config.RankSystem ?? {};
    const keysToTry = Array.isArray(rankKey) ? rankKey : [rankKey];
    for (const candidate of keysToTry) {
      if (!candidate) continue;
      const id = mapping[candidate];
      if (id) return `<@&${id}>`;
    }
  }
  return LEGACY_MENTIONS[key];
}

/**
 * @description Builds ranks panel for interaction handling.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildRanksPanel(config: IConfig): ContainerBuilder {
  const separator = new SeparatorBuilder().setDivider(true).setSpacing(1);

  const coText = new TextDisplayBuilder().setContent(
    `# Commissioned Officers
* ${mention(config, "O5")}
 * Leads TF-A. Handles top-level issues. **DM only for urgent battalion matters**
* ${mention(config, "O4")}
 * Deputy to LTC. Supports battalion-wide issues. **DM only for urgent battalion matters**
* ${mention(config, "O3")}
 * Task force leader. Handles company-level issues. **DM for important company matters**
* ${mention(config, "O2")}
 * Assists CPT in company matters. **DM for important company matters**
* ${mention(config, "O1")}
 * Leads a company element. Can be contacted about any issue anytime.`,
  );

  const sncoText = new TextDisplayBuilder().setContent(
    `# Senior NCOs
* ${mention(config, "SGM")}
 * 3rd in command. Contact for serious SNCO issues. **DM only for major battalion issues**
* ${mention(config, "FirstSergeant")}
 * TF-level SNCO. Handles less serious NCO infractions. **DM for company issues**
* ${mention(config, "MSG")}
 * Senior leadership/training NCO. Backup if 1SG is unavailable.
* ${mention(config, "SFC")}
 * 2IC of company formations. First contact for NCO issues. **If none, contact 2LT or higher**
* **Contact Order:** *(SFC -> 2LT -> MSG -> 1SG -> LT -> CPT -> SGM -> MAJ -> LTC)*`,
  );

  const ncoText = new TextDisplayBuilder().setContent(
    `# Non-Commissioned Officers
* ${mention(config, "SSG")}
 * Highest NCO. Handles issues from NCOs below.
* ${mention(config, "SGT")}
 * Often leads squads or works in departments.
* ${mention(config, "CPL")}
 * Junior leader. Entry-level NCO rank.
* ${mention(config, "OCDT")}
 * Officer Cadet. In training for officer corps.
* **Contact Order:** *(OCdt -> CPL -> SGT -> SSG)*`,
  );

  const woText = new TextDisplayBuilder().setContent(
  `# Warrant Officers
*Not officers - technical specialists*
* ${mention(config, "CW5")}
 * Highest WO. Experts in specific skills.
* ${mention(config, "CW4")}
 * Experienced specialists. Optional department roles.
* ${mention(config, "CW3")}
 * Skilled in specialties. Dept optional.
* ${mention(config, "CW2")}
 * Developing specialist. May join departments.
* ${mention(config, "WO1")}
 * Standout enlisted. Entry into specialty ranks.`,
  );

  const enlistedText = new TextDisplayBuilder().setContent(
    `# Enlisted
* ${mention(config, "SPC")}
 * Completed specialization training.
* ${mention(config, "PFC")}
 * Active, frequent event attendee.
* ${mention(config, "PV2")}
 * Generally active member.
* ${mention(config, "E1")}
 * Passed BCT.
* ${mention(config, "PIT")}
 * Awaiting BCT (PIT / E0).`,
  );

  const progressionText = new TextDisplayBuilder().setContent(
    "## Rank Progression\nStart as a trainee. After becoming a Specialist, choose Officer or Warrant path. WOs stay enlisted but act like officers. Officers go through cadet school. At SSG, you may commission. If there are no available officer/NCO billets you remain capped at SSG until a slot opens.",
  );

  const ranksImage = new MediaGalleryItemBuilder()
    .setDescription("Rank Information")
    .setURL(
      "https://cdn.discordapp.com/attachments/1263879894752956549/1366720328629485619/Rank_Structure.png?ex=681b337e&is=6819e1fe&hm=76529d52a0957dcb844bf6c1ecf681314ea51dfa09abdc6aff5d5fc545c15271&",
    );

  return new ContainerBuilder()
    .addTextDisplayComponents(coText)
    .addSeparatorComponents(separator)
    .addTextDisplayComponents(sncoText)
    .addSeparatorComponents(separator)
    .addTextDisplayComponents(ncoText)
    .addSeparatorComponents(separator)
    .addTextDisplayComponents(woText)
    .addSeparatorComponents(separator)
    .addTextDisplayComponents(enlistedText)
    .addSeparatorComponents(separator)
    .addTextDisplayComponents(progressionText)
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(ranksImage));
}
