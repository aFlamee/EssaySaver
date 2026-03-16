import type { WriteLogEntryInput } from "@essaysaver/contracts";

export function writeRendererLogEntry(input: WriteLogEntryInput) {
  return window.desktopBridge.writeLogEntry(input);
}

export function createAsyncActionLogEntry(actionId: string, error: unknown): WriteLogEntryInput {
  return {
    level: "error",
    scope: actionId,
    message: getErrorMessage(error),
    details: getErrorDetails(error),
  };
}

export function createWindowErrorLogger(logEntry: (input: WriteLogEntryInput) => Promise<void>) {
  return (event: {
    message?: string;
    error?: unknown;
    filename?: string;
    lineno?: number;
    colno?: number;
  }) => {
    const location =
      event.filename && typeof event.lineno === "number" && typeof event.colno === "number"
        ? `${event.filename}:${event.lineno}:${event.colno}`
        : null;
    const details = [getErrorDetails(event.error), location].filter(Boolean).join("\n");

    void logEntry({
      level: "error",
      scope: "window.error",
      message: event.message?.trim() || "Unbehandelter Renderer-Fehler",
      details: details.length > 0 ? details : null,
    });
  };
}

export function createUnhandledRejectionLogger(
  logEntry: (input: WriteLogEntryInput) => Promise<void>,
) {
  return (event: { reason?: unknown }) => {
    const reason = event.reason;

    void logEntry({
      level: "error",
      scope: "window.unhandledrejection",
      message:
        reason instanceof Error
          ? reason.message
          : typeof reason === "string" && reason.trim().length > 0
            ? reason
            : "Unbehandelte Promise-Ablehnung",
      details: getErrorDetails(reason),
    });
  };
}

export function registerGlobalErrorLogging(
  target: Pick<Window, "addEventListener" | "removeEventListener"> = window,
  logEntry: (input: WriteLogEntryInput) => Promise<void> = writeRendererLogEntry,
) {
  const handleWindowError = createWindowErrorLogger(logEntry) as EventListener;
  const handleUnhandledRejection = createUnhandledRejectionLogger(logEntry) as EventListener;

  target.addEventListener("error", handleWindowError);
  target.addEventListener("unhandledrejection", handleUnhandledRejection);

  return () => {
    target.removeEventListener("error", handleWindowError);
    target.removeEventListener("unhandledrejection", handleUnhandledRejection);
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function getErrorDetails(error: unknown): string | null {
  if (error instanceof Error) {
    return error.stack ?? error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  if (error == null) {
    return null;
  }

  try {
    return JSON.stringify(error, null, 2);
  } catch {
    return String(error);
  }
}
