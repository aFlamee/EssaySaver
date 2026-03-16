import type {
  AppLocale,
  ApplicationResetInput,
  BackupPolicy,
  DesktopUpdateActionResult,
  DesktopUpdateState,
  OpenExternalUrlInput,
  SaveCustomThemeInput,
  ThemeSettings,
  ThemeSeed,
} from "@essaysaver/contracts";

export async function updateLocale(locale: AppLocale) {
  return window.desktopBridge.updateLocale(locale);
}

export async function updateBackupPolicy(policy: BackupPolicy) {
  return window.desktopBridge.updateBackupPolicy(policy);
}

export async function applyThemePreset(themeId: string): Promise<ThemeSettings> {
  return window.desktopBridge.applyThemePreset(themeId);
}

export async function updateThemeDraft(seed: ThemeSeed): Promise<ThemeSettings> {
  return window.desktopBridge.updateThemeDraft(seed);
}

export async function saveCustomTheme(input: SaveCustomThemeInput): Promise<ThemeSettings> {
  return window.desktopBridge.saveCustomTheme(input);
}

export async function resetApplicationData(input: ApplicationResetInput) {
  return window.desktopBridge.resetApplicationData(input);
}

export async function factoryReset(input: ApplicationResetInput) {
  return window.desktopBridge.factoryReset(input);
}

export async function openExternalUrl(input: OpenExternalUrlInput) {
  return window.desktopBridge.openExternalUrl(input);
}

export async function openLogFile() {
  return window.desktopBridge.openLogFile();
}

export async function openLogFolder() {
  return window.desktopBridge.openLogFolder();
}

export async function getDesktopUpdateState(): Promise<DesktopUpdateState> {
  return window.desktopBridge.getDesktopUpdateState();
}

export async function checkForUpdates(): Promise<DesktopUpdateState> {
  return window.desktopBridge.checkForUpdates();
}

export async function downloadUpdate(): Promise<DesktopUpdateActionResult> {
  return window.desktopBridge.downloadUpdate();
}

export async function installUpdate(): Promise<DesktopUpdateActionResult> {
  return window.desktopBridge.installUpdate();
}
