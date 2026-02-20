/**
 * @file src/interactions/components/info/unitsPanel.ts
 * @description Defines interaction handling for units panel, mapping Discord component/modal/select behavior to TF-A business actions.
 */
// src/interactions/components/info/unitsPanel.ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
} from "discord.js";
import IConfig from "../../../base/interfaces/IConfig";
import { normalizeCompanyKey } from "../../../utils/unitConfig";
import {
  buildInfoPanelTemplate,
  InfoPanelTemplate,
  InfoPanelSection,
} from "./panelTemplate";

interface CompanySectionDefinition {
  displayName: string;
  configKey: string;
  tagline: string;
  body: string[];
  bullets: string[];
}

type PlatoonSummary = {
  name: string;
  description: string;
};

const COMPANY_PLATOON_BUTTON_PREFIX = "info_units_platoons";

const COMPANY_SECTIONS: CompanySectionDefinition[] = [
  {
    displayName: "Spades",
    configKey: "Spades",
    tagline: "Infantry",
    body: [
      "Ground combat core for BRM5 operations: riflemen, grenadiers, autoriflemen, AT, and squad leads.",
      "Pushes compounds, holds ground, and carries most mission objectives.",
    ],
    bullets: [
      "Runs assaults, security, and defensive holds.",
      "Leans on Diamonds for recon, Clubs for lift/overwatch, and Hearts for sustainment.",
    ],
  },
  {
    displayName: "Clubs",
    configKey: "Clubs",
    tagline: "Aviation & Mobility",
    body: [
      "Air and mobility arm: rotary transport, convoy crews, and movement coordination.",
      "Handles insert/extract, route planning, resupply lifts, and CASEVAC when available.",
    ],
    bullets: [
      "Keeps teams moving with transport, escort, and mobility support.",
      "Maintains flight/vehicle SOPs and helps qualify new pilots/drivers.",
    ],
  },
  {
    displayName: "Diamonds",
    configKey: "Diamonds",
    tagline: "Special Forces",
    body: [
      "Small teams for high-risk tasks: recon, raids, sabotage, and precision objectives.",
      "Often moves ahead of the main force to spot threats and set conditions.",
    ],
    bullets: [
      "Runs stealth insertions, surveillance, and target marking.",
      "Supports precision fire and specialized breach/raid actions.",
    ],
  },
  {
    displayName: "Hearts",
    configKey: "Hearts",
    tagline: "Support",
    body: [
      "Support and sustainment: medics, logistics, and comms (RTO/JTAC as needed).",
      "Keeps the force supplied, treated, and connected throughout the mission.",
    ],
    bullets: [
      "Handles resupply, ammo/medical distribution, and sustainment planning.",
      "Runs casualty response and comms coordination during joint ops.",
    ],
  },
];

const PLATOON_SUMMARIES: Record<string, PlatoonSummary[]> = {
  spades: [
    {
      name: "Spades Company HQ",
      description: "Company leadership, planning, and admin coordination.",
    },
    {
      name: "21st Infantry Assault Platoon",
      description: "Main line infantry element for assaults, clears, and holds.",
    },
  ],
  clubs: [
    {
      name: "Clubs Company HQ",
      description: "Flight and mobility leadership, planning, and coordination.",
    },
    {
      name: "330th luft skvadronen",
      description: "Airlift/escort and mobility support for insert/extract ops.",
    },
  ],
  diamond: [
    {
      name: "Diamond Company HQ",
      description: "Special operations leadership and mission planning.",
    },
    {
      name: "Noble Platoon",
      description: "Recon, raids, and precision tasks ahead of main force.",
    },
  ],
  hearts: [
    {
      name: "Hearts Company HQ",
      description: "Support leadership for sustainment and comms coordination.",
    },
    {
      name: "Semper Vitalis",
      description: "Medical and logistics support; casualty care and sustainment.",
    },
  ],
};

const COMPANY_LABELS: Record<string, string> = {
  spades: "Spades",
  clubs: "Clubs",
  diamond: "Diamond",
  hearts: "Hearts",
};

/**
 * @description Retrieves company mention for interaction handling.
 * @param config - Input config required to retrieve the required data.
 * @param key - Input key required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getCompanyMention(config: IConfig, key: string): string | null {
  const companies = config.companies ?? config.Companies ?? {};
  const target = normalizeCompanyKey(key) ?? key.toLowerCase();
  for (const [label, roleId] of Object.entries(companies)) {
    const normalized = normalizeCompanyKey(label) ?? label.toLowerCase();
    if (normalized === target) {
      return `<@&${roleId}>`;
    }
  }
  return null;
}

/**
 * @description Builds company heading for interaction handling.
 * @param config - Input config required to build the required output.
 * @param section - Input section required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildCompanyHeading(
  config: IConfig,
  section: CompanySectionDefinition
): string {
  const mention = getCompanyMention(config, section.configKey);
  const heading = `${section.displayName} Company - ${section.tagline}`;
  return mention ? `${heading} ${mention}` : heading;
}

/**
 * @description Builds sections for interaction handling.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildSections(config: IConfig): InfoPanelSection[] {
  const sections: InfoPanelSection[] = COMPANY_SECTIONS.map((section) => ({
    heading: buildCompanyHeading(config, section),
    body: section.body.join("\n"),
    bullets: section.bullets,
    button: {
      label: "Platoons",
      customId: `${COMPANY_PLATOON_BUTTON_PREFIX}:${normalizeCompanyKey(section.displayName) ?? section.displayName.toLowerCase()}`,
    },
  }));

  sections.push({
    heading: "Assignments & Transfers",
    body: [
      "Spades: infantry. Clubs: aviation/mobility. Diamonds: special forces. Hearts: support.",
      "New members usually start in Spades unless HQ assigns otherwise.",
      "Transfers go through the destination Company Commander and NCOIC.",
      "Squad/team moves are handled inside each company - ping company staff for internal swaps.",
    ].join("\n"),
  });

  return sections;
}

/**
 * @description Builds units panel for interaction handling.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildUnitsPanel(config: IConfig): ContainerBuilder {
  const template: InfoPanelTemplate = {
    title: "TF-A Companies",
    description:
      "TF-A splits into four companies so everyone has a clear role in BRM5: infantry, aviation/mobility, special forces, and support.",
    heroImageUrl:
      "https://cdn.discordapp.com/attachments/1406991367179079683/1439559966083125321/INFORMATION_2.png?ex=691af631&is=6919a4b1&hm=f80bf93ac053906ff155daccd73125dba2000cf9edb3537e41513b6b9e8a4170&",
    thumbnailUrl:
      "https://cdn.discordapp.com/attachments/1406991367179079683/1439381524414726336/Task-force_Adak.png?ex=691a5001&is=6918fe81&hm=60e686a07302aa20170d3cd9b30380170d7c39dbc87df4c68c2be920c7abe911&",
    sections: buildSections(config),
    footer:
      "Questions? Ping your Company Commander or NCOIC to get routed to the right company element.",
  };

  return buildInfoPanelTemplate(template);
}

/**
 * @description Resolves platoon company key for interaction handling.
 * @param config - Input config required to resolve runtime values.
 * @param companyKey - Input company key required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolvePlatoonCompanyKey(config: IConfig, companyKey: string): string | null {
  const platoons = config.platoons ?? {};
  const target = normalizeCompanyKey(companyKey) ?? companyKey.toLowerCase();
  for (const key of Object.keys(platoons)) {
    const normalized = normalizeCompanyKey(key) ?? key.toLowerCase();
    if (normalized === target) return key;
  }
  return null;
}

/**
 * @description Handles label for interaction handling.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeLabel(input: string): string {
  return input.trim().toLowerCase();
}

/**
 * @description Builds platoon lines for interaction handling.
 * @param config - Input config required to build the required output.
 * @param companyKey - Input company key required to build the required output.
 * @param summaries - Input summaries required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildPlatoonLines(
  config: IConfig,
  companyKey: string,
  summaries: PlatoonSummary[]
): string {
  const platoons = config.platoons ?? {};
  const resolvedKey = resolvePlatoonCompanyKey(config, companyKey);
  const companyPlatoons = resolvedKey ? platoons[resolvedKey] ?? {} : {};
  const summaryMap = new Map(
    summaries.map((summary) => [normalizeLabel(summary.name), summary.description]),
  );
  const fallbackDescription = "Role focus TBD. Check with company leadership.";
  const entries = Object.entries(companyPlatoons);
  const source = entries.length ? entries : summaries.map((summary) => [summary.name, ""] as const);

  return source
    .map(([name, roleId]) => {
      const mention = roleId ? ` <@&${roleId}>` : "";
      const description = summaryMap.get(normalizeLabel(name)) ?? fallbackDescription;
      return `## ${name}${mention}\n-# ${description}`;
    })
    .join("\n");
}

/**
 * @description Builds company platoons panel for interaction handling.
 * @param config - Input config required to build the required output.
 * @param companyKey - Input company key required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildCompanyPlatoonsPanel(
  config: IConfig,
  companyKey: string
): ContainerBuilder | string {
  const normalized = normalizeCompanyKey(companyKey) ?? companyKey.toLowerCase();
  const summaries = PLATOON_SUMMARIES[normalized];
  if (!summaries || summaries.length === 0) {
    return "No platoons are configured for that company yet.";
  }

  const title = `${COMPANY_LABELS[normalized] ?? companyKey} Platoons`;
  const header = new TextDisplayBuilder().setContent(`# ${title}`);
  const intro = new TextDisplayBuilder().setContent(
    "Below are the platoons for this company and what they do."
  );
  const list = new TextDisplayBuilder().setContent(buildPlatoonLines(config, companyKey, summaries));
  const separator = new SeparatorBuilder().setDivider(true).setSpacing(1);
  const backRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("info_units")
      .setLabel("Back to Companies")
      .setStyle(ButtonStyle.Secondary),
  );

  return new ContainerBuilder()
    .addTextDisplayComponents(header)
    .addTextDisplayComponents(intro)
    .addSeparatorComponents(separator)
    .addTextDisplayComponents(list)
    .addSeparatorComponents(separator)
    .addActionRowComponents(backRow);
}
