import fs from "node:fs/promises";
import path from "node:path";
import { format } from "node:util";

import type { App, WebContents } from "electron";

import type { LogLevel } from "@essaysaver/contracts";

export const MAX_LOG_FILE_BYTES = 5 * 1024 * 1024;

export type LogSource = "main" | "renderer";

export type AppLogEntry = {
  level: LogLevel;
  source: LogSource;
  scope: string;
  message: string;
  details?: string | null;
  timestamp?: string;
};

export interface AppLogger {
  write(entry: AppLogEntry): Promise<void>;
  info(scope: string, message: string, details?: string | null, source?: LogSource): Promise<void>;
  warn(scope: string, message: string, details?: string | null, source?: LogSource): Promise<void>;
  error(scope: string, message: string, details?: string | null, source?: LogSource): Promise<void>;
}

export const noopAppLogger: AppLogger = {
  write: async () => {},
  info: async () => {},
  warn: async () => {},
  error: async () => {},
};

export class TextFileLogger implements AppLogger {
  private pendingWrite: Promise<void> = Promise.resolve();
  private readonly originalConsole = {
    info: console.info.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
  };

  constructor(
    private readonly logFilePath: string,
    private readonly maxLogFileBytes = MAX_LOG_FILE_BYTES,
  ) {}

  write(entry: AppLogEntry): Promise<void> {
    const nextWrite = this.pendingWrite
      .catch(() => {})
      .then(() => this.writeEntry(entry))
      .catch((error) => {
        this.originalConsole.error(
          `[logger] Failed to write log entry: ${stringifyUnknown(error)}`,
        );
      });

    this.pendingWrite = nextWrite;
    return nextWrite;
  }

  info(
    scope: string,
    message: string,
    details?: string | null,
    source: LogSource = "main",
  ): Promise<void> {
    return this.write({
      level: "info",
      source,
      scope,
      message,
      details: details ?? null,
    });
  }

  warn(
    scope: string,
    message: string,
    details?: string | null,
    source: LogSource = "main",
  ): Promise<void> {
    return this.write({
      level: "warn",
      source,
      scope,
      message,
      details: details ?? null,
    });
  }

  error(
    scope: string,
    message: string,
    details?: string | null,
    source: LogSource = "main",
  ): Promise<void> {
    return this.write({
      level: "error",
      source,
      scope,
      message,
      details: details ?? null,
    });
  }

  installConsoleCapture(): () => void {
    const createConsoleHandler =
      (level: LogLevel, originalMethod: (...args: unknown[]) => void) =>
      (...args: unknown[]) => {
        originalMethod(...args);
        void this.write({
          level,
          source: "main",
          scope: "console",
          message: format(...args),
        });
      };

    console.info = createConsoleHandler("info", this.originalConsole.info);
    console.warn = createConsoleHandler("warn", this.originalConsole.warn);
    console.error = createConsoleHandler("error", this.originalConsole.error);

    return () => {
      console.info = this.originalConsole.info;
      console.warn = this.originalConsole.warn;
      console.error = this.originalConsole.error;
    };
  }

  installProcessErrorLogging(): () => void {
    const handleUnhandledRejection = (reason: unknown) => {
      const errorDetails = getErrorDetails(reason);
      const message = reason instanceof Error ? reason.message : "Unhandled promise rejection";
      void this.error("process.unhandledRejection", message, errorDetails);
    };

    const handleUncaughtExceptionMonitor = (error: Error, origin: string) => {
      const details = [error.stack ?? error.message, `origin: ${origin}`]
        .filter(Boolean)
        .join("\n");
      void this.error("process.uncaughtException", error.message, details);
    };

    process.on("unhandledRejection", handleUnhandledRejection);
    process.on("uncaughtExceptionMonitor", handleUncaughtExceptionMonitor);

    return () => {
      process.off("unhandledRejection", handleUnhandledRejection);
      process.off("uncaughtExceptionMonitor", handleUncaughtExceptionMonitor);
    };
  }

  attachAppEventLogging(app: App): () => void {
    const handleRenderProcessGone = (
      _event: Electron.Event,
      contents: WebContents,
      details: Electron.RenderProcessGoneDetails,
    ) => {
      void this.error(
        "app.render-process-gone",
        `Renderer process ended for window ${contents.id}.`,
        formatGoneDetails(details),
      );
    };

    const handleWebContentsCreated = (_event: Electron.Event, contents: WebContents) => {
      const handleContentsGone = (
        _goneEvent: Electron.Event,
        details: Electron.RenderProcessGoneDetails,
      ) => {
        void this.error(
          "webContents.render-process-gone",
          `Renderer process ended for webContents ${contents.id}.`,
          formatGoneDetails(details),
        );
      };

      const handleUnresponsive = () => {
        void this.warn(
          "webContents.unresponsive",
          `Renderer became unresponsive for webContents ${contents.id}.`,
        );
      };

      contents.on("render-process-gone", handleContentsGone);
      contents.on("unresponsive", handleUnresponsive);
    };

    app.on("render-process-gone", handleRenderProcessGone);
    app.on("web-contents-created", handleWebContentsCreated);

    return () => {
      app.off("render-process-gone", handleRenderProcessGone);
      app.off("web-contents-created", handleWebContentsCreated);
    };
  }

  private async writeEntry(entry: AppLogEntry): Promise<void> {
    await fs.mkdir(path.dirname(this.logFilePath), { recursive: true });
    await this.rotateIfNeeded();
    await fs.appendFile(this.logFilePath, formatLogEntry(entry), "utf8");
  }

  private async rotateIfNeeded(): Promise<void> {
    try {
      const stats = await fs.stat(this.logFilePath);
      if (stats.size <= this.maxLogFileBytes) {
        return;
      }
    } catch (error) {
      if (isMissingFileError(error)) {
        return;
      }

      throw error;
    }

    const previousLogPath = getPreviousLogPath(this.logFilePath);
    await fs.rm(previousLogPath, { force: true });
    await fs.rename(this.logFilePath, previousLogPath);
  }
}

function formatLogEntry(entry: AppLogEntry): string {
  const timestamp = entry.timestamp ?? new Date().toISOString();
  const firstLine = [
    timestamp,
    entry.level.toUpperCase(),
    entry.source,
    entry.scope,
    sanitizeLine(entry.message),
  ].join(" ");
  const details = sanitizeDetails(entry.details);

  if (!details) {
    return `${firstLine}\n`;
  }

  return `${firstLine}\n${details}\n`;
}

function sanitizeLine(value: string): string {
  return value.replace(/\r\n/g, "\n").replace(/\n/g, " ").trim();
}

function sanitizeDetails(details: string | null | undefined): string | null {
  if (!details) {
    return null;
  }

  const normalized = details.replace(/\r\n/g, "\n").trim();
  return normalized.length > 0 ? normalized : null;
}

function getPreviousLogPath(logFilePath: string): string {
  const directory = path.dirname(logFilePath);
  const extension = path.extname(logFilePath);
  const basename = path.basename(logFilePath, extension);
  return path.join(directory, `${basename}.prev${extension}`);
}

function formatGoneDetails(details: Electron.RenderProcessGoneDetails): string {
  return [`reason: ${details.reason}`, `exitCode: ${details.exitCode}`].join("\n");
}

function getErrorDetails(error: unknown): string | null {
  if (error instanceof Error) {
    return error.stack ?? error.message;
  }

  return stringifyUnknown(error);
}

function stringifyUnknown(value: unknown): string | null {
  if (value == null) {
    return null;
  }

  if (typeof value === "string") {
    return value;
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function isMissingFileError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
