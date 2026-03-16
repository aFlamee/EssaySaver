import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { MAX_LOG_FILE_BYTES, TextFileLogger } from "./logger";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map(async (directory) => {
      await fs.rm(directory, { recursive: true, force: true });
    }),
  );
});

describe("TextFileLogger", () => {
  it("writes log entries to LOGS.txt", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-logger-"));
    tempDirs.push(tempDir);
    const logPath = path.join(tempDir, "LOGS.txt");
    const logger = new TextFileLogger(logPath);

    await logger.write({
      level: "info",
      source: "main",
      scope: "app.start",
      message: "App gestartet",
      timestamp: "2026-03-15T10:00:00.000Z",
    });

    const content = await fs.readFile(logPath, "utf8");
    expect(content).toBe("2026-03-15T10:00:00.000Z INFO main app.start App gestartet\n");
  });

  it("appends multiple log entries", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-logger-append-"));
    tempDirs.push(tempDir);
    const logPath = path.join(tempDir, "LOGS.txt");
    const logger = new TextFileLogger(logPath);

    await logger.info("runtime.initialize", "Initialisierung gestartet");
    await logger.error("runtime.error", "Ein Fehler ist aufgetreten");

    const content = await fs.readFile(logPath, "utf8");
    expect(content).toContain("INFO main runtime.initialize Initialisierung gestartet");
    expect(content).toContain("ERROR main runtime.error Ein Fehler ist aufgetreten");
  });

  it("rotates LOGS.txt into LOGS.prev.txt when the size limit is exceeded", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-logger-rotate-"));
    tempDirs.push(tempDir);
    const logPath = path.join(tempDir, "LOGS.txt");
    const previousLogPath = path.join(tempDir, "LOGS.prev.txt");
    const logger = new TextFileLogger(logPath);

    await fs.writeFile(logPath, "x".repeat(MAX_LOG_FILE_BYTES + 1), "utf8");

    await logger.warn("logger.rotate", "Neue Datei begonnen");

    const [currentContent, previousContent] = await Promise.all([
      fs.readFile(logPath, "utf8"),
      fs.readFile(previousLogPath, "utf8"),
    ]);

    expect(currentContent).toContain("WARN main logger.rotate Neue Datei begonnen");
    expect(previousContent.length).toBe(MAX_LOG_FILE_BYTES + 1);
  });

  it("writes multi-line details below the first line", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-logger-details-"));
    tempDirs.push(tempDir);
    const logPath = path.join(tempDir, "LOGS.txt");
    const logger = new TextFileLogger(logPath);

    await logger.write({
      level: "error",
      source: "renderer",
      scope: "window.error",
      message: "Unbehandelter Renderer-Fehler",
      details: "Error: kaputt\n    at App.tsx:10:2",
      timestamp: "2026-03-15T10:00:00.000Z",
    });

    const content = await fs.readFile(logPath, "utf8");
    expect(content).toContain(
      "2026-03-15T10:00:00.000Z ERROR renderer window.error Unbehandelter Renderer-Fehler",
    );
    expect(content).toContain("Error: kaputt\n    at App.tsx:10:2");
  });
});
