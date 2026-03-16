import {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  shell,
  type MenuItemConstructorOptions,
} from "electron";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

import {
  applicationResetInputSchema,
  appLocaleSchema,
  createProjectInputSchema,
  createSnapshotInputSchema,
  desktopUpdateStateSchema,
  deleteProjectInputSchema,
  desktopBridgeChannels,
  importProjectInputSchema,
  openExternalUrlInputSchema,
  resetProjectRepositoryInputSchema,
  restoreSnapshotInputSchema,
  type AppLocale,
  type AppInfo,
  type BackupPolicy,
  type SaveCustomThemeInput,
  type UpdateThemeDraftInput,
  writeLogEntryInputSchema,
} from "@essaysaver/contracts";
import { GitHubAuthClient } from "@essaysaver/github";
import { SqliteAppStore } from "@essaysaver/persistence";

import { DesktopUpdater } from "./main/desktop-updater";
import { resolveAppRuntimeConfig, type AppRuntimeConfig } from "./main/app-runtime-config";
import { TextFileLogger } from "./main/logger";
import { normalizeLocale, t } from "./shared/i18n";
import { EssaySaverRuntime } from "./main/runtime";
import { EncryptedSecretStore } from "./main/secret-store";

const appName = process.env.VITE_DEV_SERVER_URL ? "EssaySaver (Dev)" : "EssaySaver";
const appUserModelId = "com.essaysaver.app";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const workspaceRoot = path.resolve(__dirname, "../../..");

loadWorkspaceEnv();

let desktopUpdater: DesktopUpdater | null = null;
const logFilePath = path.join(app.getPath("userData"), "LOGS.txt");

function emitDesktopUpdateState() {
  if (!desktopUpdater) {
    return;
  }

  const nextState = desktopUpdater.getState();
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.isDestroyed()) {
      continue;
    }

    window.webContents.send(
      desktopBridgeChannels.desktopUpdateStateChanged,
      desktopUpdateStateSchema.parse(nextState),
    );
  }
}

async function handleCheckForUpdatesMenuClick() {
  if (!desktopUpdater) {
    return;
  }

  if (!desktopUpdater.getState().enabled) {
    await dialog.showMessageBox({
      type: "info",
      title: "Updates nicht verfügbar",
      message: "Updates sind gerade nicht verfügbar.",
      detail: desktopUpdater.getState().disabledReason ?? "",
      buttons: ["OK"],
    });
    return;
  }

  await desktopUpdater.checkForUpdates();
}

function buildApplicationMenuTemplate(
  appLabel: string,
  locale: AppLocale,
): MenuItemConstructorOptions[] {
  const template: MenuItemConstructorOptions[] = [];

  if (process.platform === "darwin") {
    template.push({
      label: appLabel,
      submenu: [
        { role: "about" },
        {
          label: t(locale, "menu.checkForUpdates"),
          click: () => {
            void handleCheckForUpdatesMenuClick();
          },
        },
        { type: "separator" },
        { role: "services" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" },
      ],
    });
  }

  template.push(
    {
      label: t(locale, "menu.file"),
      submenu: process.platform === "darwin" ? [{ role: "close" }] : [{ role: "quit" }],
    },
    {
      label: t(locale, "menu.edit"),
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: t(locale, "menu.view"),
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: t(locale, "menu.window"),
      submenu:
        process.platform === "darwin"
          ? [{ role: "minimize" }, { role: "zoom" }, { type: "separator" }, { role: "front" }]
          : [{ role: "minimize" }, { role: "close" }],
    },
    {
      label: t(locale, "menu.help"),
      submenu: [
        {
          label: t(locale, "menu.checkForUpdates"),
          click: () => {
            void handleCheckForUpdatesMenuClick();
          },
        },
      ],
    },
  );

  return template;
}

function installApplicationMenu(locale: AppLocale) {
  const menu = Menu.buildFromTemplate(buildApplicationMenuTemplate(appName, locale));
  Menu.setApplicationMenu(menu);
}

function getAppInfo(appRuntimeConfig: AppRuntimeConfig): AppInfo {
  return {
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
    githubConfigured: appRuntimeConfig.githubClientId.length > 0,
  };
}

function loadWorkspaceEnv() {
  for (const envFileName of [".env", ".env.local"]) {
    const envPath = path.join(workspaceRoot, envFileName);
    if (!existsSync(envPath)) {
      continue;
    }

    loadEnvFile(envPath);
  }
}

let runtime: EssaySaverRuntime | null = null;

function getSystemLocale() {
  return normalizeLocale(app.getPreferredSystemLanguages()[0] ?? app.getLocale());
}

async function createMainWindow() {
  const window = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#111111",
    title: appName,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    await window.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    await window.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  return window;
}

async function ensureLogFileExists() {
  await fs.mkdir(path.dirname(logFilePath), { recursive: true });
  await fs.writeFile(logFilePath, "", { flag: "a" });
}

async function openLogFile() {
  await ensureLogFileExists();
  const result = await shell.openPath(logFilePath);
  if (result.length > 0) {
    await appLogger.error("app.openLogFile", "Konnte Fehlerprotokoll nicht öffnen.", result);
    throw new Error(result);
  }

  await appLogger.info("app.openLogFile", "Fehlerprotokoll wurde geöffnet.");
}

async function openLogFolder() {
  await ensureLogFileExists();
  shell.showItemInFolder(logFilePath);
  await appLogger.info("app.openLogFolder", "Ablageort des Fehlerprotokolls wurde geöffnet.");
}

function registerIpcHandlers() {
  ipcMain.handle(desktopBridgeChannels.getBootstrapState, async () => requireRuntime().getState());
  ipcMain.handle(desktopBridgeChannels.refreshSystemRequirements, async () =>
    requireRuntime().refreshSystemRequirements(),
  );
  ipcMain.handle(desktopBridgeChannels.installMissingTools, async () =>
    requireRuntime().installMissingTools(),
  );
  ipcMain.handle(desktopBridgeChannels.openExternalUrl, async (_event, rawInput: unknown) => {
    const input = openExternalUrlInputSchema.parse(rawInput);
    await shell.openExternal(input.url);
  });
  ipcMain.handle(desktopBridgeChannels.writeLogEntry, async (_event, rawInput: unknown) => {
    const input = writeLogEntryInputSchema.parse(rawInput);
    await appLogger.write({
      ...input,
      details: input.details ?? null,
      source: "renderer",
    });
  });
  ipcMain.handle(desktopBridgeChannels.openLogFile, async () => openLogFile());
  ipcMain.handle(desktopBridgeChannels.openLogFolder, async () => openLogFolder());
  ipcMain.handle(desktopBridgeChannels.getDesktopUpdateState, async () => {
    if (!desktopUpdater) {
      throw new Error("The desktop updater has not been initialized yet.");
    }

    return desktopUpdateStateSchema.parse(desktopUpdater.getState());
  });
  ipcMain.handle(desktopBridgeChannels.checkForUpdates, async () => {
    if (!desktopUpdater) {
      throw new Error("The desktop updater has not been initialized yet.");
    }

    return desktopUpdateStateSchema.parse(await desktopUpdater.checkForUpdates());
  });
  ipcMain.handle(desktopBridgeChannels.downloadUpdate, async () => {
    if (!desktopUpdater) {
      throw new Error("The desktop updater has not been initialized yet.");
    }

    return await desktopUpdater.downloadUpdate();
  });
  ipcMain.handle(desktopBridgeChannels.installUpdate, async () => {
    if (!desktopUpdater) {
      throw new Error("The desktop updater has not been initialized yet.");
    }

    return await desktopUpdater.installUpdate();
  });
  ipcMain.handle(desktopBridgeChannels.beginGithubAuth, async () => {
    const auth = await requireRuntime().beginGithubAuth();
    await shell.openExternal(auth.verificationUri);
    return auth;
  });
  ipcMain.handle(desktopBridgeChannels.completeGithubAuth, async () =>
    requireRuntime().completeGithubAuth(),
  );
  ipcMain.handle(desktopBridgeChannels.signOut, async () => requireRuntime().signOut());
  ipcMain.handle(desktopBridgeChannels.createProject, async (_event, rawInput: unknown) =>
    requireRuntime().createProject(createProjectInputSchema.parse(rawInput)),
  );
  ipcMain.handle(desktopBridgeChannels.pickImportSource, async () => {
    const result = await dialog.showOpenDialog({
      properties: ["openFile", "openDirectory"],
    });
    return result.canceled ? null : (result.filePaths[0] ?? null);
  });
  ipcMain.handle(desktopBridgeChannels.importProject, async (_event, rawInput: unknown) =>
    requireRuntime().importProject(importProjectInputSchema.parse(rawInput)),
  );
  ipcMain.handle(desktopBridgeChannels.deleteProject, async (_event, rawInput: unknown) =>
    requireRuntime().deleteProject(deleteProjectInputSchema.parse(rawInput)),
  );
  ipcMain.handle(desktopBridgeChannels.resetProjectRepository, async (_event, rawInput: unknown) =>
    requireRuntime().resetProjectRepository(resetProjectRepositoryInputSchema.parse(rawInput)),
  );
  ipcMain.handle(desktopBridgeChannels.listProjectSnapshots, async (_event, projectId: unknown) => {
    if (typeof projectId !== "string") {
      throw new Error("Project id must be a string.");
    }
    return requireRuntime().listProjectSnapshots(projectId);
  });
  ipcMain.handle(desktopBridgeChannels.createSnapshot, async (_event, rawInput: unknown) =>
    requireRuntime().createSnapshot(createSnapshotInputSchema.parse(rawInput)),
  );
  ipcMain.handle(desktopBridgeChannels.restoreSnapshot, async (_event, rawInput: unknown) =>
    requireRuntime().restoreSnapshot(restoreSnapshotInputSchema.parse(rawInput)),
  );
  ipcMain.handle(desktopBridgeChannels.openProjectFolder, async (_event, projectId: unknown) => {
    if (typeof projectId !== "string") {
      throw new Error("Project id must be a string.");
    }
    await requireRuntime().openProjectFolder(projectId, shell.openPath);
  });
  ipcMain.handle(
    desktopBridgeChannels.openProjectInSystemApp,
    async (_event, projectId: unknown) => {
      if (typeof projectId !== "string") {
        throw new Error("Project id must be a string.");
      }
      await requireRuntime().openProjectInSystemApp(projectId, shell.openPath);
    },
  );
  ipcMain.handle(desktopBridgeChannels.updateLocale, async (_event, rawLocale: unknown) => {
    const locale = await requireRuntime().updateLocale(appLocaleSchema.parse(rawLocale));
    installApplicationMenu(locale);
    return locale;
  });
  ipcMain.handle(desktopBridgeChannels.updateBackupPolicy, async (_event, rawPolicy: unknown) =>
    requireRuntime().updateBackupPolicy(rawPolicy as BackupPolicy),
  );
  ipcMain.handle(desktopBridgeChannels.applyThemePreset, async (_event, themeId: unknown) => {
    if (typeof themeId !== "string") {
      throw new Error("Theme id must be a string.");
    }

    return requireRuntime().applyThemePreset(themeId);
  });
  ipcMain.handle(desktopBridgeChannels.updateThemeDraft, async (_event, rawInput: unknown) =>
    requireRuntime().updateThemeDraft(rawInput as UpdateThemeDraftInput),
  );
  ipcMain.handle(desktopBridgeChannels.saveCustomTheme, async (_event, rawInput: unknown) =>
    requireRuntime().saveCustomTheme(rawInput as SaveCustomThemeInput),
  );
  ipcMain.handle(desktopBridgeChannels.resetApplicationData, async (_event, rawInput: unknown) =>
    requireRuntime().resetApplicationData(applicationResetInputSchema.parse(rawInput)),
  );
  ipcMain.handle(desktopBridgeChannels.factoryReset, async (_event, rawInput: unknown) =>
    requireRuntime().factoryReset(applicationResetInputSchema.parse(rawInput)),
  );
  ipcMain.handle(desktopBridgeChannels.runAutoSnapshotPass, async () =>
    requireRuntime().runAutomaticSnapshotPass(),
  );
}

app.setName(appName);
app.setAppUserModelId(appUserModelId);

const appLogger = new TextFileLogger(logFilePath);
const disposeConsoleCapture = appLogger.installConsoleCapture();
const disposeProcessLogging = appLogger.installProcessErrorLogging();
const disposeAppEventLogging = appLogger.attachAppEventLogging(app);

void appLogger.info(
  "app.start",
  `Starte ${appName}.`,
  `version: ${app.getVersion()}\nplatform: ${process.platform}`,
);

app.whenReady().then(async () => {
  await appLogger.info("app.ready", "Electron-App ist bereit.");
  const appRuntimeConfig = await resolveAppRuntimeConfig(app.getAppPath());
  const userDataPath = app.getPath("userData");
  const store = new SqliteAppStore(
    path.join(userDataPath, "essaysaver.sqlite"),
    path.join(__dirname, "sql-wasm.wasm"),
  );
  const githubClient = new GitHubAuthClient(appRuntimeConfig.githubClientId);
  const secretStore = new EncryptedSecretStore(path.join(userDataPath, "secrets.bin"));
  runtime = new EssaySaverRuntime(
    getAppInfo(appRuntimeConfig),
    store,
    githubClient,
    secretStore,
    getSystemLocale(),
    appLogger,
  );
  await runtime.initialize();
  await appLogger.info("app.runtime", "Laufzeit wurde initialisiert.");
  desktopUpdater = new DesktopUpdater({
    app,
    isDevelopment: Boolean(process.env.VITE_DEV_SERVER_URL),
    openExternalUrl: shell.openExternal,
  });
  desktopUpdater.subscribe(() => {
    emitDesktopUpdateState();
  });
  desktopUpdater.start();
  installApplicationMenu(await runtime.getLocale());
  registerIpcHandlers();
  await createMainWindow();
  await appLogger.info("app.window", "Hauptfenster wurde erstellt.");

  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow();
      await appLogger.info("app.window", "Hauptfenster wurde nach Aktivierung neu erstellt.");
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  void appLogger.info("app.quit", "App wird beendet.");
  desktopUpdater?.dispose();
  disposeAppEventLogging();
  disposeProcessLogging();
  disposeConsoleCapture();
});

function requireRuntime(): EssaySaverRuntime {
  if (!runtime) {
    throw new Error("The runtime has not been initialized yet.");
  }

  return runtime;
}
