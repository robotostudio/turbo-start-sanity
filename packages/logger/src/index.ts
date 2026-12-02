export class Logger {
  private readonly context: string;

  public constructor(context: string) {
    this.context = context;
  }

  public info(message: string, ...args: unknown[]): void {
    // oxlint-disable-next-line eslint/no-console -- the Logger is the one place that writes to the console (CLAUDE.md)
    console.log(`[${this.context}] INFO: ${message}`, ...args);
  }

  public error(message: string, ...args: unknown[]): void {
    // oxlint-disable-next-line eslint/no-console -- the Logger is the one place that writes to the console (CLAUDE.md)
    console.error(`[${this.context}] ERROR: ${message}`, ...args);
  }

  public warning(message: string, ...args: unknown[]): void {
    // oxlint-disable-next-line eslint/no-console -- the Logger is the one place that writes to the console (CLAUDE.md)
    console.warn(`[${this.context}] WARN: ${message}`, ...args);
  }

  public warn(message: string, ...args: unknown[]): void {
    this.warning(message, ...args);
  }
}
