/**
 * @file src/interactions/components/info/privateServerPanel.ts
 * @description Defines interaction handling for private server panel, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ContainerBuilder } from "discord.js";
import { buildInfoPanelTemplate, InfoPanelTemplate } from "./panelTemplate";

/**
 * @description Builds private server panel for interaction handling.
 * @returns Returns the computed result for this routine.
 */
export function buildPrivateServerPanel(): ContainerBuilder {
  const template: InfoPanelTemplate = {
    title: "Private Server",
    description:
      "Private server details will be configured here. Update this panel content with access links, rules, and usage notes.",
    sections: [
      {
        heading: "Setup Pending",
        body: "Replace this placeholder with your private server details.",
        bullets: [
          "Add private server URL(s) and fallback access instructions.",
          "Document join requirements and expected in-server behavior.",
          "Include troubleshooting steps for invite or access issues.",
        ],
      },
    ],
    footer: "Panel scaffold is live. Replace this text when your private server content is ready.",
  };

  return buildInfoPanelTemplate(template);
}

