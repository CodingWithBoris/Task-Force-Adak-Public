/**
 * @file src/interactions/components/uniforms/index.ts
 * @description Defines interaction handling for uniforms module, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { UniformVariant } from "./types";
import { spadesUniforms } from "./spades";
import { clubsUniforms } from "./clubs";
import { diamondsUniforms } from "./diamonds";
import { heartsUniforms } from "./hearts";
import { hhcUniforms } from "./hhc";

export const companyUniforms: Record<string, UniformVariant[]> = {
  spades: spadesUniforms,
  clubs: clubsUniforms,
  diamonds: diamondsUniforms,
  hearts: heartsUniforms,
  hhc: hhcUniforms,
};
