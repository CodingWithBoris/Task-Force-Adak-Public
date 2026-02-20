/**
 * @file src/utils/logger.ts
 * @description Provides reusable logger utilities that centralize shared helper behavior used throughout TF-A features.
 */
type LogLevel = "debug" | "info" | "warn" | "error";

class Logger {
    /**
 * @description Formats logic for shared utility behavior.
 * @param level - Input level required to format outgoing content.
 * @param message - Input message required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
private format(level: LogLevel, message: string): string {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  }

    /**
 * @description Handles meta for shared utility behavior.
 * @param meta - Input meta required to run this routine.
 * @returns Returns the computed result for this routine.
 */
private normalizeMeta(meta?: unknown): unknown {
    if (meta instanceof Error) {
      return {
        name: meta.name,
        message: meta.message,
        stack: meta.stack,
      };
    }

    return meta;
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @param level - Input level required to run this routine.
 * @param line - Input line required to run this routine.
 * @param meta - Input meta required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
private output(level: LogLevel, line: string, meta?: unknown): void {
    if (meta === undefined) {
      switch (level) {
        case "error":
          console.error(line);
          return;
        case "warn":
          console.warn(line);
          return;
        case "info":
          console.info(line);
          return;
        case "debug":
          console.debug(line);
          return;
        default:
          console.log(line);
          return;
      }
    }

    switch (level) {
      case "error":
        console.error(line, meta);
        return;
      case "warn":
        console.warn(line, meta);
        return;
      case "info":
        console.info(line, meta);
        return;
      case "debug":
        console.debug(line, meta);
        return;
      default:
        console.log(line, meta);
        return;
    }
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @param level - Input level required to run this routine.
 * @param message - Input message required to run this routine.
 * @param meta - Input meta required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
private write(level: LogLevel, message: string, meta?: unknown): void {
    const line = this.format(level, message);
    const normalized = this.normalizeMeta(meta);
    this.output(level, line, normalized);
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @param message - Input message required to run this routine.
 * @param meta - Input meta required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
debug(message: string, meta?: unknown): void {
    this.write("debug", message, meta);
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @param message - Input message required to run this routine.
 * @param meta - Input meta required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
info(message: string, meta?: unknown): void {
    this.write("info", message, meta);
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @param message - Input message required to run this routine.
 * @param meta - Input meta required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
warn(message: string, meta?: unknown): void {
    this.write("warn", message, meta);
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @param message - Input message required to run this routine.
 * @param meta - Input meta required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
error(message: string, meta?: unknown): void {
    this.write("error", message, meta);
  }
}

const logger = new Logger();
export default logger;
