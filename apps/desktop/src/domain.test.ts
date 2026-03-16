import { describe, expect, it } from "vitest";

import type { Project } from "@essaysaver/contracts";
import {
  buildResolvedTheme,
  buildAppState,
  defaultThemeSettings,
  filterProjectsForAutomaticSnapshots,
  defaultBackupPolicy,
  normalizeThemeSettings,
  normalizeBackupPolicy,
  shouldRunAutomaticSnapshot,
  slugifyProjectName,
} from "@essaysaver/domain";
import { desktopPackageVersion } from "./shared/desktop-package";

describe("domain helpers", () => {
  it("slugifies project names into stable folder-safe ids", () => {
    expect(slugifyProjectName(" Geschichte LK 2026 ")).toBe("geschichte-lk-2026");
    expect(slugifyProjectName("###")).toBe("essay");
  });

  it("uses the configured backup interval for automatic snapshots", () => {
    const now = new Date("2026-03-13T12:00:00.000Z");
    const fourMinutesAgo = new Date("2026-03-13T11:56:00.000Z");
    const sixMinutesAgo = new Date("2026-03-13T11:54:00.000Z");
    const enabledPolicy = {
      ...defaultBackupPolicy,
      autoSnapshotEnabled: true,
    };

    expect(shouldRunAutomaticSnapshot(enabledPolicy, fourMinutesAgo, now)).toBe(false);
    expect(shouldRunAutomaticSnapshot(enabledPolicy, sixMinutesAgo, now)).toBe(true);
  });

  it("keeps the locale in the built app state", () => {
    const state = buildAppState(
      "de",
      {
        name: "EssaySaver",
        version: desktopPackageVersion,
        platform: "darwin",
        githubConfigured: true,
      },
      {
        gitInstalled: true,
        gitLfsInstalled: true,
        projectActionsEnabled: true,
        blockingReason: null,
      },
      null,
      defaultBackupPolicy,
      defaultThemeSettings,
      [],
      [],
      [],
    );

    expect(state.locale).toBe("de");
  });

  it("normalizes legacy backup policies and keeps automatic backups off by default", () => {
    expect(defaultBackupPolicy.autoSnapshotEnabled).toBe(false);
    expect(
      normalizeBackupPolicy({
        intervalMinutes: 30,
        autoSnapshotEnabled: true,
        pushPolicy: "immediate",
        manualMessageRequired: true,
      }),
    ).toEqual({
      intervalMinutes: 30,
      autoSnapshotEnabled: true,
      pushPolicy: "immediate",
      manualMessageRequired: true,
      projectScope: "all",
      selectedProjectIds: [],
    });
  });

  it("filters automatic backups down to the selected projects", () => {
    const projects: Project[] = [
      {
        id: "alpha",
        name: "Alpha",
        slug: "alpha",
        rootPath: "/tmp/alpha",
        remoteUrl: "https://github.com/example/alpha.git",
        visibility: "private",
        status: "ready",
        createdAt: "2026-03-13T00:00:00.000Z",
        updatedAt: "2026-03-13T00:00:00.000Z",
        lastSnapshotAt: null,
        syncState: "idle",
      },
      {
        id: "beta",
        name: "Beta",
        slug: "beta",
        rootPath: "/tmp/beta",
        remoteUrl: "https://github.com/example/beta.git",
        visibility: "private",
        status: "ready",
        createdAt: "2026-03-13T00:00:00.000Z",
        updatedAt: "2026-03-13T00:00:00.000Z",
        lastSnapshotAt: null,
        syncState: "idle",
      },
    ];

    expect(
      filterProjectsForAutomaticSnapshots(
        {
          ...defaultBackupPolicy,
          projectScope: "selected",
          selectedProjectIds: ["beta"],
        },
        projects,
      ).map((project) => project.id),
    ).toEqual(["beta"]);
  });

  it("builds readable theme tokens for dark and light backgrounds", () => {
    const darkTheme = buildResolvedTheme({
      accent: "#c48b3f",
      background: "#141210",
      surface: "#1e1a17",
      surfaceContrast: 50,
    });
    const lightTheme = buildResolvedTheme({
      accent: "#cb7b4f",
      background: "#f3ede4",
      surface: "#fffaf2",
      surfaceContrast: 50,
    });

    expect(darkTheme.text).toBe("#f4efe6");
    expect(lightTheme.text).toBe("#171412");
    expect(darkTheme.accentHover).toMatch(/^#[0-9a-f]{6}$/);
    expect(lightTheme.lineStrong).toContain("rgba(");
  });

  it("restores missing surface contrast for legacy theme settings", () => {
    expect(
      normalizeThemeSettings({
        draft: {
          accent: "#8ba5ff",
          background: "#121826",
          surface: "#1c2740",
        },
        customThemes: [],
      }),
    ).toMatchObject({
      draft: {
        surfaceContrast: 50,
      },
    });
  });

  it("keeps danger tokens clearly red across themes", () => {
    const darkTheme = buildResolvedTheme({
      accent: "#7cb26a",
      background: "#111715",
      surface: "#1b2621",
      surfaceContrast: 70,
    });
    const lightTheme = buildResolvedTheme({
      accent: "#cb7b4f",
      background: "#f3ede4",
      surface: "#fffaf2",
      surfaceContrast: 35,
    });

    expect(darkTheme.danger).toBe("#7f3135");
    expect(lightTheme.dangerBg).toMatch(/^#[0-9a-f]{6}$/);
    expect(darkTheme.dangerBorder).toMatch(/^#[0-9a-f]{6}$/);
    expect(darkTheme.dangerText).toMatch(/^#[0-9a-f]{6}$/);
    expect(darkTheme.dangerTextMid).toMatch(/^#[0-9a-f]{6}$/);
    expect(darkTheme.dangerTextMuted).toMatch(/^#[0-9a-f]{6}$/);
    expect(darkTheme.dangerText).not.toBe(darkTheme.dangerTextMid);
    expect(darkTheme.dangerTextMid).not.toBe(darkTheme.dangerTextMuted);
    expect(darkTheme.dangerSurface).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("normalizes theme settings and restores the default preset id", () => {
    expect(
      normalizeThemeSettings({
        draft: defaultThemeSettings.draft,
        customThemes: [],
      }),
    ).toEqual(defaultThemeSettings);
  });
});
