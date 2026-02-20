/**
 * @file src/utils/InputValidator.ts
 * @description Provides reusable input validator utilities that centralize shared helper behavior used throughout TF-A features.
 */
export class InputValidator {
    /**
 * @description Handles prompt for shared utility behavior.
 * @param input - Input input required to run this routine.
 * @param maxLength - Input max length required to run this routine.
 * @returns Returns the computed result for this routine.
 */
static sanitizePrompt(input: string, maxLength: number = 2000): string {
    if (typeof input !== "string") {
      throw new Error("Input must be a string");
    }

    return input
      .replace(/\bsystem\s*:/gi, "")
      .replace(/\bassistant\s*:/gi, "")
      .replace(/\buser\s*:/gi, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLength);
  }

    /**
 * @description Validates name for shared utility behavior.
 * @param name - Input name required to validate input data.
 * @returns True when the check passes; otherwise false.
 */
static validateName(name: string): { valid: boolean; error?: string } {
    if (typeof name !== "string") {
      return { valid: false, error: "Name must be a string" };
    }

    const trimmed = name.trim();

    if (trimmed.length === 0) {
      return { valid: false, error: "Name cannot be empty" };
    }

    if (trimmed.length > 50) {
      return { valid: false, error: "Name too long (max 50 characters)" };
    }

    const dangerous = ["__proto__", "constructor", "prototype"];
    if (dangerous.includes(trimmed.toLowerCase())) {
      return { valid: false, error: "Invalid name" };
    }

    if (!/^[a-zA-Z\s'\-]+$/i.test(trimmed)) {
      return { valid: false, error: "Name contains invalid characters" };
    }

    return { valid: true };
  }

    /**
 * @description Validates url for shared utility behavior.
 * @param url - Input url required to validate input data.
 * @returns True when the check passes; otherwise false.
 */
static validateUrl(url: string): { valid: boolean; error?: string } {
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        return { valid: false, error: "URL must use http or https" };
      }
      return { valid: true };
    } catch {
      return { valid: false, error: "Invalid URL format" };
    }
  }

    /**
 * @description Handles string for shared utility behavior.
 * @param val - Input val required to run this routine.
 * @param fieldName - Input field name required to run this routine.
 * @returns Returns the computed result for this routine.
 */
static assertString(val: unknown, fieldName: string): asserts val is string {
    if (typeof val !== "string" || val.trim().length === 0) {
      throw new Error(`${fieldName} must be a non-empty string`);
    }
  }

    /**
 * @description Validates discord id for shared utility behavior.
 * @param id - Input id required to validate input data.
 * @returns True when the check passes; otherwise false.
 */
static validateDiscordId(id: string): boolean {
    return /^\d{17,19}$/.test(id);
  }
}
