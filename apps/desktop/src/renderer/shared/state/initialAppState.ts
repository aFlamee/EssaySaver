import type { AppState, DesktopUpdateState } from "@essaysaver/contracts";
import { defaultBackupPolicy, defaultThemeSettings } from "@essaysaver/domain";
import { desktopPackageVersion } from "../../../shared/desktop-package";

export const initialAppState: AppState = {
  locale: "en",
  appInfo: {
    name: "EssaySaver",
    version: desktopPackageVersion,
    platform: "loading",
    githubConfigured: false,
  },
  systemRequirements: {
    gitInstalled: false,
    gitLfsInstalled: false,
    projectActionsEnabled: false,
    blockingReason: null,
  },
  authSession: null,
  backupPolicy: defaultBackupPolicy,
  themeSettings: defaultThemeSettings,
  projects: [],
  recentSnapshots: [],
  errors: [],
};

export const initialDesktopUpdateState: DesktopUpdateState = {
  enabled: false,
  disabledReason: null,
  behavior: "auto-install",
  status: "disabled",
  currentVersion: desktopPackageVersion,
  availableVersion: null,
  downloadedVersion: null,
  downloadPercent: null,
  checkedAt: null,
  message: null,
  errorContext: null,
  canRetry: false,
  targetArch: null,
  downloadUrl: null,
  releaseUrl: null,
};
