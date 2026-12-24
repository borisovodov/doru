/**
 * The structural logging port used by packages that need to report
 * diagnostics without owning the logging policy. The composition root
 * supplies an adapter (file/console in main, renderer bridge, MCP logger);
 * packages only call this interface.
 */

export type LogContext = Record<string, unknown>;

export interface Logger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
}

/** A logger that drops every record; the default when no logger is passed. */
export const SILENT_LOGGER: Logger = {
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};
