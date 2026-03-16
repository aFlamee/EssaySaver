import type { AppLocale, Project } from "@essaysaver/contracts";
import type { ProjectPanelState } from "@essaysaver/ui-state";

import { formatDateTime, t } from "../../../shared/i18n";

export function formatSyncState(locale: AppLocale, syncState: Project["syncState"]): string {
  switch (syncState) {
    case "idle":
      return t(locale, "status.synced");
    case "offline":
      return t(locale, "status.offline");
    case "error":
      return t(locale, "status.error");
    default:
      return syncState;
  }
}

export function formatProjectPreview(locale: AppLocale, panel: ProjectPanelState): string {
  const status = formatSyncState(locale, panel.project.syncState);
  const latestSnapshotAt = panel.latestSnapshot?.createdAt ?? panel.project.lastSnapshotAt;

  return latestSnapshotAt
    ? `${status} · ${formatDateTime(locale, latestSnapshotAt)}`
    : `${status} · ${t(locale, "projects.previewNoBackup")}`;
}

export function formatProjectTimestamp(locale: AppLocale, value: string | null): string {
  if (!value) {
    return t(locale, "common.notAvailable");
  }

  return formatDateTime(locale, value);
}
