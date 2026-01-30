declare module "prism-media" {
  import { Transform } from "stream";

  export namespace opus {
    class Decoder extends Transform {
      constructor(options: { frameSize: number; channels: number; rate: number });
    }
  }
}
