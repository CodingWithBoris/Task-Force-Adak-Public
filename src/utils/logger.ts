type LogLevel = "debug" | "info" | "warn" | "error";

class Logger {
  private format(level: LogLevel, message: string): string {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  }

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

  private write(level: LogLevel, message: string, meta?: unknown): void {
    const line = this.format(level, message);
    const normalized = this.normalizeMeta(meta);
    this.output(level, line, normalized);
  }

  debug(message: string, meta?: unknown): void {
    this.write("debug", message, meta);
  }

  info(message: string, meta?: unknown): void {
    this.write("info", message, meta);
  }

  warn(message: string, meta?: unknown): void {
    this.write("warn", message, meta);
  }

  error(message: string, meta?: unknown): void {
    this.write("error", message, meta);
  }
}

const logger = new Logger();
export default logger;
