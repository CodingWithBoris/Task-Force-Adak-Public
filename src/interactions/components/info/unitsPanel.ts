// src/interactions/components/info/unitsPanel.ts
import { ContainerBuilder } from "discord.js";
import IConfig from "../../../base/interfaces/IConfig";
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

const COMPANY_SECTIONS: CompanySectionDefinition[] = [
  {
    displayName: "Spades",
    configKey: "Spades",
    tagline: "Infantry",
    body: [
      "All infantry roles for BRM5 operations—riflemen, grenadiers, autoriflemen, AT, and squad leaders.",
      "Primary ground combat element for clearing compounds, holding terrain, and completing objectives.",
    ],
    bullets: [
      "Leads assaults, security, and defensive holds during missions.",
      "Works with Diamonds for recon/target info, Clubs for transport/overwatch, and Hearts for sustainment and comms.",
    ],
  },
  {
    displayName: "Clubs",
    configKey: "Clubs",
    tagline: "Aviation & Mobility",
    body: [
      "All air and mobility roles—rotary transport, convoy/vehicle crews, and movement coordination for BRM5 ops.",
      "Handles insertion/extraction, route planning, resupply lifts, and casualty evacuation when available.",
    ],
    bullets: [
      "Provides transport, escort, and mobility support to keep Spades and Hearts moving.",
      "Maintains vehicle/air SOPs and helps qualify new pilots/drivers per unit standards.",
    ],
  },
  {
    displayName: "Diamonds",
    configKey: "Diamonds",
    tagline: "Special Forces",
    body: [
      "Small, specialized teams for high-risk tasks—recon, raids, sabotage, and precision objectives in BRM5.",
      "Often operates ahead of the main force to scout routes, identify threats, and enable decisive strikes.",
    ],
    bullets: [
      "Conducts stealth insertions, surveillance, and target marking/designation.",
      "Supports precision shooting and specialized breaching/raid actions when mission requires it.",
    ],
  },
  {
    displayName: "Hearts",
    configKey: "Hearts",
    tagline: "Support",
    body: [
      "Support and sustainment roles—medics, logistics, and communications (RTO/JTAC coordination as applicable).",
      "Keeps teams supplied, treated, and connected so the task force can stay effective throughout BRM5 missions.",
    ],
    bullets: [
      "Runs resupply, ammo/medical distribution, and sustainment planning.",
      "Leads casualty response procedures and communications coordination during joint ops.",
    ],
  },
];

function getCompanyMention(config: IConfig, key: string): string | null {
  const companies = config.companies ?? config.Companies ?? {};
  const roleId = companies[key];
  return roleId ? `<@&${roleId}>` : null;
}

function buildCompanyHeading(
  config: IConfig,
  section: CompanySectionDefinition
): string {
  const mention = getCompanyMention(config, section.configKey);
  const heading = `${section.displayName} Company - ${section.tagline}`;
  return mention ? `${heading} ${mention}` : heading;
}

function buildSections(config: IConfig): InfoPanelSection[] {
  const sections: InfoPanelSection[] = COMPANY_SECTIONS.map((section) => ({
    heading: buildCompanyHeading(config, section),
    body: section.body.join("\n"),
    bullets: section.bullets,
  }));

  sections.push({
    heading: "Assignments & Transfers",
    body: [
      "Spades covers any infantry role. Clubs covers aviation and mobility. Diamonds covers special forces. Hearts covers support.",
      "New members typically start in Spades unless HQ assigns a different role for staffing/mission needs.",
      "Transfers go through the destination Company Commander and NCOIC.",
      "Squad/team moves are handled within each company—ping your company staff for internal reassignments.",
    ].join("\n"),
  });

  return sections;
}

export function buildUnitsPanel(config: IConfig): ContainerBuilder {
  const template: InfoPanelTemplate = {
    title: "TF-A Companies",
    description:
      "In BRM5, Task Force Adak organizes players into four companies so everyone has a clear role during joint operations—infantry, aviation/mobility, special forces, and support.",
    heroImageUrl:
      "https://cdn.discordapp.com/attachments/1406991367179079683/1439381886332965056/INFORMATION.png?ex=691a5058&is=6918fed8&hm=19baae4dd4a560c29e2b29e8cff015fc2022b4e48fd874cf0699cdf05ec1ec0d",
    thumbnailUrl:
      "https://cdn.discordapp.com/attachments/1406991367179079683/1439381524414726336/Task-force_Adak.png?ex=691a5001&is=6918fe81&hm=60e686a07302aa20170d3cd9b30380170d7c39dbc87df4c68c2be920c7abe911&",
    sections: buildSections(config),
    footer:
      "Questions? Ping your Company Commander or NCOIC to get routed to the right company element.",
  };

  return buildInfoPanelTemplate(template);
}
