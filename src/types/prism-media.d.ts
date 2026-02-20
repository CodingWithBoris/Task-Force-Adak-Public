/**
 * @file src/types/prism-media.d.ts
 * @description Defines additional prism media type declarations used to improve typing coverage across TF-A integrations.
 */
declare module "prism-media" {
  import { Transform } from "stream";

  export namespace opus {
    class Decoder extends Transform {
      constructor(options: { frameSize: number; channels: number; rate: number });
    }
  }
}
