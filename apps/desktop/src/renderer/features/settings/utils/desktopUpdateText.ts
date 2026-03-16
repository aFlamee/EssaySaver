import type { DesktopUpdateState } from "@essaysaver/contracts";

import { resolveDesktopUpdateButtonAction } from "../desktopUpdate.logic";

export function getDesktopUpdateStatusText(
  state: DesktopUpdateState,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  if (!state.enabled) {
    return state.disabledReason ?? t("settings.updatesStatusDisabled");
  }

  switch (state.status) {
    case "idle":
      return t("settings.updatesStatusIdle");
    case "checking":
      return t("settings.updatesStatusChecking");
    case "up-to-date":
      return t("settings.updatesStatusUpToDate");
    case "available":
      if (state.behavior === "manual-download") {
        return t("settings.updatesStatusDownloadReadyMac", {
          version: state.availableVersion ?? state.currentVersion,
        });
      }

      return t("settings.updatesStatusAvailable", {
        version: state.availableVersion ?? state.currentVersion,
      });
    case "downloading":
      return t("settings.updatesStatusDownloading", {
        version: state.availableVersion ?? state.currentVersion,
        progress: Math.floor(state.downloadPercent ?? 0),
      });
    case "downloaded":
      return t("settings.updatesStatusDownloaded", {
        version: state.downloadedVersion ?? state.currentVersion,
      });
    case "error":
      if (state.errorContext === "check") {
        return t("settings.updatesStatusErrorCheck");
      }

      return state.message ?? t("settings.updatesStatusErrorCheck");
    case "disabled":
      return state.disabledReason ?? t("settings.updatesStatusDisabled");
  }
}

export function getDesktopUpdateButtonLabel(
  state: DesktopUpdateState,
  pendingAction: "check" | "download" | "install" | null,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  const action = resolveDesktopUpdateButtonAction(state);

  if (pendingAction === "check" || state.status === "checking") {
    return t("settings.updatesActionChecking");
  }

  if (pendingAction === "download" || state.status === "downloading") {
    return t("settings.updatesActionDownloading");
  }

  if (action === "install") {
    return t("settings.updatesActionInstall");
  }

  if (action === "download") {
    return state.behavior === "manual-download"
      ? t("settings.updatesActionOpenDownload")
      : t("settings.updatesActionDownload");
  }

  return t("settings.updatesActionCheck");
}
