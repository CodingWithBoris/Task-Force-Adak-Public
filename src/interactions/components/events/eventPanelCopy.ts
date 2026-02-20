/**
 * @file src/interactions/components/events/eventPanelCopy.ts
 * @description Defines interaction handling for event panel copy, mapping Discord component/modal/select behavior to TF-A business actions.
 */
export interface EventPanelCopy {
  displayName: string;
  summary: string;
  formatSummary: string;
  rulesSummary: string;
  headerImageUrl?: string;
  headerImageDescription?: string;
  thumbnailUrl?: string;
}

export const DEFAULT_HEADER =
  "https://cdn.discordapp.com/attachments/1406991367179079683/1439559966083125321/INFORMATION_2.png?ex=691af631&is=6919a4b1&hm=f80bf93ac053906ff155daccd73125dba2000cf9edb3537e41513b6b9e8a4170&";
export const DEFAULT_THUMBNAIL =
  "https://cdn.discordapp.com/attachments/1406991367179079683/1439381524414726336/Task-force_Adak.png?ex=691a5001&is=6918fe81&hm=60e686a07302aa20170d3cd9b30380170d7c39dbc87df4c68c2be920c7abe911&";

const SCHEDULE_PANEL_OVERRIDE: Partial<EventPanelCopy> = {
  summary:
    "Scheduled drills, patrols, and operations will be staged here. Drop the format + rules button responses into your planning workflow.",
  headerImageDescription: "Event Schedule Hub",
  headerImageUrl:
    "https://media.discordapp.net/attachments/1439951589543776307/1440437283487748096/INFORMATION_9.png?ex=691e2742&is=691cd5c2&hm=4b2cb602b7c89ebc60163809d9ba028835410c5a0ba3193fa2c8b87f46e3057a&=&format=webp&quality=lossless&width=1768&height=442",
};

const EVENT_COPY_OVERRIDES: Partial<Record<string, Partial<EventPanelCopy>>> = {
  eventScedule: SCHEDULE_PANEL_OVERRIDE,
  eventSchedule: SCHEDULE_PANEL_OVERRIDE,
  eventAnnouncements: {
    summary:
      "Use this channel when releasing official announcements for routine events. Lean on the buttons below before posting new information.",
    rulesSummary:
      "Review the TF-A Event Announcement rule set below before drafting or publishing updates.",
    headerImageDescription: "Event Announcements Hub",
    headerImageUrl:
      "https://media.discordapp.net/attachments/1439951589543776307/1440437282955067433/INFORMATION_10.png?ex=691e2742&is=691cd5c2&hm=d6952f1196c45409752c7ace7c01edf8cbaecf36a7b46e2ebab2588ab4507afa&=&format=webp&quality=lossless&width=1768&height=442",
  },
  operationAnnouncements: {
    summary:
      "Mission critical information lives here. Confirm requirements via the Format/Rules panels before pinging the unit.",
    rulesSummary:
      "Confirm the Operation-specific SOP, ROE, and post-event requirements below before publishing new missions.",
    headerImageDescription: "Operation Announcements Hub",
    headerImageUrl:
      "https://media.discordapp.net/attachments/1439951589543776307/1440437282325659869/INFORMATION_11.png?ex=691e2742&is=691cd5c2&hm=00befda6f665ed194c0efe782897fa1bbfc1245a5b775472de2303c5dd0bf02f&=&format=webp&quality=lossless&width=1768&height=442",
  },
  trainingAnnouncements: {
    summary: "Standardize cadre posts here-use the format/rules buttons to keep trainings on-message.",
    rulesSummary:
      "Follow the Training Rules below so every class stays professional and consistent.",
    headerImageDescription: "Training Announcements Hub",
    headerImageUrl:
      "https://media.discordapp.net/attachments/1439951589543776307/1440436663120826501/INFORMATION_4.png?ex=691e26ae&is=691cd52e&hm=ebc2b8e32f15b011dd1e5c5e8956bd037ae5b6afc60a4c091c235bb61ee10505&=&format=webp&quality=lossless&width=1768&height=442",
  },
};

/**
 * @description Handles case key for event handling.
 * @param key - Input key required to run this routine.
 * @returns Returns the computed result for this routine.
 */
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

/**
 * @description Retrieves panel copy for event handling.
 * @param channelKey - Input channel key required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getPanelCopy(channelKey: string): EventPanelCopy {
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
