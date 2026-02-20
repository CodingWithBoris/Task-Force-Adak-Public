/**
 * @file src/interactions/components/events/eventPanelTemplates.ts
 * @description Defines interaction handling for event panel templates, mapping Discord component/modal/select behavior to TF-A business actions.
 */
export type FormatTemplateKind = "event" | "operation" | "training";

const FORMAT_KIND_OVERRIDES: Partial<Record<string, FormatTemplateKind>> = {
  operationAnnouncements: "operation",
};

// ! Event Format
const EVENT_FORMAT_TEMPLATE = [
  "# [Insert Title]",
  "## Participants",
  "**`Host:`** [Insert Host Name]",
  "**`Co-Host:`** [Insert Co-Host Name]",
  "**`Ping:`** [Insert Participant Names]",
  "",
  "## Information",
  "**`Deployment Type:`** [Inset Deployment Type]",
  "**`Deployment Genre:`** [Insert Deployment Genre]",
  "**`Deployment Location:`** [Insert Deployment Location]",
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


// ! Operation Format
const OPERATION_FORMAT_TEMPLATE = [
  "# [Insert Title]",
  "## Participants",
  "**`Host/Commander:`** [Insert Host Name]",
  "**`Co-Host/Leader:`** [Insert Co-Host Name]",
  "**`Ping:`** [Insert Participant Names]",
  "",
  "**`Document:`** **[Operation Document](https://www.google.com)**",
  "",
  "## Information",
  "**`Map:`** [Insert Map]",
  "**`Deployment Time:`** [Insert Time]",
  "**`Private Server Code:`** [Insert Code]",
  "**`Operation Details:`** [Provide a brief description of the operation]",
  "",
  "### Notes:",
  "> [Important Note 1]",
  "> [Important Note 2]",
  "> [Any additional information]",
].join("\n");

// ! Training Format
const TRAINING_FORMAT_TEMPLATE = [
  "# [Insert Title]",
  "## Participants",
  "**`Host:`** [Insert Host Name]",
  "**`Co-Host:`** [Insert Co-Host Name / N/A]",
  "**`Ping:`** [Insert Participant Names]",
  "",
  "## Information",
  "**`Map:`** [Insert Map]",
  "**`Deployment Time:`** [Insert Time] (15 mins)",
  "**`Private Server Code:`** [Insert Code]",
  "**`Event Details:`** [Provide a brief description of the training/tryout]",
].join("\n");

/**
 * @description Retrieves format kind for event handling.
 * @param channelKey - Input channel key required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getFormatKind(channelKey: string): FormatTemplateKind {
  const override = FORMAT_KIND_OVERRIDES[channelKey];
  if (override) return override;

  const lowerKey = channelKey.toLowerCase();
  if (lowerKey.includes("operation")) return "operation";
  if (lowerKey.includes("train")) return "training";
  return "event";
}

/**
 * @description Retrieves format template for event handling.
 * @param kind - Input kind required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getFormatTemplate(kind: FormatTemplateKind): string {
  switch (kind) {
    case "operation":
      return OPERATION_FORMAT_TEMPLATE;
    case "training":
      return TRAINING_FORMAT_TEMPLATE;
    default:
      return EVENT_FORMAT_TEMPLATE;
  }
}
