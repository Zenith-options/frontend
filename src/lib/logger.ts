/**
 * Structured logger — src/lib/logger.ts
 *
 * Single JSON line per event on stderr so the platform log collector can
 * parse it without a custom parser. Never throws: logging must not become a
 * failure mode for the request path that emits the log line.
 *
 * Usage:
 *   import { logger } from "@/lib/logger";
 *   logger.info("bff proxy request", { path, status, upstreamMs });
 *   logger.error("bff proxy upstream failure", { path, status, errorClass });
 */

export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogFields = Record<string, unknown>;

function safeValue(value: unknown): unknown {
  return value instanceof Error ? { name: value.name, message: value.message } : value;
}

function emit(level: LogLevel, msg: string, fields: LogFields = {}): void {
  try {
    const line = JSON.stringify({
      level,
      time: new Date().toISOString(),
      msg,
      ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, safeValue(v)])),
    });
    process.stderr.write(`${line}\n`);
  } catch {
    // Logging is best-effort; a bad field must never break the caller.
  }
}

export const logger = {
  debug: (msg: string, fields?: LogFields) => emit("debug", msg, fields),
  info: (msg: string, fields?: LogFields) => emit("info", msg, fields),
  warn: (msg: string, fields?: LogFields) => emit("warn", msg, fields),
  error: (msg: string, fields?: LogFields) => emit("error", msg, fields),
};
