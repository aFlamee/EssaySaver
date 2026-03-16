import type {
  AppLocale,
  AppState,
  BackupPolicy,
  Project,
  Snapshot,
  SystemRequirements,
} from "@essaysaver/contracts";

export * from "./theme";

export const defaultBackupPolicy: BackupPolicy = {
  intervalMinutes: 5,
  autoSnapshotEnabled: false,
  pushPolicy: "immediate",
  manualMessageRequired: true,
  projectScope: "all",
  selectedProjectIds: [],
};

export function normalizeBackupPolicy(
  policy: Partial<BackupPolicy> | null | undefined,
): BackupPolicy {
  return {
    intervalMinutes:
      typeof policy?.intervalMinutes === "number" &&
      Number.isInteger(policy.intervalMinutes) &&
      policy.intervalMinutes > 0
        ? policy.intervalMinutes
        : defaultBackupPolicy.intervalMinutes,
    autoSnapshotEnabled:
      typeof policy?.autoSnapshotEnabled === "boolean"
        ? policy.autoSnapshotEnabled
        : defaultBackupPolicy.autoSnapshotEnabled,
    pushPolicy: policy?.pushPolicy === "deferred" ? "deferred" : defaultBackupPolicy.pushPolicy,
    manualMessageRequired:
      typeof policy?.manualMessageRequired === "boolean"
        ? policy.manualMessageRequired
        : defaultBackupPolicy.manualMessageRequired,
    projectScope: policy?.projectScope === "selected" ? "selected" : "all",
    selectedProjectIds: Array.isArray(policy?.selectedProjectIds)
      ? [...new Set(policy.selectedProjectIds.filter((projectId) => typeof projectId === "string"))]
      : [],
  };
}

export function pruneBackupPolicyProjectSelection(
  policy: BackupPolicy,
  projects: Pick<Project, "id">[],
): BackupPolicy {
  if (policy.projectScope !== "selected") {
    return policy;
  }

  const validProjectIds = new Set(projects.map((project) => project.id));
  const nextSelectedProjectIds = policy.selectedProjectIds.filter((projectId) =>
    validProjectIds.has(projectId),
  );

  if (nextSelectedProjectIds.length === policy.selectedProjectIds.length) {
    return policy;
  }

  return {
    ...policy,
    selectedProjectIds: nextSelectedProjectIds,
  };
}

export function filterProjectsForAutomaticSnapshots(
  policy: BackupPolicy,
  projects: Project[],
): Project[] {
  if (policy.projectScope === "all") {
    return projects;
  }

  const selectedProjectIds = new Set(policy.selectedProjectIds);
  return projects.filter((project) => selectedProjectIds.has(project.id));
}

export function slugifyProjectName(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "essay"
  );
}

export function shouldRunAutomaticSnapshot(
  policy: BackupPolicy,
  lastRunAt: Date | null,
  now: Date,
): boolean {
  if (!policy.autoSnapshotEnabled) {
    return false;
  }

  if (!lastRunAt) {
    return true;
  }

  const diffMinutes = (now.getTime() - lastRunAt.getTime()) / 60_000;
  return diffMinutes >= policy.intervalMinutes;
}

export function sortSnapshotsDescending(snapshots: Snapshot[]): Snapshot[] {
  return [...snapshots].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export function buildAppState(
  locale: AppLocale,
  appInfo: AppState["appInfo"],
  systemRequirements: SystemRequirements,
  authSession: AppState["authSession"],
  backupPolicy: BackupPolicy,
  themeSettings: AppState["themeSettings"],
  projects: Project[],
  snapshots: Snapshot[],
  errors: string[],
): AppState {
  return {
    locale,
    appInfo,
    systemRequirements,
    authSession,
    backupPolicy,
    themeSettings,
    projects: [...projects].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
    recentSnapshots: sortSnapshotsDescending(snapshots).slice(0, 24),
    errors,
  };
}
