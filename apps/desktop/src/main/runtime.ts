import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

import type {
  AppInfo,
  AppLocale,
  AppState,
  ApplicationResetInput,
  AuthSession,
  BackupPolicy,
  BeginGithubAuthResult,
  CreateProjectInput,
  CreateSnapshotInput,
  DeleteProjectInput,
  ImportProjectInput,
  Project,
  ResetProjectRepositoryInput,
  RestoreSnapshotInput,
  SaveCustomThemeInput,
  Snapshot,
  SyncState,
  SystemRequirements,
  ThemeSettings,
  UpdateThemeDraftInput,
} from "@essaysaver/contracts";
import {
  applicationResetInputSchema,
  createProjectInputSchema,
  createSnapshotInputSchema,
  deleteProjectInputSchema,
  getApplicationResetConfirmationText,
  importProjectInputSchema,
  resetProjectRepositoryInputSchema,
  restoreSnapshotInputSchema,
  saveCustomThemeInputSchema,
  updateBackupPolicyInputSchema,
  updateThemeDraftInputSchema,
} from "@essaysaver/contracts";
import {
  addCustomTheme,
  applyThemePresetToSettings,
  buildAppState,
  filterProjectsForAutomaticSnapshots,
  normalizeBackupPolicy,
  normalizeThemeSeed,
  pruneBackupPolicyProjectSelection,
  slugifyProjectName,
  shouldRunAutomaticSnapshot,
  updateThemeDraftSettings,
} from "@essaysaver/domain";
import { GitHubAuthClient, type GithubDeviceFlowHandle } from "@essaysaver/github";
import { SqliteAppStore } from "@essaysaver/persistence";
import {
  buildManagedProjectPath,
  copyPath,
  ensureDirectory,
  ensureUniqueDirectory,
  listFilesRecursive,
  removePath,
} from "@essaysaver/platform";
import { EmbeddedGitService } from "@essaysaver/vcs";

import type { AppLogger } from "./logger";
import { noopAppLogger } from "./logger";
import { EncryptedSecretStore } from "./secret-store";
import { formatDateTime, t } from "../shared/i18n";

const preferredProjectDocumentExtensions = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".xls",
  ".xlsx",
  ".odt",
  ".ods",
  ".odp",
  ".pages",
  ".numbers",
  ".key",
  ".rtf",
  ".txt",
  ".md",
  ".markdown",
  ".tex",
]);

export class EssaySaverRuntime {
  private readonly git = new EmbeddedGitService();
  private readonly errors: string[] = [];
  private pendingAuthHandle: GithubDeviceFlowHandle | null = null;
  private autoSnapshotTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly appInfo: AppInfo,
    private readonly store: SqliteAppStore,
    private readonly githubClient: GitHubAuthClient,
    private readonly secretStore: EncryptedSecretStore,
    private readonly systemLocale: AppLocale = "de",
    private readonly logger: AppLogger = noopAppLogger,
  ) {}

  async initialize(): Promise<void> {
    await this.logger.info("runtime.initialize", "Initialisiere lokale App-Daten.");
    await this.store.initialize();
    if ((await this.store.getLocale()) === null) {
      await this.store.saveLocale(this.systemLocale);
    }
    const policy = await this.store.getBackupPolicy();
    this.scheduleAutoSnapshots(policy);
  }

  async getLocale(): Promise<AppLocale> {
    const locale = await this.store.getLocale();
    if (locale) {
      return locale;
    }

    await this.store.saveLocale(this.systemLocale);
    return this.systemLocale;
  }

  async getState(): Promise<AppState> {
    const locale = await this.getLocale();
    const authSession = await this.store.getAuthSession();
    const projects = await this.store.listProjects();
    const snapshots = await this.store.listSnapshots();
    const systemRequirements = await this.git.getSystemRequirements();
    const latestSnapshotByProjectId = new Map<string, Snapshot>();

    for (const snapshot of snapshots) {
      if (!latestSnapshotByProjectId.has(snapshot.projectId)) {
        latestSnapshotByProjectId.set(snapshot.projectId, snapshot);
      }
    }

    const hydratedProjects = projects.map((project) => {
      const latestSnapshot = latestSnapshotByProjectId.get(project.id);
      return {
        ...project,
        syncState: latestSnapshot?.pushState ?? "idle",
        lastSnapshotAt: latestSnapshot?.createdAt ?? project.lastSnapshotAt,
      };
    });

    return buildAppState(
      locale,
      this.appInfo,
      systemRequirements,
      authSession,
      await this.store.getBackupPolicy(),
      await this.store.getThemeSettings(),
      hydratedProjects,
      snapshots,
      this.errors,
    );
  }

  async updateLocale(locale: AppLocale): Promise<AppLocale> {
    await this.store.saveLocale(locale);
    return locale;
  }

  async refreshSystemRequirements(): Promise<AppState> {
    return this.getState();
  }

  async installMissingTools(): Promise<AppState> {
    const requirements = await this.git.getSystemRequirements();
    if (requirements.projectActionsEnabled) {
      return this.getState();
    }

    await this.logger.info(
      "runtime.installMissingTools",
      "Versuche fehlende Werkzeuge im Hintergrund zu installieren.",
      requirements.blockingReason,
    );

    try {
      const nextRequirements = await this.git.installMissingTools(requirements);
      await this.logger.info(
        "runtime.installMissingTools",
        "Werkzeug-Installation wurde abgeschlossen.",
        nextRequirements.blockingReason,
      );
    } catch (error) {
      const details = error instanceof Error ? (error.stack ?? error.message) : String(error);
      await this.logger.warn(
        "runtime.installMissingTools",
        "Werkzeug-Installation konnte nicht abgeschlossen werden.",
        details,
      );
    }

    return this.getState();
  }

  async beginGithubAuth(): Promise<BeginGithubAuthResult> {
    const handle = await this.githubClient.beginDeviceFlow();
    this.pendingAuthHandle = handle;
    return {
      verificationUri: handle.verificationUri,
      userCode: handle.userCode,
      expiresIn: handle.expiresIn,
    };
  }

  async completeGithubAuth(): Promise<AppState> {
    if (!this.pendingAuthHandle) {
      throw new Error("GitHub sign-in has not been started.");
    }

    const result = await this.githubClient.completeDeviceFlow(this.pendingAuthHandle);
    this.pendingAuthHandle = null;

    const tokenRef = `github:${result.profile.login}`;
    await this.secretStore.set(tokenRef, result.accessToken);

    const authSession: AuthSession = {
      provider: "github",
      githubUser: result.profile.login,
      tokenRef,
      scopes: result.scope.split(",").filter(Boolean),
      expiresAt: null,
    };

    await this.store.saveAuthSession(authSession);
    return this.getState();
  }

  async signOut(): Promise<AppState> {
    const authSession = await this.store.getAuthSession();
    if (authSession) {
      await this.secretStore.delete(authSession.tokenRef);
    }
    await this.store.saveAuthSession(null);
    return this.getState();
  }

  async resetApplicationData(rawInput: ApplicationResetInput): Promise<AppState> {
    const input = applicationResetInputSchema.parse(rawInput);
    void this.logger.info("runtime.resetApplicationData", "Setze lokale App-Daten zurück.");
    await this.requireResetConfirmationText(input.confirmationText);
    await this.clearStoredApplicationData();
    return this.getState();
  }

  async factoryReset(rawInput: ApplicationResetInput): Promise<AppState> {
    const input = applicationResetInputSchema.parse(rawInput);
    void this.logger.info(
      "runtime.factoryReset",
      "Setze App und verwaltete Projekte vollständig zurück.",
    );
    await this.requireResetConfirmationText(input.confirmationText);
    const authSession = await this.requireAuthSession();
    const accessToken = await this.requireAccessToken(authSession);
    const projects = await this.store.listProjects();

    for (const project of projects) {
      await this.githubClient.deleteRepo(accessToken, project.remoteUrl);
    }

    for (const project of projects) {
      await this.deleteManagedProjectFiles(project.rootPath);
    }

    await this.clearStoredApplicationData();
    return this.getState();
  }

  async createProject(rawInput: CreateProjectInput): Promise<AppState> {
    await this.requireProjectActionsEnabled();
    const input = createProjectInputSchema.parse(rawInput);
    void this.logger.info("runtime.createProject", `Lege Projekt "${input.name}" an.`);
    const locale = await this.getLocale();
    const projectDir = await this.prepareProjectDirectory(input.name);
    await ensureDirectory(path.join(projectDir, ".essaysaver"));
    await fs.writeFile(
      path.join(projectDir, ".essaysaver", "project.json"),
      JSON.stringify({ name: input.name, createdAt: new Date().toISOString() }, null, 2),
    );

    const project = await this.registerProject(
      projectDir,
      input.name,
      t(locale, "runtime.initialProjectSetup"),
    );
    await this.store.saveProject(project);

    return this.getState();
  }

  async importProject(rawInput: ImportProjectInput): Promise<AppState> {
    await this.requireProjectActionsEnabled();
    const input = importProjectInputSchema.parse(rawInput);
    void this.logger.info("runtime.importProject", `Importiere Projekt "${input.name}".`);
    const locale = await this.getLocale();
    const sourceStats = await fs.stat(input.sourcePath);
    const projectDir = await this.prepareProjectDirectory(input.name);

    if (sourceStats.isDirectory()) {
      await copyPath(input.sourcePath, projectDir);
      await removePath(path.join(projectDir, ".git"));
    } else {
      await ensureDirectory(projectDir);
      await copyPath(input.sourcePath, path.join(projectDir, path.basename(input.sourcePath)));
    }

    await ensureDirectory(path.join(projectDir, ".essaysaver"));
    await fs.writeFile(
      path.join(projectDir, ".essaysaver", "import.json"),
      JSON.stringify(
        { sourcePath: input.sourcePath, importedAt: new Date().toISOString() },
        null,
        2,
      ),
    );

    const project = await this.registerProject(
      projectDir,
      input.name,
      t(locale, "runtime.importProjectSetup"),
    );
    await this.store.saveProject(project);

    return this.getState();
  }

  async deleteProject(rawInput: DeleteProjectInput): Promise<AppState> {
    const input = deleteProjectInputSchema.parse(rawInput);
    const project = await this.requireProject(input.projectId);
    void this.logger.info("runtime.deleteProject", `Lösche Projekt "${project.name}".`);
    await this.requireConfirmationName(project, input.confirmationName);
    const authSession = await this.requireAuthSession();
    const accessToken = await this.requireAccessToken(authSession);

    await this.githubClient.deleteRepo(accessToken, project.remoteUrl);
    await this.deleteManagedProjectFiles(project.rootPath);
    await this.store.deleteSnapshotsForProject(project.id);
    await this.store.deleteProject(project.id);
    await this.pruneBackupPolicySelection();

    return this.getState();
  }

  async resetProjectRepository(rawInput: ResetProjectRepositoryInput): Promise<AppState> {
    await this.requireProjectActionsEnabled();
    const input = resetProjectRepositoryInputSchema.parse(rawInput);
    const project = await this.requireProject(input.projectId);
    void this.logger.info(
      "runtime.resetProjectRepository",
      `Setze das verwaltete Projektarchiv für "${project.name}" zurück.`,
    );
    await this.requireConfirmationName(project, input.confirmationName);
    const authSession = await this.requireAuthSession();
    const accessToken = await this.requireAccessToken(authSession);
    const locale = await this.getLocale();
    const nextRemoteUrl = await this.githubClient.createPrivateRepo(
      accessToken,
      buildManagedRepoName(project.slug),
    );

    try {
      await this.githubClient.deleteRepo(accessToken, project.remoteUrl);
    } catch (error) {
      await this.safeDeleteRepo(accessToken, nextRemoteUrl);
      throw error;
    }

    await removePath(path.join(project.rootPath, ".git"));
    await this.git.initRepository(project.rootPath);
    await this.git.setRemote(project.rootPath, nextRemoteUrl);

    const resetMessage = t(locale, "runtime.repositoryResetMessage", {
      projectName: project.name,
    });
    const commitHash = await this.git.commitAll(
      project.rootPath,
      resetMessage,
      authSession.githubUser,
      buildAuthorEmail(authSession.githubUser),
    );

    if (!commitHash) {
      const locale = await this.getLocale();
      throw new Error(t(locale, "runtime.errorResetBaselineCommit"));
    }

    await this.store.deleteSnapshotsForProject(project.id);

    const resetProject: Project = {
      ...project,
      remoteUrl: nextRemoteUrl,
      updatedAt: new Date().toISOString(),
      lastSnapshotAt: null,
      syncState: "idle",
    };

    const resetSnapshot = await this.persistSnapshot({
      project: resetProject,
      kind: "manual",
      message: resetMessage,
      commitHash,
      authSession,
    });

    await this.updateProjectAfterSnapshot(resetProject, resetSnapshot);
    return this.getState();
  }

  async listProjectSnapshots(projectId: string): Promise<Snapshot[]> {
    await this.requireProject(projectId);
    return this.store.listSnapshots(projectId);
  }

  async createSnapshot(rawInput: CreateSnapshotInput): Promise<AppState> {
    await this.requireProjectActionsEnabled();
    const input = createSnapshotInputSchema.parse(rawInput);
    const project = await this.requireProject(input.projectId);
    void this.logger.info(
      "runtime.createSnapshot",
      `Erstelle Schnappschuss für "${project.name}".`,
    );
    const authSession = await this.requireAuthSession();
    const commitHash = await this.git.commitAll(
      project.rootPath,
      input.message,
      authSession.githubUser,
      buildAuthorEmail(authSession.githubUser),
    );

    if (!commitHash) {
      const locale = await this.getLocale();
      this.pushError(t(locale, "runtime.errorNoChanges", { projectName: project.name }));
      return this.getState();
    }

    const snapshot = await this.persistSnapshot({
      project,
      kind: "manual",
      message: input.message,
      commitHash,
      authSession,
    });

    await this.updateProjectAfterSnapshot(project, snapshot);
    return this.getState();
  }

  async restoreSnapshot(rawInput: RestoreSnapshotInput): Promise<AppState> {
    await this.requireProjectActionsEnabled();
    const input = restoreSnapshotInputSchema.parse(rawInput);
    const project = await this.requireProject(input.projectId);
    void this.logger.info(
      "runtime.restoreSnapshot",
      `Stelle Schnappschuss für "${project.name}" wieder her.`,
    );
    const snapshot = await this.store.getSnapshot(input.snapshotId);
    if (!snapshot || snapshot.projectId !== project.id) {
      const locale = await this.getLocale();
      throw new Error(t(locale, "runtime.errorSnapshotNotFound"));
    }

    const authSession = await this.requireAuthSession();
    const locale = await this.getLocale();

    if (await this.git.hasChanges(project.rootPath)) {
      const protectionMessage = t(locale, "runtime.restoreProtectionMessage", {
        projectName: project.name,
      });
      const protectionCommit = await this.git.commitAll(
        project.rootPath,
        protectionMessage,
        authSession.githubUser,
        buildAuthorEmail(authSession.githubUser),
      );

      if (protectionCommit) {
        const protectionSnapshot = await this.persistSnapshot({
          project,
          kind: "restore-protection",
          message: protectionMessage,
          commitHash: protectionCommit,
          authSession,
        });
        await this.updateProjectAfterSnapshot(project, protectionSnapshot);
      }
    }

    await this.git.restoreCommit(project.rootPath, snapshot.commitHash);
    const restoreMessage = t(locale, "runtime.restoreSnapshotMessage", {
      snapshotMessage: snapshot.message,
    });
    const restoreCommit = await this.git.commitAll(
      project.rootPath,
      restoreMessage,
      authSession.githubUser,
      buildAuthorEmail(authSession.githubUser),
    );

    if (!restoreCommit) {
      throw new Error(t(locale, "runtime.errorRestoreNoChange"));
    }

    const restoreSnapshot = await this.persistSnapshot({
      project,
      kind: "restore",
      message: restoreMessage,
      commitHash: restoreCommit,
      authSession,
    });

    await this.updateProjectAfterSnapshot(project, restoreSnapshot);
    return this.getState();
  }

  async updateBackupPolicy(rawPolicy: BackupPolicy): Promise<BackupPolicy> {
    const policy = normalizeBackupPolicy(updateBackupPolicyInputSchema.parse(rawPolicy));
    await this.store.saveBackupPolicy(policy);
    this.scheduleAutoSnapshots(policy);
    return policy;
  }

  async applyThemePreset(themeId: string): Promise<ThemeSettings> {
    const locale = await this.getLocale();
    if (typeof themeId !== "string" || themeId.trim().length === 0) {
      throw new Error(t(locale, "runtime.errorThemeInvalid"));
    }

    const currentThemeSettings = await this.store.getThemeSettings();
    const nextThemeSettings = applyThemePresetToSettings(
      currentThemeSettings,
      themeId.trim(),
      t(locale, "runtime.errorThemeNotFound"),
    );
    await this.store.saveThemeSettings(nextThemeSettings);
    return nextThemeSettings;
  }

  async updateThemeDraft(rawInput: UpdateThemeDraftInput): Promise<ThemeSettings> {
    const nextDraft = normalizeThemeSeed(updateThemeDraftInputSchema.parse(rawInput));
    const currentThemeSettings = await this.store.getThemeSettings();
    const nextThemeSettings = updateThemeDraftSettings(currentThemeSettings, nextDraft);
    await this.store.saveThemeSettings(nextThemeSettings);
    return nextThemeSettings;
  }

  async saveCustomTheme(rawInput: SaveCustomThemeInput): Promise<ThemeSettings> {
    const input = saveCustomThemeInputSchema.parse(rawInput);
    const currentThemeSettings = await this.store.getThemeSettings();
    const nextThemeSettings = addCustomTheme(currentThemeSettings, {
      id: `custom:${randomUUID()}`,
      name: input.name.trim(),
      seed: normalizeThemeSeed(input.seed),
    });
    await this.store.saveThemeSettings(nextThemeSettings);
    return nextThemeSettings;
  }

  async runAutomaticSnapshotPass(): Promise<AppState> {
    void this.logger.info("runtime.runAutomaticSnapshotPass", "Prüfe automatische Schnappschüsse.");
    const systemRequirements = await this.git.getSystemRequirements();
    if (!systemRequirements.projectActionsEnabled) {
      return this.getState();
    }

    const authSession = await this.store.getAuthSession();
    const policy = await this.store.getBackupPolicy();
    const projects = await this.store.listProjects();
    const eligibleProjects = filterProjectsForAutomaticSnapshots(
      pruneBackupPolicyProjectSelection(policy, projects),
      projects,
    );
    const now = new Date();
    const locale = await this.getLocale();

    if (!authSession) {
      return this.getState();
    }

    for (const project of eligibleProjects) {
      const lastSnapshotAt = project.lastSnapshotAt ? new Date(project.lastSnapshotAt) : null;
      if (!shouldRunAutomaticSnapshot(policy, lastSnapshotAt, now)) {
        continue;
      }

      if (!(await this.git.hasChanges(project.rootPath))) {
        continue;
      }

      const message = t(locale, "runtime.automaticSnapshotMessage", {
        projectName: project.name,
        dateTime: formatDateTime(locale, now, {
          dateStyle: "short",
          timeStyle: "short",
        }),
      });
      const commitHash = await this.git.commitAll(
        project.rootPath,
        message,
        authSession.githubUser,
        buildAuthorEmail(authSession.githubUser),
      );

      if (!commitHash) {
        continue;
      }

      const snapshot = await this.persistSnapshot({
        project,
        kind: "automatic",
        message,
        commitHash,
        authSession,
      });

      await this.updateProjectAfterSnapshot(project, snapshot);
      void this.logger.info(
        "runtime.runAutomaticSnapshotPass",
        `Automatischer Schnappschuss für "${project.name}" erstellt.`,
      );
    }

    return this.getState();
  }

  async openProjectInSystemApp(
    projectId: string,
    openPath: (targetPath: string) => Promise<string>,
  ): Promise<void> {
    const project = await this.requireProject(projectId);
    const targetPath = await this.resolveProjectOpenTarget(project.rootPath);
    const result = await openPath(targetPath);
    if (result.length > 0) {
      this.pushError(result);
    }
  }

  async openProjectFolder(
    projectId: string,
    openPath: (targetPath: string) => Promise<string>,
  ): Promise<void> {
    const project = await this.requireProject(projectId);
    const result = await openPath(project.rootPath);
    if (result.length > 0) {
      this.pushError(result);
    }
  }

  private async registerProject(
    projectDir: string,
    name: string,
    initialMessage: string,
  ): Promise<Project> {
    const authSession = await this.requireAuthSession();
    const accessToken = await this.requireAccessToken(authSession);
    const slug = slugifyProjectName(name);
    const remoteUrl = await this.githubClient.createPrivateRepo(
      accessToken,
      buildManagedRepoName(slug),
    );

    await this.git.initRepository(projectDir);
    await this.git.setRemote(projectDir, remoteUrl);

    const commitHash = await this.git.commitAll(
      projectDir,
      initialMessage,
      authSession.githubUser,
      buildAuthorEmail(authSession.githubUser),
    );

    const now = new Date().toISOString();
    const project: Project = {
      id: randomUUID(),
      name,
      slug,
      rootPath: projectDir,
      remoteUrl,
      visibility: "private",
      status: "ready",
      createdAt: now,
      updatedAt: now,
      lastSnapshotAt: now,
      syncState: "idle",
    };

    if (commitHash) {
      const snapshot = await this.persistSnapshot({
        project,
        kind: "manual",
        message: initialMessage,
        commitHash,
        authSession,
      });
      project.lastSnapshotAt = snapshot.createdAt;
    }

    return project;
  }

  private async persistSnapshot({
    project,
    kind,
    message,
    commitHash,
    authSession,
  }: {
    project: Project;
    kind: Snapshot["kind"];
    message: string;
    commitHash: string;
    authSession: AuthSession;
  }): Promise<Snapshot> {
    let pushState: SyncState = "idle";

    try {
      const accessToken = await this.requireAccessToken(authSession);
      await this.git.push(project.rootPath, {
        username: authSession.githubUser,
        accessToken,
      });
    } catch (error) {
      const messageText = error instanceof Error ? error.message : String(error);
      pushState = inferSyncState(messageText);
      this.pushError(messageText);
    }

    const snapshot: Snapshot = {
      id: randomUUID(),
      projectId: project.id,
      kind,
      message,
      commitHash,
      createdAt: new Date().toISOString(),
      pushState,
    };

    await this.store.saveSnapshot(snapshot);
    return snapshot;
  }

  private async updateProjectAfterSnapshot(project: Project, snapshot: Snapshot): Promise<void> {
    await this.store.saveProject({
      ...project,
      lastSnapshotAt: snapshot.createdAt,
      updatedAt: snapshot.createdAt,
      syncState: snapshot.pushState,
    });
  }

  private async prepareProjectDirectory(name: string): Promise<string> {
    await ensureDirectory(path.dirname(buildManagedProjectPath("placeholder")));
    return ensureUniqueDirectory(buildManagedProjectPath(slugifyProjectName(name)));
  }

  private async resolveProjectOpenTarget(projectRootPath: string): Promise<string> {
    const importedFilePath = await this.resolveImportedFilePath(projectRootPath);
    if (importedFilePath) {
      return importedFilePath;
    }

    const files = await listFilesRecursive(projectRootPath);
    return pickPreferredProjectFile(projectRootPath, files) ?? projectRootPath;
  }

  private async resolveImportedFilePath(projectRootPath: string): Promise<string | null> {
    const importMetadataPath = path.join(projectRootPath, ".essaysaver", "import.json");

    try {
      const metadata = JSON.parse(await fs.readFile(importMetadataPath, "utf8")) as {
        sourcePath?: unknown;
      };
      if (typeof metadata.sourcePath !== "string" || metadata.sourcePath.length === 0) {
        return null;
      }

      const importedFilePath = path.join(projectRootPath, path.basename(metadata.sourcePath));
      const importedStats = await fs.stat(importedFilePath);
      return importedStats.isFile() ? importedFilePath : null;
    } catch (error) {
      if (isMissingPathError(error) || isInvalidJsonError(error)) {
        return null;
      }

      throw error;
    }
  }

  private async requireProject(projectId: string): Promise<Project> {
    const project = await this.store.getProject(projectId);
    if (!project) {
      const locale = await this.getLocale();
      throw new Error(t(locale, "runtime.errorProjectNotFound"));
    }

    return project;
  }

  private async requireConfirmationName(project: Project, confirmationName: string): Promise<void> {
    if (confirmationName.trim() !== project.name) {
      const locale = await this.getLocale();
      throw new Error(t(locale, "runtime.errorProjectConfirmation"));
    }
  }

  private async requireResetConfirmationText(confirmationText: string): Promise<void> {
    const locale = await this.getLocale();
    const resetConfirmationText = getApplicationResetConfirmationText(locale);

    if (confirmationText.trim() !== resetConfirmationText) {
      throw new Error(
        t(locale, "runtime.errorResetConfirmation", {
          confirmationText: resetConfirmationText,
        }),
      );
    }
  }

  private async requireAuthSession(): Promise<AuthSession> {
    const authSession = await this.store.getAuthSession();
    if (!authSession) {
      const locale = await this.getLocale();
      throw new Error(t(locale, "runtime.errorAuthRequired"));
    }

    return authSession;
  }

  private async requireAccessToken(authSession: AuthSession): Promise<string> {
    const token = await this.secretStore.get(authSession.tokenRef);
    if (!token) {
      const locale = await this.getLocale();
      throw new Error(t(locale, "runtime.errorMissingAccessToken"));
    }

    return token;
  }

  private async requireProjectActionsEnabled(): Promise<SystemRequirements> {
    const requirements = await this.git.getSystemRequirements();
    if (!requirements.projectActionsEnabled) {
      const locale = await this.getLocale();
      throw new Error(
        requirements.blockingReason ?? t(locale, "runtime.errorProjectActionsUnavailable"),
      );
    }

    return requirements;
  }

  private scheduleAutoSnapshots(policy: BackupPolicy): void {
    if (this.autoSnapshotTimer) {
      clearInterval(this.autoSnapshotTimer);
      this.autoSnapshotTimer = null;
    }

    if (!policy.autoSnapshotEnabled) {
      return;
    }

    this.autoSnapshotTimer = setInterval(() => {
      void this.runAutomaticSnapshotPass();
    }, policy.intervalMinutes * 60_000);
  }

  private async resetVolatileApplicationState(): Promise<void> {
    this.pendingAuthHandle = null;
    this.errors.length = 0;
    const policy = await this.store.getBackupPolicy();
    this.scheduleAutoSnapshots(policy);
  }

  private async clearStoredApplicationData(): Promise<void> {
    await this.secretStore.clear();
    await this.store.resetAppData();
    await this.resetVolatileApplicationState();
  }

  private async pruneBackupPolicySelection(): Promise<void> {
    const policy = await this.store.getBackupPolicy();
    const projects = await this.store.listProjects();
    const nextPolicy = pruneBackupPolicyProjectSelection(policy, projects);

    if (nextPolicy === policy) {
      return;
    }

    await this.store.saveBackupPolicy(nextPolicy);
  }

  private pushError(message: string): void {
    this.errors.unshift(message);
    if (this.errors.length > 8) {
      this.errors.length = 8;
    }
    void this.logger.error("runtime.error", message);
  }

  private async safeDeleteRepo(accessToken: string, target: string): Promise<void> {
    try {
      await this.githubClient.deleteRepo(accessToken, target);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      void this.logger.error(
        "runtime.safeDeleteRepo",
        `Konnte temporäres Projektarchiv nicht entfernen: ${target}`,
        error instanceof Error ? (error.stack ?? error.message) : String(error),
      );
      this.pushError(message);
    }
  }

  private async deleteManagedProjectFiles(rootPath: string): Promise<void> {
    await removePath(rootPath);
  }
}

function buildAuthorEmail(githubUser: string): string {
  return `${githubUser}@users.noreply.github.com`;
}

function buildManagedRepoName(slug: string): string {
  return `${slug}-${randomUUID().slice(0, 8)}`;
}

function inferSyncState(message: string): SyncState {
  const normalized = message.toLowerCase();
  if (
    normalized.includes("enotfound") ||
    normalized.includes("network") ||
    normalized.includes("timed out") ||
    normalized.includes("offline")
  ) {
    return "offline";
  }

  return "error";
}

function pickPreferredProjectFile(projectRootPath: string, files: string[]): string | null {
  const rankedFiles = files
    .filter((filePath) => !isEssaySaverInternalPath(projectRootPath, filePath))
    .map((filePath) => ({ filePath, score: scoreProjectFile(projectRootPath, filePath) }))
    .filter(({ score }) => score > Number.NEGATIVE_INFINITY)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      const leftDepth = path.relative(projectRootPath, left.filePath).split(path.sep).length;
      const rightDepth = path.relative(projectRootPath, right.filePath).split(path.sep).length;
      if (leftDepth !== rightDepth) {
        return leftDepth - rightDepth;
      }

      return left.filePath.localeCompare(right.filePath);
    });

  return rankedFiles[0]?.filePath ?? null;
}

function scoreProjectFile(projectRootPath: string, filePath: string): number {
  const basename = path.basename(filePath);
  const normalizedName = basename.toLowerCase();
  if (normalizedName.startsWith(".")) {
    return Number.NEGATIVE_INFINITY;
  }

  const extension = path.extname(normalizedName);
  const isPreferredDocument = preferredProjectDocumentExtensions.has(extension);
  const depth = path.relative(projectRootPath, filePath).split(path.sep).length;

  return (isPreferredDocument ? 100 : 10) - depth;
}

function isEssaySaverInternalPath(projectRootPath: string, filePath: string): boolean {
  const relativePath = path.relative(projectRootPath, filePath);
  return relativePath.split(path.sep).includes(".essaysaver");
}

function isMissingPathError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

function isInvalidJsonError(error: unknown): boolean {
  return error instanceof SyntaxError;
}
