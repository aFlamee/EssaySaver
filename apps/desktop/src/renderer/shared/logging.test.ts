import { describe, expect, it, vi } from "vitest";

import {
  createAsyncActionLogEntry,
  createUnhandledRejectionLogger,
  createWindowErrorLogger,
  registerGlobalErrorLogging,
} from "./logging";

describe("renderer logging", () => {
  it("creates a structured log entry for async action errors", () => {
    const error = new Error("Aktion fehlgeschlagen");

    const entry = createAsyncActionLogEntry("project:create", error);

    expect(entry).toMatchObject({
      level: "error",
      scope: "project:create",
      message: "Aktion fehlgeschlagen",
    });
    expect(entry.details).toContain("Error: Aktion fehlgeschlagen");
  });

  it("logs global window errors", async () => {
    const logEntry = vi.fn(async () => {});
    const handleWindowError = createWindowErrorLogger(logEntry);

    handleWindowError({
      message: "Kaputt",
      error: new Error("Kaputt"),
      filename: "App.tsx",
      lineno: 12,
      colno: 5,
    });

    expect(logEntry).toHaveBeenCalledWith({
      level: "error",
      scope: "window.error",
      message: "Kaputt",
      details: expect.stringContaining("Error: Kaputt"),
    });
  });

  it("logs unhandled promise rejections", async () => {
    const logEntry = vi.fn(async () => {});
    const handleUnhandledRejection = createUnhandledRejectionLogger(logEntry);

    handleUnhandledRejection({
      reason: new Error("Promise fehlgeschlagen"),
    });

    expect(logEntry).toHaveBeenCalledWith({
      level: "error",
      scope: "window.unhandledrejection",
      message: "Promise fehlgeschlagen",
      details: expect.stringContaining("Error: Promise fehlgeschlagen"),
    });
  });

  it("registers and unregisters both global listeners", () => {
    const listeners = new Map<string, EventListener>();
    const target = {
      addEventListener: vi.fn((type: string, listener: EventListener) => {
        listeners.set(type, listener);
      }),
      removeEventListener: vi.fn((type: string, listener: EventListener) => {
        if (listeners.get(type) === listener) {
          listeners.delete(type);
        }
      }),
    } as unknown as Pick<Window, "addEventListener" | "removeEventListener">;

    const dispose = registerGlobalErrorLogging(
      target,
      vi.fn(async () => {}),
    );

    expect(target.addEventListener).toHaveBeenCalledTimes(2);
    expect(listeners.has("error")).toBe(true);
    expect(listeners.has("unhandledrejection")).toBe(true);

    dispose();

    expect(target.removeEventListener).toHaveBeenCalledTimes(2);
    expect(listeners.size).toBe(0);
  });
});
