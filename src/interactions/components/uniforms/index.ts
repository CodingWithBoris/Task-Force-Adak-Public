import { UniformVariant } from "./types";
import { spadesUniforms } from "./spades";
import { clubsUniforms } from "./clubs";
import { diamondsUniforms } from "./diamonds";
import { heartsUniforms } from "./hearts";

export const companyUniforms: Record<string, UniformVariant[]> = {
  spades: spadesUniforms,
  clubs: clubsUniforms,
  diamonds: diamondsUniforms,
  hearts: heartsUniforms,
};
