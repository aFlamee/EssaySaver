import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type {
  AppInfo,
  AppLocale,
  AuthSession,
  BackupPolicy,
  DeleteProjectInput,
  Project,
  ResetProjectRepositoryInput,
  Snapshot,
  ThemeSettings,
} from "@essaysaver/contracts";
import { getApplicationResetConfirmationText } from "@essaysaver/contracts";
import { defaultThemeSettings } from "@essaysaver/domain";
import type { SqliteAppStore } from "@essaysaver/persistence";

import { EssaySaverRuntime } from "./main/runtime";
import { desktopPackageVersion } from "./shared/desktop-package";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map(async (dir) => {
      await fs.rm(dir, { recursive: true, force: true });
    }),
  );
});

async function expectPathToExist(targetPath: string) {
  await expect(fs.stat(targetPath)).resolves.toBeDefined();
}

describe("EssaySaverRuntime", () => {
  it("imports directories with an existing .git folder into a fresh EssaySaver repository", async () => {
    const sourceDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-import-source-"));
    const homeDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-import-home-"));
    tempDirs.push(sourceDir, homeDir);

    await fs.mkdir(path.join(sourceDir, ".git"));
    await fs.writeFile(path.join(sourceDir, ".git", "HEAD"), "ref: refs/heads/main\n", "utf8");
    await fs.writeFile(path.join(sourceDir, "draft.docx"), "content", "utf8");

    const store = createStoreStub();
    const githubClient = {
      createPrivateRepo: async () => "https://github.com/example/repo.git",
    };
    const secretStore = {
      get: async () => "token",
    };
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      githubClient as never,
      secretStore as never,
    );

    let initializedRootPath: string | null = null;
    let capturedCommitMessage: string | null = null;

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
          initRepository: (dir: string) => Promise<void>;
          setRemote: (dir: string, url: string) => Promise<void>;
          commitAll: (
            dir: string,
            message: string,
            authorName: string,
            authorEmail: string,
          ) => Promise<string>;
          push: () => Promise<void>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
      initRepository: async (dir: string) => {
        initializedRootPath = dir;
        await fs.mkdir(path.join(dir, ".git"), { recursive: true });
      },
      setRemote: async () => {},
      commitAll: async (_dir: string, message: string) => {
        capturedCommitMessage = message;
        return "commit-hash";
      },
      push: async () => {},
    };

    const originalHome = process.env.HOME;
    process.env.HOME = homeDir;

    try {
      await runtime.importProject({
        name: "Bestehendes Repo",
        sourcePath: sourceDir,
      });
    } finally {
      process.env.HOME = originalHome;
    }

    expect(initializedRootPath).toBeTruthy();
    expect(capturedCommitMessage).toBe("Projekt in EssaySaver importiert");

    const importedRoot = initializedRootPath!;
    await expect(fs.readFile(path.join(importedRoot, "draft.docx"), "utf8")).resolves.toBe(
      "content",
    );
    await expect(fs.readFile(path.join(importedRoot, ".git", "HEAD"), "utf8")).rejects.toThrow();
    await expect(
      fs.readFile(path.join(importedRoot, ".essaysaver", "import.json"), "utf8"),
    ).resolves.toContain(sourceDir);
  });

  it("deletes a project locally and remotely", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-delete-project-"));
    tempDirs.push(projectDir);

    await fs.mkdir(path.join(projectDir, ".git"), { recursive: true });
    await fs.writeFile(path.join(projectDir, "draft.md"), "hello", "utf8");

    const project = buildProject({
      id: "project-delete",
      name: "Projekt löschen",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-delete.git",
    });
    const snapshot = buildSnapshot({
      id: "snapshot-delete",
      projectId: project.id,
    });
    const store = createStoreStub({ projects: [project], snapshots: [snapshot] });
    const deletedRepos: string[] = [];
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {
        deleteRepo: async (_accessToken: string, target: string) => {
          deletedRepos.push(target);
        },
      } as never,
      {
        get: async () => "token",
      } as never,
    );

    await runtime.deleteProject({
      projectId: project.id,
      confirmationName: project.name,
    } satisfies DeleteProjectInput);

    expect(deletedRepos).toEqual([project.remoteUrl]);
    await expect(fs.access(projectDir)).rejects.toThrow();
    await expect(store.listProjects()).resolves.toEqual([]);
    await expect(store.listSnapshots(project.id)).resolves.toEqual([]);
  });

  it("does not delete the local project when remote deletion fails", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-delete-project-fail-"));
    tempDirs.push(projectDir);

    await fs.mkdir(path.join(projectDir, ".git"), { recursive: true });
    const project = buildProject({
      id: "project-delete-fail",
      name: "Fehlerprojekt",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-delete-fail.git",
    });
    const snapshot = buildSnapshot({
      id: "snapshot-delete-fail",
      projectId: project.id,
    });
    const store = createStoreStub({ projects: [project], snapshots: [snapshot] });
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {
        deleteRepo: async () => {
          throw new Error("remote delete failed");
        },
      } as never,
      {
        get: async () => "token",
      } as never,
    );

    await expect(
      runtime.deleteProject({
        projectId: project.id,
        confirmationName: project.name,
      } satisfies DeleteProjectInput),
    ).rejects.toThrow("remote delete failed");

    await expectPathToExist(projectDir);
    await expect(store.listProjects()).resolves.toHaveLength(1);
    await expect(store.listSnapshots(project.id)).resolves.toHaveLength(1);
  });

  it("resets a project repository and creates a fresh baseline snapshot", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-reset-project-"));
    tempDirs.push(projectDir);

    await fs.mkdir(path.join(projectDir, ".git"), { recursive: true });
    await fs.writeFile(path.join(projectDir, ".git", "HEAD"), "ref: refs/heads/main\n", "utf8");
    await fs.writeFile(path.join(projectDir, "draft.md"), "chapter", "utf8");

    const project = buildProject({
      id: "project-reset",
      name: "Reset Projekt",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-reset-old.git",
    });
    const oldSnapshot = buildSnapshot({
      id: "snapshot-old",
      projectId: project.id,
      message: "Old snapshot",
      commitHash: "old-hash",
    });
    const store = createStoreStub({ projects: [project], snapshots: [oldSnapshot] });
    const remoteEvents: string[] = [];
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {
        createPrivateRepo: async () => "https://github.com/example/project-reset-new.git",
        deleteRepo: async (_accessToken: string, target: string) => {
          remoteEvents.push(target);
        },
      } as never,
      {
        get: async () => "token",
      } as never,
    );

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
          initRepository: (dir: string) => Promise<void>;
          setRemote: (dir: string, url: string) => Promise<void>;
          commitAll: (
            dir: string,
            message: string,
            authorName: string,
            authorEmail: string,
          ) => Promise<string>;
          push: () => Promise<void>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
      initRepository: async (dir: string) => {
        await fs.mkdir(path.join(dir, ".git"), { recursive: true });
        await fs.writeFile(path.join(dir, ".git", "HEAD"), "ref: refs/heads/main\n", "utf8");
      },
      setRemote: async () => {},
      commitAll: async () => "reset-hash",
      push: async () => {},
    };

    const nextState = await runtime.resetProjectRepository({
      projectId: project.id,
      confirmationName: project.name,
    } satisfies ResetProjectRepositoryInput);

    expect(remoteEvents).toEqual([project.remoteUrl]);
    await expect(fs.readFile(path.join(projectDir, ".git", "HEAD"), "utf8")).resolves.toContain(
      "refs/heads/main",
    );

    const updatedProject = nextState.projects.find((entry) => entry.id === project.id);
    expect(updatedProject?.remoteUrl).toBe("https://github.com/example/project-reset-new.git");

    const projectSnapshots = await store.listSnapshots(project.id);
    expect(projectSnapshots).toHaveLength(1);
    expect(projectSnapshots[0]?.commitHash).toBe("reset-hash");
    expect(projectSnapshots[0]?.message).toBe("Neu eingerichtet für Reset Projekt");
  });

  it("cleans up the replacement repo when deleting the old remote fails during reset", async () => {
    const projectDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "essaysaver-reset-project-rollback-"),
    );
    tempDirs.push(projectDir);

    await fs.mkdir(path.join(projectDir, ".git"), { recursive: true });
    await fs.writeFile(path.join(projectDir, ".git", "HEAD"), "ref: refs/heads/main\n", "utf8");

    const project = buildProject({
      id: "project-reset-rollback",
      name: "Rollback Projekt",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-reset-rollback-old.git",
    });
    const oldSnapshot = buildSnapshot({
      id: "snapshot-rollback",
      projectId: project.id,
    });
    const store = createStoreStub({ projects: [project], snapshots: [oldSnapshot] });
    const remoteEvents: string[] = [];
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {
        createPrivateRepo: async () => "https://github.com/example/project-reset-rollback-new.git",
        deleteRepo: async (_accessToken: string, target: string) => {
          remoteEvents.push(target);
          if (target === project.remoteUrl) {
            throw new Error("could not delete old remote");
          }
        },
      } as never,
      {
        get: async () => "token",
      } as never,
    );

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
    };

    await expect(
      runtime.resetProjectRepository({
        projectId: project.id,
        confirmationName: project.name,
      } satisfies ResetProjectRepositoryInput),
    ).rejects.toThrow("could not delete old remote");

    expect(remoteEvents).toEqual([
      project.remoteUrl,
      "https://github.com/example/project-reset-rollback-new.git",
    ]);
    await expect(fs.readFile(path.join(projectDir, ".git", "HEAD"), "utf8")).resolves.toContain(
      "refs/heads/main",
    );
    await expect(store.listProjects()).resolves.toHaveLength(1);
    await expect(store.listSnapshots(project.id)).resolves.toHaveLength(1);
  });

  it("lists the full snapshot history for a selected project", async () => {
    const project = buildProject({
      id: "project-history",
      name: "Verlauf",
      rootPath: "/tmp/verlauf",
      remoteUrl: "https://github.com/example/project-history.git",
    });
    const otherProject = buildProject({
      id: "project-other",
      name: "Anderes Projekt",
      rootPath: "/tmp/anderes-projekt",
      remoteUrl: "https://github.com/example/project-other.git",
    });
    const snapshots = Array.from({ length: 30 }, (_, index) =>
      buildSnapshot({
        id: `snapshot-${index}`,
        projectId: project.id,
        createdAt: new Date(Date.UTC(2026, 2, 13, 12, 29 - index, 0)).toISOString(),
        message: `Sicherung ${index + 1}`,
      }),
    );
    const store = createStoreStub({
      projects: [project, otherProject],
      snapshots: [
        ...snapshots,
        buildSnapshot({
          id: "snapshot-other",
          projectId: otherProject.id,
          createdAt: "2026-03-13T13:00:00.000Z",
          message: "Andere Sicherung",
        }),
      ],
    });
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {} as never,
    );

    await expect(runtime.listProjectSnapshots(project.id)).resolves.toEqual(snapshots);
  });

  it("writes UI errors to the logger when a snapshot cannot be created", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-snapshot-no-change-"));
    tempDirs.push(projectDir);

    const project = buildProject({
      id: "project-snapshot-no-change",
      name: "Kein Schnappschuss",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-snapshot-no-change.git",
    });
    const store = createStoreStub({ projects: [project] });
    const logger = createLoggerStub();
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {
        get: async () => "token",
      } as never,
      "de",
      logger,
    );

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
          commitAll: () => Promise<string | null>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
      commitAll: async () => null,
    };

    const nextState = await runtime.createSnapshot({
      projectId: project.id,
      message: "Manuell sichern",
    });

    expect(nextState.errors).toContain("Keine Änderungen für „Kein Schnappschuss“ gefunden.");
    expect(logger.errorMessages).toContain("Keine Änderungen für „Kein Schnappschuss“ gefunden.");
  });

  it("logs cleanup failures from safeDeleteRepo while keeping the original reset error", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-safe-delete-log-"));
    tempDirs.push(projectDir);

    const project = buildProject({
      id: "project-safe-delete-log",
      name: "Logger Projekt",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-safe-delete-log-old.git",
    });
    const store = createStoreStub({
      projects: [project],
      snapshots: [buildSnapshot({ id: "snapshot-safe-delete-log", projectId: project.id })],
    });
    const logger = createLoggerStub();
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {
        createPrivateRepo: async () => "https://github.com/example/project-safe-delete-log-new.git",
        deleteRepo: async (_accessToken: string, target: string) => {
          if (target === project.remoteUrl) {
            throw new Error("could not delete old remote");
          }

          throw new Error("cleanup delete failed");
        },
      } as never,
      {
        get: async () => "token",
      } as never,
      "de",
      logger,
    );

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
    };

    await expect(
      runtime.resetProjectRepository({
        projectId: project.id,
        confirmationName: project.name,
      } satisfies ResetProjectRepositoryInput),
    ).rejects.toThrow("could not delete old remote");

    expect(logger.scopeMessages).toContainEqual([
      "runtime.safeDeleteRepo",
      "Konnte temporäres Projektarchiv nicht entfernen: https://github.com/example/project-safe-delete-log-new.git",
    ]);
    expect(logger.errorMessages).toContain("cleanup delete failed");
  });

  it("opens the imported original file instead of project metadata", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-open-imported-file-"));
    tempDirs.push(projectDir);

    await fs.mkdir(path.join(projectDir, ".essaysaver"), { recursive: true });
    await fs.writeFile(path.join(projectDir, ".gitattributes"), "*.pdf filter=lfs\n", "utf8");
    await fs.writeFile(path.join(projectDir, "essay.docx"), "draft", "utf8");
    await fs.writeFile(
      path.join(projectDir, ".essaysaver", "import.json"),
      JSON.stringify(
        {
          sourcePath: "/tmp/originals/essay.docx",
          importedAt: "2026-03-15T10:00:00.000Z",
        },
        null,
        2,
      ),
      "utf8",
    );

    const project = buildProject({
      id: "project-open-imported",
      name: "Original öffnen",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-open-imported.git",
    });
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      createStoreStub({ projects: [project] }) as unknown as SqliteAppStore,
      {} as never,
      {} as never,
    );

    let openedPath: string | null = null;

    await runtime.openProjectInSystemApp(project.id, async (targetPath) => {
      openedPath = targetPath;
      return "";
    });

    expect(openedPath).toBe(path.join(projectDir, "essay.docx"));
  });

  it("prefers a visible document file over hidden project files when opening", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-open-document-"));
    tempDirs.push(projectDir);

    await fs.writeFile(path.join(projectDir, ".gitattributes"), "*.docx filter=lfs\n", "utf8");
    await fs.writeFile(path.join(projectDir, "notes.txt"), "outline", "utf8");

    const project = buildProject({
      id: "project-open-visible-file",
      name: "Datei öffnen",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-open-visible-file.git",
    });
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      createStoreStub({ projects: [project] }) as unknown as SqliteAppStore,
      {} as never,
      {} as never,
    );

    let openedPath: string | null = null;

    await runtime.openProjectInSystemApp(project.id, async (targetPath) => {
      openedPath = targetPath;
      return "";
    });

    expect(openedPath).toBe(path.join(projectDir, "notes.txt"));
  });

  it("rejects destructive actions when the confirmation name does not match", async () => {
    const project = buildProject({
      id: "project-confirmation",
      name: "Bestätigung",
      rootPath: "/tmp/project-confirmation",
      remoteUrl: "https://github.com/example/project-confirmation.git",
    });
    const store = createStoreStub({ projects: [project] });
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {
        createPrivateRepo: async () => "https://github.com/example/project-confirmation-new.git",
        deleteRepo: async () => {},
      } as never,
      {
        get: async () => "token",
      } as never,
    );

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
    };

    await expect(
      runtime.deleteProject({
        projectId: project.id,
        confirmationName: "falsch",
      } satisfies DeleteProjectInput),
    ).rejects.toThrow("Projektname stimmt nicht mit der Bestätigung überein.");
    await expect(
      runtime.resetProjectRepository({
        projectId: project.id,
        confirmationName: "falsch",
      } satisfies ResetProjectRepositoryInput),
    ).rejects.toThrow("Projektname stimmt nicht mit der Bestätigung überein.");
    await expect(
      runtime.resetApplicationData({
        confirmationText: "falsch",
      }),
    ).rejects.toThrow(
      `Bitte ${getApplicationResetConfirmationText("de")} eingeben, um den Vorgang zu bestätigen.`,
    );
  });

  it("validates reset confirmation text with the active locale", async () => {
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      createStoreStub({ locale: "en" }) as unknown as SqliteAppStore,
      {} as never,
      {
        clear: async () => {},
      } as never,
      "en",
    );

    await expect(
      runtime.resetApplicationData({
        confirmationText: getApplicationResetConfirmationText("de"),
      }),
    ).rejects.toThrow("Please type FACTORY RESET to confirm this action.");
  });

  it("resets only EssaySaver data and keeps managed project folders", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-app-reset-"));
    tempDirs.push(projectDir);
    await fs.writeFile(path.join(projectDir, "draft.md"), "hello", "utf8");

    const project = buildProject({
      id: "project-app-reset",
      name: "App Reset",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-app-reset.git",
    });
    const snapshot = buildSnapshot({
      id: "snapshot-app-reset",
      projectId: project.id,
    });
    const store = createStoreStub({
      authSession: buildAuthSession(),
      backupPolicy: {
        intervalMinutes: 30,
        autoSnapshotEnabled: true,
        pushPolicy: "immediate",
        manualMessageRequired: true,
        projectScope: "selected",
        selectedProjectIds: [project.id],
      },
      projects: [project],
      snapshots: [snapshot],
    });
    let clearCalls = 0;
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {
        clear: async () => {
          clearCalls += 1;
        },
      } as never,
    );

    (
      runtime as unknown as {
        git: { getSystemRequirements: () => Promise<unknown> };
        errors: string[];
        pendingAuthHandle: Record<string, string> | null;
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
    };
    (runtime as unknown as { errors: string[] }).errors.push("alten Fehler löschen");
    (runtime as unknown as { pendingAuthHandle: Record<string, string> | null }).pendingAuthHandle =
      { deviceCode: "pending" };

    const nextState = await runtime.resetApplicationData({
      confirmationText: getApplicationResetConfirmationText("de"),
    });

    expect(clearCalls).toBe(1);
    await expectPathToExist(projectDir);
    await expect(store.listProjects()).resolves.toEqual([]);
    await expect(store.listSnapshots()).resolves.toEqual([]);
    await expect(store.getAuthSession()).resolves.toBeNull();
    await expect(store.getBackupPolicy()).resolves.toMatchObject({
      intervalMinutes: 5,
      autoSnapshotEnabled: false,
      projectScope: "all",
      selectedProjectIds: [],
    });
    expect(nextState.authSession).toBeNull();
    expect(nextState.projects).toEqual([]);
    expect(nextState.recentSnapshots).toEqual([]);
    expect(nextState.errors).toEqual([]);
  });

  it("factory resets the app, remote repositories, and managed project folders", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-factory-reset-"));
    tempDirs.push(projectDir);
    await fs.writeFile(path.join(projectDir, "draft.md"), "hello", "utf8");

    const project = buildProject({
      id: "project-factory-reset",
      name: "Factory Reset",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-factory-reset.git",
    });
    const store = createStoreStub({
      authSession: buildAuthSession(),
      projects: [project],
      snapshots: [buildSnapshot({ id: "snapshot-factory-reset", projectId: project.id })],
    });
    const deletedRepos: string[] = [];
    let clearCalls = 0;
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {
        deleteRepo: async (_accessToken: string, target: string) => {
          deletedRepos.push(target);
        },
      } as never,
      {
        get: async () => "token",
        clear: async () => {
          clearCalls += 1;
        },
      } as never,
    );

    (
      runtime as unknown as {
        git: { getSystemRequirements: () => Promise<unknown> };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
    };

    const nextState = await runtime.factoryReset({
      confirmationText: getApplicationResetConfirmationText("de"),
    });

    expect(deletedRepos).toEqual([project.remoteUrl]);
    expect(clearCalls).toBe(1);
    await expect(fs.access(projectDir)).rejects.toThrow();
    await expect(store.listProjects()).resolves.toEqual([]);
    await expect(store.listSnapshots()).resolves.toEqual([]);
    await expect(store.getAuthSession()).resolves.toBeNull();
    expect(nextState.authSession).toBeNull();
    expect(nextState.projects).toEqual([]);
  });

  it("does not remove local data when remote deletion fails during a factory reset", async () => {
    const projectDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "essaysaver-factory-reset-remote-fail-"),
    );
    tempDirs.push(projectDir);
    await fs.writeFile(path.join(projectDir, "draft.md"), "hello", "utf8");

    const project = buildProject({
      id: "project-factory-reset-remote-fail",
      name: "Remote Fehler",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-factory-reset-remote-fail.git",
    });
    const store = createStoreStub({
      authSession: buildAuthSession(),
      projects: [project],
    });
    let clearCalls = 0;
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {
        deleteRepo: async () => {
          throw new Error("remote delete failed");
        },
      } as never,
      {
        get: async () => "token",
        clear: async () => {
          clearCalls += 1;
        },
      } as never,
    );

    (
      runtime as unknown as {
        git: { getSystemRequirements: () => Promise<unknown> };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
    };

    await expect(
      runtime.factoryReset({
        confirmationText: getApplicationResetConfirmationText("de"),
      }),
    ).rejects.toThrow("remote delete failed");

    expect(clearCalls).toBe(0);
    await expectPathToExist(projectDir);
    await expect(store.listProjects()).resolves.toHaveLength(1);
    await expect(store.getAuthSession()).resolves.not.toBeNull();
  });

  it("keeps stored state when local cleanup fails during a factory reset", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-factory-reset-local-"));
    tempDirs.push(projectDir);
    await fs.writeFile(path.join(projectDir, "draft.md"), "hello", "utf8");

    const project = buildProject({
      id: "project-factory-reset-local-fail",
      name: "Lokaler Fehler",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-factory-reset-local-fail.git",
    });
    const store = createStoreStub({
      authSession: buildAuthSession(),
      projects: [project],
    });
    const deletedRepos: string[] = [];
    let clearCalls = 0;
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {
        deleteRepo: async (_accessToken: string, target: string) => {
          deletedRepos.push(target);
        },
      } as never,
      {
        get: async () => "token",
        clear: async () => {
          clearCalls += 1;
        },
      } as never,
    );

    (
      runtime as unknown as {
        git: { getSystemRequirements: () => Promise<unknown> };
        deleteManagedProjectFiles: (rootPath: string) => Promise<void>;
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
    };
    (
      runtime as unknown as {
        deleteManagedProjectFiles: (rootPath: string) => Promise<void>;
      }
    ).deleteManagedProjectFiles = async () => {
      throw new Error("local delete failed");
    };

    await expect(
      runtime.factoryReset({
        confirmationText: getApplicationResetConfirmationText("de"),
      }),
    ).rejects.toThrow("local delete failed");

    expect(deletedRepos).toEqual([project.remoteUrl]);
    expect(clearCalls).toBe(0);
    await expectPathToExist(projectDir);
    await expect(store.listProjects()).resolves.toHaveLength(1);
    await expect(store.listSnapshots()).resolves.toEqual([]);
    await expect(store.getAuthSession()).resolves.not.toBeNull();
  });

  it("blocks a factory reset when no active connection is available", async () => {
    const project = buildProject({
      id: "project-factory-reset-no-auth",
      name: "Ohne Verbindung",
      rootPath: "/tmp/project-factory-reset-no-auth",
      remoteUrl: "https://github.com/example/project-factory-reset-no-auth.git",
    });
    const store = createStoreStub({
      authSession: null,
      projects: [project],
    });
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {} as never,
    );

    (
      runtime as unknown as {
        git: { getSystemRequirements: () => Promise<unknown> };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
    };

    await expect(
      runtime.factoryReset({
        confirmationText: getApplicationResetConfirmationText("de"),
      }),
    ).rejects.toThrow("Eine aktive GitHub-Verbindung ist erforderlich.");
  });

  it("persists backup policy updates for auto snapshots", async () => {
    const store = createStoreStub();
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {} as never,
    );

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
    };

    const nextPolicy = await runtime.updateBackupPolicy({
      intervalMinutes: 30,
      autoSnapshotEnabled: false,
      pushPolicy: "immediate",
      manualMessageRequired: true,
      projectScope: "selected",
      selectedProjectIds: ["project-a"],
    });

    expect(nextPolicy.intervalMinutes).toBe(30);
    expect(nextPolicy.autoSnapshotEnabled).toBe(false);
    await expect(store.getBackupPolicy()).resolves.toMatchObject({
      intervalMinutes: 30,
      autoSnapshotEnabled: false,
      projectScope: "selected",
      selectedProjectIds: ["project-a"],
    });
  });

  it("returns the default theme with the bootstrap state", async () => {
    const store = createStoreStub();
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {} as never,
    );

    (
      runtime as unknown as {
        git: { getSystemRequirements: () => Promise<unknown> };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
    };

    const state = await runtime.getState();

    expect(state.themeSettings).toEqual(defaultThemeSettings);
  });

  it("logs installer failures and keeps the requirements state unchanged", async () => {
    const store = createStoreStub();
    const loggerCalls: Array<{
      level: string;
      scope: string;
      message: string;
      details?: string | null;
    }> = [];
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {} as never,
      "de",
      {
        write: async () => {},
        info: async (scope, message, details) => {
          loggerCalls.push({
            level: "info",
            scope,
            message,
            ...(details === undefined ? {} : { details }),
          });
        },
        warn: async (scope, message, details) => {
          loggerCalls.push({
            level: "warn",
            scope,
            message,
            ...(details === undefined ? {} : { details }),
          });
        },
        error: async () => {},
      },
    );

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
          installMissingTools: () => Promise<unknown>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: false,
        projectActionsEnabled: false,
        blockingReason: "Git LFS fehlt.",
      }),
      installMissingTools: async () => {
        throw new Error("Homebrew is unavailable.");
      },
    };

    const nextState = await runtime.installMissingTools();

    expect(nextState.systemRequirements.projectActionsEnabled).toBe(false);
    expect(nextState.systemRequirements.gitLfsInstalled).toBe(false);
    expect(loggerCalls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          level: "warn",
          scope: "runtime.installMissingTools",
          message: "Werkzeug-Installation konnte nicht abgeschlossen werden.",
        }),
      ]),
    );
  });

  it("persists preset selection, draft updates and saved custom themes", async () => {
    const store = createStoreStub();
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {} as never,
    );

    const presetTheme = await runtime.applyThemePreset("graphit");
    expect(presetTheme.activeThemeId).toBe("graphit");
    await expect(store.getThemeSettings()).resolves.toMatchObject({
      activeThemeId: "graphit",
      draft: {
        accent: "#6f88c8",
      },
    });

    const draftedTheme = await runtime.updateThemeDraft({
      accent: "#6f88c8",
      background: "#171c25",
      surface: "#242c38",
      surfaceContrast: 72,
    });
    expect(draftedTheme.activeThemeId).toBeNull();
    await expect(store.getThemeSettings()).resolves.toMatchObject({
      activeThemeId: null,
      draft: {
        background: "#171c25",
        surfaceContrast: 72,
      },
    });

    const customTheme = await runtime.saveCustomTheme({
      name: "Mein Graphit",
      seed: draftedTheme.draft,
    });

    expect(customTheme.activeThemeId).toMatch(/^custom:/);
    expect(customTheme.customThemes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "Mein Graphit",
          seed: draftedTheme.draft,
        }),
      ]),
    );
  });

  it("runs automatic backups only for the selected projects", async () => {
    const selectedProject = buildProject({
      id: "project-selected",
      name: "Ausgewählt",
      rootPath: "/tmp/project-selected",
      remoteUrl: "https://github.com/example/project-selected.git",
      lastSnapshotAt: null,
    });
    const skippedProject = buildProject({
      id: "project-skipped",
      name: "Übersprungen",
      rootPath: "/tmp/project-skipped",
      remoteUrl: "https://github.com/example/project-skipped.git",
      lastSnapshotAt: null,
    });
    const store = createStoreStub({
      backupPolicy: {
        intervalMinutes: 5,
        autoSnapshotEnabled: true,
        pushPolicy: "immediate",
        manualMessageRequired: true,
        projectScope: "selected",
        selectedProjectIds: [selectedProject.id],
      },
      projects: [selectedProject, skippedProject],
    });
    const committedProjects: string[] = [];
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {
        get: async () => "token",
      } as never,
    );

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
          hasChanges: (dir: string) => Promise<boolean>;
          commitAll: (
            dir: string,
            message: string,
            authorName: string,
            authorEmail: string,
          ) => Promise<string>;
          push: () => Promise<void>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
      hasChanges: async () => true,
      commitAll: async (dir: string, message: string) => {
        committedProjects.push(`${path.basename(dir)}:${message}`);
        return `commit-${path.basename(dir)}`;
      },
      push: async () => {},
    };

    await runtime.runAutomaticSnapshotPass();

    expect(committedProjects).toHaveLength(1);
    expect(committedProjects[0]).toContain("project-selected");
    await expect(store.listSnapshots(selectedProject.id)).resolves.toHaveLength(1);
    await expect(store.listSnapshots(skippedProject.id)).resolves.toHaveLength(0);
  });

  it("runs automatic backups for all projects when all projects are selected", async () => {
    const firstProject = buildProject({
      id: "project-first",
      name: "Erstes Projekt",
      rootPath: "/tmp/project-first",
      remoteUrl: "https://github.com/example/project-first.git",
      lastSnapshotAt: null,
    });
    const secondProject = buildProject({
      id: "project-second",
      name: "Zweites Projekt",
      rootPath: "/tmp/project-second",
      remoteUrl: "https://github.com/example/project-second.git",
      lastSnapshotAt: null,
    });
    const store = createStoreStub({
      backupPolicy: {
        intervalMinutes: 5,
        autoSnapshotEnabled: true,
        pushPolicy: "immediate",
        manualMessageRequired: true,
        projectScope: "all",
        selectedProjectIds: [],
      },
      projects: [firstProject, secondProject],
    });
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {
        get: async () => "token",
      } as never,
    );

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
          hasChanges: () => Promise<boolean>;
          commitAll: (
            dir: string,
            message: string,
            authorName: string,
            authorEmail: string,
          ) => Promise<string>;
          push: () => Promise<void>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
      hasChanges: async () => true,
      commitAll: async (dir: string) => `commit-${path.basename(dir)}`,
      push: async () => {},
    };

    await runtime.runAutomaticSnapshotPass();

    await expect(store.listSnapshots(firstProject.id)).resolves.toHaveLength(1);
    await expect(store.listSnapshots(secondProject.id)).resolves.toHaveLength(1);
  });

  it("skips the automatic backup pass when no project is selected", async () => {
    const project = buildProject({
      id: "project-none",
      name: "Kein Ziel",
      rootPath: "/tmp/project-none",
      remoteUrl: "https://github.com/example/project-none.git",
      lastSnapshotAt: null,
    });
    const store = createStoreStub({
      backupPolicy: {
        intervalMinutes: 5,
        autoSnapshotEnabled: true,
        pushPolicy: "immediate",
        manualMessageRequired: true,
        projectScope: "selected",
        selectedProjectIds: [],
      },
      projects: [project],
    });
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {} as never,
      {
        get: async () => "token",
      } as never,
    );
    let commitCalls = 0;

    (
      runtime as unknown as {
        git: {
          getSystemRequirements: () => Promise<unknown>;
          hasChanges: () => Promise<boolean>;
          commitAll: () => Promise<string>;
          push: () => Promise<void>;
        };
      }
    ).git = {
      getSystemRequirements: async () => ({
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      }),
      hasChanges: async () => true,
      commitAll: async () => {
        commitCalls += 1;
        return "commit-none";
      },
      push: async () => {},
    };

    await runtime.runAutomaticSnapshotPass();

    expect(commitCalls).toBe(0);
    await expect(store.listSnapshots(project.id)).resolves.toHaveLength(0);
  });

  it("removes deleted projects from the saved automatic backup selection", async () => {
    const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-delete-prune-"));
    tempDirs.push(projectDir);

    const deletedProject = buildProject({
      id: "project-prune-delete",
      name: "Projekt löschen",
      rootPath: projectDir,
      remoteUrl: "https://github.com/example/project-prune-delete.git",
    });
    const remainingProject = buildProject({
      id: "project-prune-keep",
      name: "Projekt behalten",
      rootPath: "/tmp/project-prune-keep",
      remoteUrl: "https://github.com/example/project-prune-keep.git",
    });
    const store = createStoreStub({
      backupPolicy: {
        intervalMinutes: 5,
        autoSnapshotEnabled: true,
        pushPolicy: "immediate",
        manualMessageRequired: true,
        projectScope: "selected",
        selectedProjectIds: [deletedProject.id, remainingProject.id],
      },
      projects: [deletedProject, remainingProject],
    });
    const runtime = new EssaySaverRuntime(
      buildAppInfo(),
      store as unknown as SqliteAppStore,
      {
        deleteRepo: async () => {},
      } as never,
      {
        get: async () => "token",
      } as never,
    );

    await runtime.deleteProject({
      projectId: deletedProject.id,
      confirmationName: deletedProject.name,
    } satisfies DeleteProjectInput);

    await expect(store.getBackupPolicy()).resolves.toMatchObject({
      projectScope: "selected",
      selectedProjectIds: [remainingProject.id],
    });
  });
});

function buildAppInfo(): AppInfo {
  return {
    name: "EssaySaver",
    version: desktopPackageVersion,
    platform: process.platform,
    githubConfigured: true,
  };
}

function createStoreStub({
  authSession: initialAuthSession,
  backupPolicy: initialBackupPolicy,
  locale: initialLocale,
  themeSettings: initialThemeSettings,
  projects: initialProjects = [],
  snapshots: initialSnapshots = [],
}: {
  authSession?: AuthSession | null;
  backupPolicy?: BackupPolicy;
  locale?: AppLocale;
  themeSettings?: ThemeSettings;
  projects?: Project[];
  snapshots?: Snapshot[];
} = {}) {
  const defaultBackupPolicy: BackupPolicy = {
    intervalMinutes: 5,
    autoSnapshotEnabled: false,
    pushPolicy: "immediate",
    manualMessageRequired: true,
    projectScope: "all",
    selectedProjectIds: [],
  };
  let backupPolicy: BackupPolicy = initialBackupPolicy ?? { ...defaultBackupPolicy };
  let locale: AppLocale = initialLocale ?? "de";
  let themeSettings: ThemeSettings = initialThemeSettings ?? {
    ...defaultThemeSettings,
    draft: { ...defaultThemeSettings.draft },
    customThemes: [],
  };
  let authSession: AuthSession | null =
    initialAuthSession === undefined ? buildAuthSession() : initialAuthSession;
  const projects: Project[] = [...initialProjects];
  const snapshots: Snapshot[] = [...initialSnapshots];

  return {
    initialize: async () => {},
    getLocale: async () => locale,
    saveLocale: async (nextLocale: AppLocale) => {
      locale = nextLocale;
    },
    getBackupPolicy: async () => backupPolicy,
    saveBackupPolicy: async (policy: BackupPolicy) => {
      backupPolicy = policy;
    },
    getThemeSettings: async () => themeSettings,
    saveThemeSettings: async (nextThemeSettings: ThemeSettings) => {
      themeSettings = nextThemeSettings;
    },
    getAuthSession: async () => authSession,
    saveAuthSession: async (nextAuthSession: AuthSession | null) => {
      authSession = nextAuthSession;
    },
    listProjects: async (): Promise<Project[]> => projects,
    listSnapshots: async (projectId?: string): Promise<Snapshot[]> =>
      projectId ? snapshots.filter((snapshot) => snapshot.projectId === projectId) : snapshots,
    getProject: async (projectId: string) =>
      projects.find((project) => project.id === projectId) ?? null,
    saveProject: async (project: Project) => {
      const existingIndex = projects.findIndex((entry) => entry.id === project.id);
      if (existingIndex >= 0) {
        projects[existingIndex] = project;
        return;
      }

      projects.push(project);
    },
    deleteProject: async (projectId: string) => {
      const existingIndex = projects.findIndex((entry) => entry.id === projectId);
      if (existingIndex >= 0) {
        projects.splice(existingIndex, 1);
      }
    },
    getSnapshot: async (snapshotId: string) =>
      snapshots.find((snapshot) => snapshot.id === snapshotId) ?? null,
    saveSnapshot: async (snapshot: Snapshot) => {
      const existingIndex = snapshots.findIndex((entry) => entry.id === snapshot.id);
      if (existingIndex >= 0) {
        snapshots.splice(existingIndex, 1, snapshot);
        return;
      }

      snapshots.unshift(snapshot);
    },
    deleteSnapshotsForProject: async (projectId: string) => {
      for (let index = snapshots.length - 1; index >= 0; index -= 1) {
        if (snapshots[index]?.projectId === projectId) {
          snapshots.splice(index, 1);
        }
      }
    },
    resetAppData: async () => {
      authSession = null;
      locale = "de";
      backupPolicy = { ...defaultBackupPolicy };
      themeSettings = {
        ...defaultThemeSettings,
        draft: { ...defaultThemeSettings.draft },
        customThemes: [],
      };
      projects.splice(0, projects.length);
      snapshots.splice(0, snapshots.length);
    },
  } satisfies Partial<SqliteAppStore> & {
    initialize: () => Promise<void>;
    getLocale: () => Promise<AppLocale | null>;
    saveLocale: (locale: AppLocale) => Promise<void>;
    getBackupPolicy: () => Promise<BackupPolicy>;
    saveBackupPolicy: (policy: BackupPolicy) => Promise<void>;
    getThemeSettings: () => Promise<ThemeSettings>;
    saveThemeSettings: (themeSettings: ThemeSettings) => Promise<void>;
    getAuthSession: () => Promise<AuthSession | null>;
    saveAuthSession: (authSession: AuthSession | null) => Promise<void>;
    listProjects: () => Promise<Project[]>;
    listSnapshots: (projectId?: string) => Promise<Snapshot[]>;
    getProject: (projectId: string) => Promise<Project | null>;
    saveProject: (project: Project) => Promise<void>;
    deleteProject: (projectId: string) => Promise<void>;
    getSnapshot: (snapshotId: string) => Promise<Snapshot | null>;
    saveSnapshot: (snapshot: Snapshot) => Promise<void>;
    deleteSnapshotsForProject: (projectId: string) => Promise<void>;
    resetAppData: () => Promise<void>;
  };
}

function createLoggerStub() {
  const scopeMessages: Array<[string, string]> = [];
  const errorMessages: string[] = [];

  return {
    scopeMessages,
    errorMessages,
    write: async () => {},
    info: async (scope: string, message: string) => {
      scopeMessages.push([scope, message]);
    },
    warn: async (scope: string, message: string) => {
      scopeMessages.push([scope, message]);
    },
    error: async (scope: string, message: string) => {
      scopeMessages.push([scope, message]);
      errorMessages.push(message);
    },
  };
}

function buildAuthSession(): AuthSession {
  return {
    provider: "github",
    githubUser: "tester",
    tokenRef: "github:tester",
    scopes: [],
    expiresAt: null,
  };
}

function buildProject(
  overrides: Partial<Project> & Pick<Project, "id" | "name" | "rootPath" | "remoteUrl">,
): Project {
  const now = "2026-03-13T00:00:00.000Z";
  return {
    id: overrides.id,
    name: overrides.name,
    slug: overrides.slug ?? "essay",
    rootPath: overrides.rootPath,
    remoteUrl: overrides.remoteUrl,
    visibility: "private",
    status: "ready",
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
    lastSnapshotAt: overrides.lastSnapshotAt ?? now,
    syncState: overrides.syncState ?? "idle",
  };
}

function buildSnapshot(
  overrides: Partial<Snapshot> & Pick<Snapshot, "id" | "projectId">,
): Snapshot {
  return {
    id: overrides.id,
    projectId: overrides.projectId,
    kind: overrides.kind ?? "manual",
    message: overrides.message ?? "Snapshot",
    commitHash: overrides.commitHash ?? "hash",
    createdAt: overrides.createdAt ?? "2026-03-13T00:00:00.000Z",
    pushState: overrides.pushState ?? "idle",
  };
}
