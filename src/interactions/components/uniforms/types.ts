/**
 * @file src/interactions/components/uniforms/types.ts
 * @description Defines interaction handling for types, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ContainerBuilder } from "discord.js";

export interface UniformVariant {
  customId: string;
  label: string;
  build: () => ContainerBuilder;
  showInNav?: boolean;
  category?: "formal" | "operational";
}
