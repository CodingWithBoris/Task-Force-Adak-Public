/**
 * @file src/utils/ImageValidator.ts
 * @description Provides reusable image validator utilities that centralize shared helper behavior used throughout TF-A features.
 */
import sharp from "sharp";
import logger from "./logger";

export class FileTooLargeError extends Error {
    /**
 * @description Initializes FileTooLargeError with dependencies required for shared utility behavior.
 * @param message - Input message required to run this routine.
 */
constructor(message: string) {
    super(message);
    this.name = "FileTooLargeError";
  }
}

export class InvalidImageError extends Error {
    /**
 * @description Initializes InvalidImageError with dependencies required for shared utility behavior.
 * @param message - Input message required to run this routine.
 */
constructor(message: string) {
    super(message);
    this.name = "InvalidImageError";
  }
}

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const MAX_DIMENSION = 4000;
const ALLOWED_FORMATS = ["jpeg", "png", "webp"];

export class ImageValidator {
    /**
 * @description Validates and process for shared utility behavior.
 * @param buffer - Input buffer required to validate input data.
 * @returns Resolves when the routine has finished.
 */
static async validateAndProcess(buffer: Buffer): Promise<Buffer> {
    if (buffer.length > MAX_FILE_SIZE) {
      throw new FileTooLargeError(
        `Image too large. Max size is ${MAX_FILE_SIZE / 1024 / 1024}MB`,
      );
    }

    let image: sharp.Sharp;
    try {
      image = sharp(buffer);
    } catch {
      throw new InvalidImageError("Invalid image file");
    }

    const metadata = await image.metadata();

    if (!metadata.format || !ALLOWED_FORMATS.includes(metadata.format)) {
      throw new InvalidImageError(
        `Invalid format. Allowed: ${ALLOWED_FORMATS.join(", ")}`,
      );
    }

    const pixels = (metadata.width || 0) * (metadata.height || 0);
    if (pixels > MAX_DIMENSION * MAX_DIMENSION) {
      throw new InvalidImageError(
        `Image dimensions too large. Max: ${MAX_DIMENSION}x${MAX_DIMENSION}`,
      );
    }

    if (
      (metadata.width || 0) > MAX_DIMENSION ||
      (metadata.height || 0) > MAX_DIMENSION
    ) {
      throw new InvalidImageError(
        `Image dimensions exceed ${MAX_DIMENSION}px`,
      );
    }

    try {
      const processed = await image
        .resize(800, 800, {
          fit: "inside",
          withoutEnlargement: true,
        })
        .rotate()
        .jpeg({ quality: 85 })
        .toBuffer();

      logger.info(
        `[ImageValidator] Processed image: ${buffer.length} -> ${processed.length} bytes`,
      );
      return processed;
    } catch (err) {
      logger.error("[ImageValidator] Processing failed", err);
      throw new InvalidImageError("Failed to process image");
    }
  }

    /**
 * @description Validates attachment for shared utility behavior.
 * @param attachment - Input attachment required to validate input data.
 * @returns True when the check passes; otherwise false.
 */
static validateAttachment(attachment: any): { valid: boolean; error?: string } {
    if (!attachment.contentType?.startsWith("image/")) {
      return { valid: false, error: "Attachment must be an image" };
    }

    if (typeof attachment.size === "number" && attachment.size > MAX_FILE_SIZE) {
      return {
        valid: false,
        error: `File too large. Max size is ${MAX_FILE_SIZE / 1024 / 1024}MB`,
      };
    }

    return { valid: true };
  }
}
