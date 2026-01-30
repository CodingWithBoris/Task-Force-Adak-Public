import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from "discord.js";

interface EventPanelCopy {
  displayName: string;
  summary: string;
  formatSummary: string;
  rulesSummary: string;
  headerImageUrl?: string;
  headerImageDescription?: string;
  thumbnailUrl?: string;
}

const DEFAULT_HEADER =
  "https://cdn.discordapp.com/attachments/1406991367179079683/1439559966083125321/INFORMATION_2.png?ex=691af631&is=6919a4b1&hm=f80bf93ac053906ff155daccd73125dba2000cf9edb3537e41513b6b9e8a4170&";
const DEFAULT_THUMBNAIL =
  "https://cdn.discordapp.com/attachments/1406991367179079683/1439381524414726336/Task-force_Adak.png?ex=691a5001&is=6918fe81&hm=60e686a07302aa20170d3cd9b30380170d7c39dbc87df4c68c2be920c7abe911&";

type FormatTemplateKind = "event" | "operation" | "training";

const SCHEDULE_PANEL_OVERRIDE: Partial<EventPanelCopy> = {
  summary: "Scheduled drills, patrols, and operations will be staged here. Drop the format + rules button responses into your planning workflow.",
  headerImageDescription: "Event Schedule Hub",
  headerImageUrl:
    "https://media.discordapp.net/attachments/1439951589543776307/1440437283487748096/INFORMATION_9.png?ex=691e2742&is=691cd5c2&hm=4b2cb602b7c89ebc60163809d9ba028835410c5a0ba3193fa2c8b87f46e3057a&=&format=webp&quality=lossless&width=1768&height=442",
};

const EVENT_COPY_OVERRIDES: Partial<Record<string, Partial<EventPanelCopy>>> = {
  eventScedule: SCHEDULE_PANEL_OVERRIDE,
  eventSchedule: SCHEDULE_PANEL_OVERRIDE,
  eventAnnouncements: {
    summary: "Use this channel when releasing official announcements for routine events. Lean on the buttons below before posting new information.",
    rulesSummary: "Review the TF-A Event Announcement rule set below before drafting or publishing updates.",
    headerImageDescription: "Event Announcements Hub",
    headerImageUrl:
      "https://media.discordapp.net/attachments/1439951589543776307/1440437282955067433/INFORMATION_10.png?ex=691e2742&is=691cd5c2&hm=d6952f1196c45409752c7ace7c01edf8cbaecf36a7b46e2ebab2588ab4507afa&=&format=webp&quality=lossless&width=1768&height=442",
  },
  operationAnnouncements: {
    summary: "Mission critical information lives here. Confirm requirements via the Format/Rules panels before pinging the unit.",
    rulesSummary: "Confirm the Operation-specific SOP, ROE, and post-event requirements below before publishing new missions.",
    headerImageDescription: "Operation Announcements Hub",
    headerImageUrl:
      "https://media.discordapp.net/attachments/1439951589543776307/1440437282325659869/INFORMATION_11.png?ex=691e2742&is=691cd5c2&hm=00befda6f665ed194c0efe782897fa1bbfc1245a5b775472de2303c5dd0bf02f&=&format=webp&quality=lossless&width=1768&height=442",
  },
  trainingAnnouncements: {
    summary: "Standardize cadre posts here-use the format/rules buttons to keep trainings on-message.",
    rulesSummary: "Follow the Training Rules below so every class stays professional and consistent.",
    headerImageDescription: "Training Announcements Hub",
    headerImageUrl:
      "https://media.discordapp.net/attachments/1439951589543776307/1440436663120826501/INFORMATION_4.png?ex=691e26ae&is=691cd52e&hm=ebc2b8e32f15b011dd1e5c5e8956bd037ae5b6afc60a4c091c235bb61ee10505&=&format=webp&quality=lossless&width=1768&height=442",
  },
};

const FORMAT_KIND_OVERRIDES: Partial<Record<string, FormatTemplateKind>> = {
  operationAnnouncements: "operation",
};

const EVENT_FORMAT_TEMPLATE = [
  "# Title",
  "## Participants",
  "**`Host:`** [Insert Host Name]",
  "**`Co-Host:`** [Insert Co-Host Name]",
  "**`Ping:`** [Insert Participant Names]",
  "",
  "## Information",
  "**`Deployment:`** [Insert Deployment Location]",
  "**`Deployment Time:`** [Insert Time]",
  "**`Private Server Code:`** [Insert Code]",
  "**`Event Details:`** [Provide a brief description of the event]",
  "",
  "### Objectives:",
  "* [Objective 1]",
  "* [Objective 2]",
  "* [Objective 3]",
  "",
  "### Notes:",
  "> [Important Note 1]",
  "> [Important Note 2]",
  "> [Any additional information]",
].join("\n");

const OPERATION_FORMAT_TEMPLATE = [
  "# Title",
  "## Participants",
  "**`Host:`** [Insert Host Name]",
  "**`Co-Host:`** [Insert Co-Host Name]",
  "**`Ping:`** [Insert Participant Names]",
  "",
  "**`Document:`** [Here](https://www.google.com)",
].join("\n");

const TRAINING_FORMAT_TEMPLATE = [
  "# Title",
  "## Participants",
  "**`Host:`** [Insert Host Name]",
  "**`Co-Host:`** [Insert Co-Host Name]",
  "**`Ping:`** [Insert Participant Names]",
  "",
  "## Information",
  "**`Deployment:`** [Insert Deployment Location]",
  "**`Deployment Time:`** [Insert Time]",
  "**`Private Server Code:`** [Insert Code]",
  "**`Server Type:`** [Public/Private]",
  "**`Event Details:`** [Provide a brief description of the event]",
  "",
  "### Training Objectives:",
  "* [Objective 1]",
  "* [Objective 2]",
  "* [Objective 3]",
  "",
  "### Notes:",
  "> [Important Note 1]",
  "> [Important Note 2]",
  "> [Any additional information]",
].join("\n");

const EVENT_RULES = [
  "# TF-A Event Rules",
  "-# Some requirements may shift per-event. Always read the host's briefing for clarifications or added restrictions.",
  "",
  "## General Conduct",
  "- Maintain professional comms and respect for every participant.",
  "- Chain-of-command discipline applies even during downtime and staging.",
  "",
  "## Events & Participation",
  "1. Active Event Participation",
  "-# If you commit to an event, attend and engage. If you cannot make it, inform the organizers as soon as possible; repeated no-shows without notice may lead to penalties.",
  "2. Reporting Rule Violations",
  "-# Report violations directly to moderators or the event host. Do not issue public call-outs or attempt vigilante enforcement.",
  "3. No Exploit Use",
  "-# Using glitches, scripts, or other exploits during any server event-or elsewhere in the community-is strictly prohibited and may result in immediate removal.",
  "",
  "## Milsim / Semi-Milsim / Casual Formats",
  "-# Every event is labeled with one of these formats. Follow the host's directions on loadouts, respawns, comms discipline, and ROE to stay aligned with the selected format.",
  "",
  "## General Event Rules",
  "1. Follow the Chain of Command",
  "-# Listen to your commander, squad leader, and TOC staff. Their call may prioritize story beats or scenario pacing even if it differs from your preference.",
  "2. Respectful Feedback",
  "-# Provide criticism after-action and keep it civil. Hosts and leaders often pursue specific objectives that require cooperation.",
  "3. Reporting Requirements",
  "-# TOC may publish additional rules such as \"Report to TOC about any civilian KIAs.\" Treat these as mandatory and keep comms clear when squads are split.",
  "",
  "## Lore / LARP & Metagaming",
  "1. Lore Failure",
  "-# Follow lore-team directives and avoid abusing mechanics during lore-focused events. Ignoring instructions or derailing the narrative counts as failure.",
  "2. Metagaming",
  "-# Metagaming occurs when you use knowledge obtained outside the in-universe experience-dev tools, spectator modes, private chats, etc.-to gain an advantage. Characters must learn intel through legitimate in-event actions before using it.",
  "",
  "## Operations & Normal Servers",
  "-# Operations often include additional documentation covering objectives, reporting cadence, and ROE. Review them thoroughly before deployment.",
  "-# Normal server play still expects clear communications, accurate TOC reporting, and adherence to command decisions.",
].join("\n");

const OPERATION_RULES = [
  "# TF-A Operation Rules",
  "-# Some requirements may shift per-mission. Always read the host's briefing for clarifications or added restrictions.",
  "",
  "## General Conduct",
  "- Maintain professional comms and respect for every participant.",
  "- Chain-of-command discipline applies even during staging.",
  "",
  "## Events & Participation",
  "1. Active Event Participation",
  "-# If you commit to an event, attend and engage. If you cannot make it, inform the organizers; repeated no-shows without notice may lead to penalties.",
  "2. Reporting Rule Violations",
  "-# Report violations directly to moderators or the event host. Do not issue public call-outs or attempt vigilante enforcement.",
  "3. No Exploit Use",
  "-# Using glitches, scripts, or other exploits is strictly prohibited and may result in immediate removal.",
  "",
  "## Milsim / Semi-Milsim / Casual Formats",
  "-# Follow the host's directions on loadouts, respawns, comms discipline, and ROE to match the declared format.",
  "",
  "## General Event Rules",
  "1. Follow the Chain of Command",
  "-# Listen to your commander, squad leader, and TOC staff-even if the call differs from your preference.",
  "2. Respectful Feedback",
  "-# Provide criticism after-action and keep it civil.",
  "3. Reporting Requirements",
  "-# TOC directives such as \"Report to TOC about any civilian KIAs\" are mandatory.",
  "",
  "## Lore / LARP & Metagaming",
  "1. Lore Failure",
  "-# Follow lore-team directives and avoid abusing mechanics during lore-focused events.",
  "2. Metagaming",
  "-# Do not bring out-of-event intel (dev tools, private chats, etc.) into the scenario.",
  "",
  "## Operations & Normal Servers",
  "-# Additional documentation may define objectives, reporting cadence, and ROE-review everything before deployment.",
  "-# Normal server play still expects accurate TOC reporting and adherence to command decisions.",
  "",
  "## Operation-Specific Rules",
  "### Planning",
  "-# Hosts must prepare a basic battle plan; Semi-Milsim/Milsim Ops require a briefing or slideshow.",
  "-# Hosts must state if OPFOR is allowed, their faction, and their permitted actions.",
  "",
  "### Loadouts & Prep",
  "-# Squads must complete loadout checks before departure.",
  "-# Patrol-style Ops cannot return to FOB unless Delta Unit is absent.",
  "-# Vehicles must be stocked with required supplies before leaving base.",
  "",
  "### Comms & Conduct",
  "-# Follow radio discipline; CO, SL, and TOC have comms priority.",
  "-# Mic use is required for all Operation types.",
  "-# Stay with your assigned squad; lone-wolfing is prohibited.",
  "",
  "### Mission Execution",
  "-# Follow the host's ROE at all times.",
  "-# Squads must check in with TOC at objectives, splits, and casualty reports.",
  "-# Maintain convoy order and spacing; do not abandon vehicles unless ordered.",
  "",
  "### Post-Event",
  "-# Hosts must log the Operation using the event-log format.",
  "-# Major Operations require an After Action Report (AAR) and a feedback thread.",
].join("\n");

const TRAINING_RULES = [
  "# TF-A Training Rules",
  "",
  "### Participation & Expectations",
  "-# Attend trainings you sign up for and arrive on time.",
  "-# Follow instructor and cadre directions without interrupting or derailing the flow.",
  "-# Maintain professionalism; training spaces are not for joking or casual chatter.",
  "",
  "### Loadouts & Prep",
  "-# Bring the required loadout for the specific training type (weapon, uniform, tools).",
  "-# Have your equipment ready before the session begins to avoid delays.",
  "-# Use only training-approved gear-no unauthorized weapons, vehicles, or attachments.",
  "",
  "### Comms Discipline",
  "-# Only speak when asked or when your role requires it; keep radio channels clear.",
  "-# Training Staff has comms priority at all times.",
  "-# No unnecessary mic-spam, loud noises, or off-topic conversations.",
  "",
  "### Conduct During Training",
  "-# Follow all instructions for drills, formations, and movement.",
  "-# Do not break formation, wander off, or ignore assigned tasks.",
  "-# No trolling, messing around, or intentionally disrupting exercises.",
  "",
  "### Testing & Evaluation",
  "-# Cadre may test individuals or squads during or after training.",
  "-# Failure to follow instructions or repeated mistakes may require retraining.",
  "-# Passing certain trainings may be required for roles, permissions, or progression.",
  "",
  "### Post-Training",
  "-# The instructor will log the training afterward using the correct format.",
  "-# Provide feedback only in the designated thread or after the session.",
].join("\n");
  

const DEFAULT_RULES_TEXT = [
  "-# Keep pings purposeful and avoid stacking announcement roles unnecessarily.",
  "-# Confirm roster + permissions before scheduling.",
  "-# Provide at least 24h notice for large-scale events when possible.",
  "-# Escalate conflicts or last-minute changes to Battalion staff.",
  "",
  "-# Customize this panel with the exact SOP for each channel. Use bullet lists, code blocks, or sections--Components V2 will render whatever you need.",
].join("\n");

const CHANNEL_RULES_OVERRIDES: Partial<Record<string, string>> = {
  eventAnnouncements: EVENT_RULES,
  operationAnnouncements: OPERATION_RULES,
  trainingAnnouncements: TRAINING_RULES,
};

function titleCaseKey(key: string): string {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  if (!spaced) return "Event Channel";
  return spaced
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getPanelCopy(channelKey: string): EventPanelCopy {
  const baseName = titleCaseKey(channelKey || "Event Channel");
  const base: EventPanelCopy = {
    displayName: baseName,
    summary: `Welcome to the ${baseName} channel. Reference the quick actions below before creating or approving posts.`,
    formatSummary: `The Format panel stores the current posting template for ${baseName}. Update it as requirements evolve.`,
    rulesSummary: `The Rules panel outlines what is and isn't allowed when using ${baseName}. Adjust the content to match your SOP.`,
    headerImageUrl: DEFAULT_HEADER,
    headerImageDescription: `${baseName} Overview`,
    thumbnailUrl: DEFAULT_THUMBNAIL,
  };

  const overrides = EVENT_COPY_OVERRIDES[channelKey] ?? {};
  return { ...base, ...overrides };
}

function getFormatKind(channelKey: string): FormatTemplateKind {
  const override = FORMAT_KIND_OVERRIDES[channelKey];
  if (override) return override;

  const lowerKey = channelKey.toLowerCase();
  if (lowerKey.includes("operation")) return "operation";
  if (lowerKey.includes("train")) return "training";
  return "event";
}

function getFormatTemplate(kind: FormatTemplateKind): string {
  switch (kind) {
    case "operation":
      return OPERATION_FORMAT_TEMPLATE;
    case "training":
      return TRAINING_FORMAT_TEMPLATE;
    default:
      return EVENT_FORMAT_TEMPLATE;
  }
}

function buildHeroSection(copy: EventPanelCopy): SectionBuilder {
  const title = new TextDisplayBuilder().setContent(`# ${copy.displayName}`);
  const summary = new TextDisplayBuilder().setContent(copy.summary);
  const section = new SectionBuilder().addTextDisplayComponents(title).addTextDisplayComponents(summary);
  if (copy.thumbnailUrl) {
    section.setThumbnailAccessory(new ThumbnailBuilder().setURL(copy.thumbnailUrl));
  }
  return section;
}

export function buildEventChannelHub(
  channelKey: string,
  ids: { format: string; rules: string },
): ContainerBuilder {
  const copy = getPanelCopy(channelKey);
  const container = new ContainerBuilder();

  if (copy.headerImageUrl) {
    const heroImage = new MediaGalleryItemBuilder().setURL(copy.headerImageUrl);
    if (copy.headerImageDescription) {
      heroImage.setDescription(copy.headerImageDescription);
    }
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(heroImage));
  }

  const separator = new SeparatorBuilder().setDivider(true).setSpacing(2);
  container.addSeparatorComponents(separator).addSectionComponents(buildHeroSection(copy));

  const buttonIntro = new TextDisplayBuilder().setContent(
    "-# Quick Actions\nUse the buttons below to surface the latest format and rule set for this channel.",
  );

  const buttonRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(ids.format).setLabel("View Format").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(ids.rules).setLabel("View Rules").setStyle(ButtonStyle.Secondary),
  );

  container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1)).addTextDisplayComponents(buttonIntro).addActionRowComponents(buttonRow);

  return container;
}

export function buildEventFormatPanel(channelKey: string): ContainerBuilder {
  const copy = getPanelCopy(channelKey);
  const header = new TextDisplayBuilder().setContent(`# ${copy.displayName} Posting Format`);
  const intro = new TextDisplayBuilder().setContent(copy.formatSummary);
  const formatKind = getFormatKind(channelKey);
  const formatLabel = formatKind.charAt(0).toUpperCase() + formatKind.slice(1);
  const instructions = new TextDisplayBuilder().setContent(
    `-# Copy the ${formatLabel} template below, fill in the blanks, and post it to the appropriate channel.`,
  );
  const template = new TextDisplayBuilder().setContent(`\`\`\`md\n${getFormatTemplate(formatKind)}\n\`\`\``);

  const heroSection = new SectionBuilder().addTextDisplayComponents(header).addTextDisplayComponents(intro);
  const thumbUrl = copy.thumbnailUrl ?? DEFAULT_THUMBNAIL;
  if (thumbUrl) {
    heroSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbUrl));
  }

  const container = new ContainerBuilder();
  if (copy.headerImageUrl) {
    const heroImage = new MediaGalleryItemBuilder().setURL(copy.headerImageUrl);
    if (copy.headerImageDescription) {
      heroImage.setDescription(copy.headerImageDescription);
    }
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(heroImage));
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(2));
  }

  return container
    .addSectionComponents(heroSection)
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
    .addTextDisplayComponents(instructions)
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
    .addTextDisplayComponents(template);
}

export function buildEventRulesPanel(channelKey: string): ContainerBuilder {
  const copy = getPanelCopy(channelKey);
  const header = new TextDisplayBuilder().setContent(`# ${copy.displayName} Rules & Expectations`);
  const intro = new TextDisplayBuilder().setContent(copy.rulesSummary);
  const overrideRules = CHANNEL_RULES_OVERRIDES[channelKey];
  const heroSection = new SectionBuilder().addTextDisplayComponents(header).addTextDisplayComponents(intro);
  const thumbUrl = copy.thumbnailUrl ?? DEFAULT_THUMBNAIL;
  if (thumbUrl) {
    heroSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbUrl));
  }

  const container = new ContainerBuilder();
  if (copy.headerImageUrl) {
    const heroImage = new MediaGalleryItemBuilder().setURL(copy.headerImageUrl);
    if (copy.headerImageDescription) {
      heroImage.setDescription(copy.headerImageDescription);
    }
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(heroImage));
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(2));
  }

  container.addSectionComponents(heroSection);
  container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));

  if (overrideRules) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(overrideRules));
  } else {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(DEFAULT_RULES_TEXT));
  }

  return container;
}
