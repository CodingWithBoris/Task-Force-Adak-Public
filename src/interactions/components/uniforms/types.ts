import { ContainerBuilder } from "discord.js";

export interface UniformVariant {
  customId: string;
  label: string;
  build: () => ContainerBuilder;
  showInNav?: boolean;
  category?: "formal" | "operational";
}
