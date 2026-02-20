/**
 * @file src/interactions/components/uniforms/hhc/index.ts
 * @description Defines interaction handling for hhc module, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { UniformVariant } from "../types";
import { buildUniformPanel } from "../../info/uniformTemplate";

/**
 * @description Handles logic for interaction handling.
 * @param lines - Input lines required to run this routine.
 * @returns Returns the computed result for this routine.
 */
const wrap = (lines: string[]) => [lines.join("\n")];
const heading = "# HHC";

export const hhcUniforms: UniformVariant[] = [
  {
    customId: "uniform_hhc_standard",
    label: "Standard",
    build: () =>
      buildUniformPanel({
        heading: `${heading} - Uniform`,
        body: wrap([
          "**Headwear**: Beret (Green - Low)",
          "**Earwear**: Swat Set V",
          "**Eyewear**: Ballistic Glasses (Optional)",
          "**Facewear**: Low-Gaiter (Optional)",
          "**Uniform**: Specter U (5 Farben Torndruck der Bundeswehr)",
          "**Vest**: MPC 2.0",
          "> Required: Radio",
          "**Belt**: Task Force",
          "**Gloves**: Any (Green or Arid)",
          "**Shoes**: Black",
        ]),
      }),
  },
];
