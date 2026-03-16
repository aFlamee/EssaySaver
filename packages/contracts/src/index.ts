import { z } from "zod";

export const syncStateSchema = z.enum(["idle", "pending", "pushing", "error", "offline"]);
export type SyncState = z.infer<typeof syncStateSchema>;

export const pushPolicySchema = z.enum(["immediate", "deferred"]);
export type PushPolicy = z.infer<typeof pushPolicySchema>;

export const projectStatusSchema = z.enum(["ready", "auth-required", "sync-error"]);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

export const backupProjectScopeSchema = z.enum(["all", "selected"]);
export type BackupProjectScope = z.infer<typeof backupProjectScopeSchema>;

export const snapshotKindSchema = z.enum(["automatic", "manual", "restore-protection", "restore"]);
export type SnapshotKind = z.infer<typeof snapshotKindSchema>;

export const authProviderSchema = z.literal("github");
export type AuthProvider = z.infer<typeof authProviderSchema>;

export const appLocaleSchema = z.enum(["de", "en"]);
export type AppLocale = z.infer<typeof appLocaleSchema>;

export const logLevelSchema = z.enum(["info", "warn", "error"]);
export type LogLevel = z.infer<typeof logLevelSchema>;

export const authSessionSchema = z.object({
  provider: authProviderSchema,
  githubUser: z.string(),
  tokenRef: z.string(),
  scopes: z.array(z.string()),
  expiresAt: z.string().nullable(),
});
export type AuthSession = z.infer<typeof authSessionSchema>;

export const backupPolicySchema = z.object({
  intervalMinutes: z.number().int().positive(),
  autoSnapshotEnabled: z.boolean(),
  pushPolicy: pushPolicySchema,
  manualMessageRequired: z.boolean(),
  projectScope: backupProjectScopeSchema,
  selectedProjectIds: z.array(z.string()),
});
export type BackupPolicy = z.infer<typeof backupPolicySchema>;

export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export type HexColor = z.infer<typeof hexColorSchema>;

export const themeSeedSchema = z.object({
  accent: hexColorSchema,
  background: hexColorSchema,
  surface: hexColorSchema,
  surfaceContrast: z.number().int().min(0).max(100),
});
export type ThemeSeed = z.infer<typeof themeSeedSchema>;

export const themePresetSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  seed: themeSeedSchema,
});
export type ThemePreset = z.infer<typeof themePresetSchema>;

export const themeSettingsSchema = z.object({
  activeThemeId: z.string().nullable(),
  draft: themeSeedSchema,
  customThemes: z.array(themePresetSchema),
});
export type ThemeSettings = z.infer<typeof themeSettingsSchema>;

export const projectSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  rootPath: z.string(),
  remoteUrl: z.string(),
  visibility: z.literal("private"),
  status: projectStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  lastSnapshotAt: z.string().nullable(),
  syncState: syncStateSchema,
});
export type Project = z.infer<typeof projectSchema>;

export const snapshotSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  kind: snapshotKindSchema,
  message: z.string(),
  commitHash: z.string(),
  createdAt: z.string(),
  pushState: syncStateSchema,
});
export type Snapshot = z.infer<typeof snapshotSchema>;

export const projectSummarySchema = z.object({
  project: projectSchema,
  snapshots: z.array(snapshotSchema),
});
export type ProjectSummary = z.infer<typeof projectSummarySchema>;

export const appInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
  platform: z.string(),
  githubConfigured: z.boolean(),
});
export type AppInfo = z.infer<typeof appInfoSchema>;

export const desktopUpdateBehaviorSchema = z.enum(["auto-install", "manual-download"]);
export type DesktopUpdateBehavior = z.infer<typeof desktopUpdateBehaviorSchema>;

export const desktopUpdateStatusSchema = z.enum([
  "disabled",
  "idle",
  "checking",
  "up-to-date",
  "available",
  "downloading",
  "downloaded",
  "error",
]);
export type DesktopUpdateStatus = z.infer<typeof desktopUpdateStatusSchema>;

export const desktopUpdateErrorContextSchema = z.enum(["check", "download", "install"]);
export type DesktopUpdateErrorContext = z.infer<typeof desktopUpdateErrorContextSchema>;

export const desktopUpdateTargetArchSchema = z.enum(["x64", "arm64"]);
export type DesktopUpdateTargetArch = z.infer<typeof desktopUpdateTargetArchSchema>;

export const desktopUpdateStateSchema = z.object({
  enabled: z.boolean(),
  disabledReason: z.string().nullable(),
  behavior: desktopUpdateBehaviorSchema,
  status: desktopUpdateStatusSchema,
  currentVersion: z.string(),
  availableVersion: z.string().nullable(),
  downloadedVersion: z.string().nullable(),
  downloadPercent: z.number().min(0).max(100).nullable(),
  checkedAt: z.string().nullable(),
  message: z.string().nullable(),
  errorContext: desktopUpdateErrorContextSchema.nullable(),
  canRetry: z.boolean(),
  targetArch: desktopUpdateTargetArchSchema.nullable(),
  downloadUrl: z.string().url().nullable(),
  releaseUrl: z.string().url().nullable(),
});
export type DesktopUpdateState = z.infer<typeof desktopUpdateStateSchema>;

export const desktopUpdateActionResultSchema = z.object({
  accepted: z.boolean(),
  completed: z.boolean(),
  state: desktopUpdateStateSchema,
});
export type DesktopUpdateActionResult = z.infer<typeof desktopUpdateActionResultSchema>;

export const systemRequirementsSchema = z.object({
  gitInstalled: z.boolean(),
  gitLfsInstalled: z.boolean(),
  projectActionsEnabled: z.boolean(),
  blockingReason: z.string().nullable(),
});
export type SystemRequirements = z.infer<typeof systemRequirementsSchema>;

export const appStateSchema = z.object({
  locale: appLocaleSchema,
  appInfo: appInfoSchema,
  systemRequirements: systemRequirementsSchema,
  authSession: authSessionSchema.nullable(),
  backupPolicy: backupPolicySchema,
  themeSettings: themeSettingsSchema,
  projects: z.array(projectSchema),
  recentSnapshots: z.array(snapshotSchema),
  errors: z.array(z.string()),
});
export type AppState = z.infer<typeof appStateSchema>;

export const createProjectInputSchema = z.object({
  name: z.string().min(1),
});
export type CreateProjectInput = z.infer<typeof createProjectInputSchema>;

export const importProjectInputSchema = z.object({
  sourcePath: z.string().min(1),
  name: z.string().min(1),
});
export type ImportProjectInput = z.infer<typeof importProjectInputSchema>;

export const deleteProjectInputSchema = z.object({
  projectId: z.string(),
  confirmationName: z.string().min(1),
});
export type DeleteProjectInput = z.infer<typeof deleteProjectInputSchema>;

export const resetProjectRepositoryInputSchema = z.object({
  projectId: z.string(),
  confirmationName: z.string().min(1),
});
export type ResetProjectRepositoryInput = z.infer<typeof resetProjectRepositoryInputSchema>;

export const createSnapshotInputSchema = z.object({
  projectId: z.string(),
  message: z.string().min(1),
});
export type CreateSnapshotInput = z.infer<typeof createSnapshotInputSchema>;

export const restoreSnapshotInputSchema = z.object({
  projectId: z.string(),
  snapshotId: z.string(),
});
export type RestoreSnapshotInput = z.infer<typeof restoreSnapshotInputSchema>;

export const updateBackupPolicyInputSchema = backupPolicySchema;
export type UpdateBackupPolicyInput = z.infer<typeof updateBackupPolicyInputSchema>;

export const updateLocaleInputSchema = appLocaleSchema;
export type UpdateLocaleInput = z.infer<typeof updateLocaleInputSchema>;

export const updateThemeDraftInputSchema = themeSeedSchema;
export type UpdateThemeDraftInput = z.infer<typeof updateThemeDraftInputSchema>;

export const saveCustomThemeInputSchema = z.object({
  name: z.string().trim().min(1),
  seed: themeSeedSchema,
});
export type SaveCustomThemeInput = z.infer<typeof saveCustomThemeInputSchema>;

export const beginGithubAuthResultSchema = z.object({
  verificationUri: z.string().url(),
  userCode: z.string(),
  expiresIn: z.number().int().positive(),
});
export type BeginGithubAuthResult = z.infer<typeof beginGithubAuthResultSchema>;

export const applicationResetConfirmationTexts = {
  de: "WERKSRESET",
  en: "FACTORY RESET",
} as const satisfies Record<AppLocale, string>;

export function getApplicationResetConfirmationText(locale: AppLocale): string {
  return applicationResetConfirmationTexts[locale];
}

export const applicationResetInputSchema = z.object({
  confirmationText: z.string().min(1),
});
export type ApplicationResetInput = z.infer<typeof applicationResetInputSchema>;

export const openExternalUrlInputSchema = z.object({
  url: z.string().url(),
});
export type OpenExternalUrlInput = z.infer<typeof openExternalUrlInputSchema>;

export const writeLogEntryInputSchema = z.object({
  level: logLevelSchema,
  scope: z.string().trim().min(1),
  message: z.string().trim().min(1),
  details: z.string().trim().min(1).nullable().optional(),
});
export type WriteLogEntryInput = z.infer<typeof writeLogEntryInputSchema>;

export const desktopBridgeChannels = {
  getBootstrapState: "system:get-bootstrap-state",
  refreshSystemRequirements: "system:refresh-requirements",
  installMissingTools: "system:install-missing-tools",
  openExternalUrl: "system:open-external-url",
  writeLogEntry: "system:write-log-entry",
  openLogFile: "system:open-log-file",
  openLogFolder: "system:open-log-folder",
  getDesktopUpdateState: "system:get-desktop-update-state",
  checkForUpdates: "system:check-for-updates",
  downloadUpdate: "system:download-update",
  installUpdate: "system:install-update",
  desktopUpdateStateChanged: "system:desktop-update-state-changed",
  beginGithubAuth: "auth:begin-github-auth",
  completeGithubAuth: "auth:complete-github-auth",
  signOut: "auth:sign-out",
  createProject: "projects:create",
  pickImportSource: "projects:pick-import-source",
  importProject: "projects:import",
  deleteProject: "projects:delete",
  resetProjectRepository: "projects:reset-repository",
  listProjectSnapshots: "snapshots:list-project",
  createSnapshot: "snapshots:create",
  restoreSnapshot: "restore:apply",
  openProjectFolder: "projects:open-folder",
  openProjectInSystemApp: "projects:open-in-system-app",
  updateLocale: "settings:update-locale",
  updateBackupPolicy: "settings:update-backup-policy",
  applyThemePreset: "settings:apply-theme-preset",
  updateThemeDraft: "settings:update-theme-draft",
  saveCustomTheme: "settings:save-custom-theme",
  resetApplicationData: "settings:reset-application-data",
  factoryReset: "settings:factory-reset",
  runAutoSnapshotPass: "snapshots:run-auto-pass",
} as const;

export interface DesktopBridge {
  getBootstrapState(): Promise<AppState>;
  refreshSystemRequirements(): Promise<AppState>;
  installMissingTools(): Promise<AppState>;
  openExternalUrl(input: OpenExternalUrlInput): Promise<void>;
  writeLogEntry(input: WriteLogEntryInput): Promise<void>;
  openLogFile(): Promise<void>;
  openLogFolder(): Promise<void>;
  getDesktopUpdateState(): Promise<DesktopUpdateState>;
  checkForUpdates(): Promise<DesktopUpdateState>;
  downloadUpdate(): Promise<DesktopUpdateActionResult>;
  installUpdate(): Promise<DesktopUpdateActionResult>;
  onDesktopUpdateState(listener: (state: DesktopUpdateState) => void): () => void;
  beginGithubAuth(): Promise<BeginGithubAuthResult>;
  completeGithubAuth(): Promise<AppState>;
  signOut(): Promise<AppState>;
  createProject(input: CreateProjectInput): Promise<AppState>;
  pickImportSource(): Promise<string | null>;
  importProject(input: ImportProjectInput): Promise<AppState>;
  deleteProject(input: DeleteProjectInput): Promise<AppState>;
  resetProjectRepository(input: ResetProjectRepositoryInput): Promise<AppState>;
  listProjectSnapshots(projectId: string): Promise<Snapshot[]>;
  createSnapshot(input: CreateSnapshotInput): Promise<AppState>;
  restoreSnapshot(input: RestoreSnapshotInput): Promise<AppState>;
  openProjectFolder(projectId: string): Promise<void>;
  openProjectInSystemApp(projectId: string): Promise<void>;
  updateLocale(input: UpdateLocaleInput): Promise<AppLocale>;
  updateBackupPolicy(input: UpdateBackupPolicyInput): Promise<BackupPolicy>;
  applyThemePreset(themeId: string): Promise<ThemeSettings>;
  updateThemeDraft(input: UpdateThemeDraftInput): Promise<ThemeSettings>;
  saveCustomTheme(input: SaveCustomThemeInput): Promise<ThemeSettings>;
  resetApplicationData(input: ApplicationResetInput): Promise<AppState>;
  factoryReset(input: ApplicationResetInput): Promise<AppState>;
  runAutoSnapshotPass(): Promise<AppState>;
}
