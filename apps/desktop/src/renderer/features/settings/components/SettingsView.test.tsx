import { renderToStaticMarkup } from "react-dom/server";

import type { AppState } from "@essaysaver/contracts";
import { getApplicationResetConfirmationText } from "@essaysaver/contracts";
import { defaultBackupPolicy, defaultThemeSettings } from "@essaysaver/domain";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsView, isResetConfirmationValid } from "./SettingsView";
import { desktopPackageVersion } from "../../../../shared/desktop-package";
import { replacePersistedState, resetRendererStore } from "../../../shared/state/appStore";

const githubAccessRemovalUrl =
  "https://docs.github.com/en/apps/oauth-apps/using-oauth-apps/reviewing-your-authorized-oauth-apps";
const githubAccountDeletionUrl =
  "https://docs.github.com/en/account-and-profile/how-tos/setting-up-and-managing-your-personal-account-on-github/managing-your-personal-account/deleting-your-personal-account";

describe("SettingsView", () => {
  beforeEach(() => {
    resetRendererStore();
  });

  it("renders the theme section with explicit custom theme creation controls", () => {
    seedSettingsState({
      themeSettings: {
        activeThemeId: null,
        draft: {
          accent: "#8ba5ff",
          background: "#121826",
          surface: "#1c2740",
          surfaceContrast: 58,
        },
        customThemes: [
          {
            id: "custom:ocean",
            name: "Ozean",
            seed: {
              accent: "#69b9ff",
              background: "#091824",
              surface: "#11283a",
              surfaceContrast: 50,
            },
          },
        ],
      },
    });

    const markup = renderToStaticMarkup(
      <SettingsView
        authStatusError={null}
        busyAction={null}
        pendingAuth={null}
        onCompleteGithubAuth={vi.fn()}
        onFactoryReset={vi.fn()}
        onInstallMissingTools={vi.fn(async () => {})}
        onRefreshRequirements={vi.fn(async () => {})}
        onResetApplicationData={vi.fn()}
        onSignOut={vi.fn()}
        onStartGithubAuth={vi.fn()}
      />,
    );

    expect(markup).toContain(">Theme<");
    expect(markup).toContain("Aktuelle Anpassung");
    expect(markup).toContain("Eigenes Theme erstellen");
    expect(markup).toContain("Vorschau");
    expect(markup).toContain("Ozean");
    expect(markup).toContain("Flächenkontrast");
    expect(markup).toContain('type="range"');
    expect(markup).toContain('type="text"');
    expect(markup).toContain('type="color"');
    expect(markup).not.toContain("Änderungen gelten sofort.");
    expect(markup).not.toContain("Theme speichern");
  });

  it("renders log actions in the tools section", () => {
    seedSettingsState();

    const markup = renderToStaticMarkup(
      <SettingsView
        authStatusError={null}
        busyAction={null}
        pendingAuth={null}
        onCompleteGithubAuth={vi.fn()}
        onFactoryReset={vi.fn()}
        onInstallMissingTools={vi.fn(async () => {})}
        onRefreshRequirements={vi.fn(async () => {})}
        onResetApplicationData={vi.fn()}
        onSignOut={vi.fn()}
        onStartGithubAuth={vi.fn()}
      />,
    );

    expect(markup).toContain("Fehlerprotokoll");
    expect(markup).toContain("Protokoll öffnen");
    expect(markup).toContain("Protokollordner öffnen");
    expect(markup).toContain(`v${desktopPackageVersion}`);
  });

  it("shows the install action when tools are missing", () => {
    seedSettingsState({
      systemRequirements: {
        gitInstalled: true,
        gitLfsInstalled: false,
        projectActionsEnabled: false,
        blockingReason: "Git LFS fehlt.",
      },
    });

    const markup = renderToStaticMarkup(
      <SettingsView
        authStatusError={null}
        busyAction={null}
        pendingAuth={null}
        onCompleteGithubAuth={vi.fn()}
        onFactoryReset={vi.fn()}
        onInstallMissingTools={vi.fn(async () => {})}
        onRefreshRequirements={vi.fn(async () => {})}
        onResetApplicationData={vi.fn()}
        onSignOut={vi.fn()}
        onStartGithubAuth={vi.fn()}
      />,
    );

    expect(markup).toContain("Fehlende Tools installieren");
    expect(markup).toContain("Erneut prüfen");
  });

  it("renders the advanced danger zone with both help links", () => {
    seedSettingsState();
    const confirmationText = getApplicationResetConfirmationText("de");

    const markup = renderToStaticMarkup(
      <SettingsView
        authStatusError={null}
        busyAction={null}
        pendingAuth={null}
        onCompleteGithubAuth={vi.fn()}
        onFactoryReset={vi.fn()}
        onInstallMissingTools={vi.fn(async () => {})}
        onRefreshRequirements={vi.fn(async () => {})}
        onResetApplicationData={vi.fn()}
        onSignOut={vi.fn()}
        onStartGithubAuth={vi.fn()}
      />,
    );

    expect(markup).toContain("Nur EssaySaver zurücksetzen");
    expect(markup).toContain("Alles vollständig löschen");
    expect(markup).toContain(`placeholder="${confirmationText}"`);
    expect(markup).toContain(githubAccessRemovalUrl);
    expect(markup).toContain(githubAccountDeletionUrl);
  });

  it("shows the connection hint when the full reset is not available", () => {
    seedSettingsState({ authSession: null });

    const markup = renderToStaticMarkup(
      <SettingsView
        authStatusError={null}
        busyAction={null}
        pendingAuth={null}
        onCompleteGithubAuth={vi.fn()}
        onFactoryReset={vi.fn()}
        onInstallMissingTools={vi.fn(async () => {})}
        onRefreshRequirements={vi.fn(async () => {})}
        onResetApplicationData={vi.fn()}
        onSignOut={vi.fn()}
        onStartGithubAuth={vi.fn()}
      />,
    );

    expect(markup).toContain("Diese Aktion braucht eine aktive Verbindung");
  });

  it("renders the locale-specific reset confirmation token in English", () => {
    seedSettingsState({ locale: "en" });
    const confirmationText = getApplicationResetConfirmationText("en");

    const markup = renderToStaticMarkup(
      <SettingsView
        authStatusError={null}
        busyAction={null}
        pendingAuth={null}
        onCompleteGithubAuth={vi.fn()}
        onFactoryReset={vi.fn()}
        onInstallMissingTools={vi.fn(async () => {})}
        onRefreshRequirements={vi.fn(async () => {})}
        onResetApplicationData={vi.fn()}
        onSignOut={vi.fn()}
        onStartGithubAuth={vi.fn()}
      />,
    );

    expect(markup).toContain(`placeholder="${confirmationText}"`);
    expect(markup).toContain("Type FACTORY RESET to confirm");
  });
});

describe("isResetConfirmationValid", () => {
  it("accepts the exact confirmation text for the active locale", () => {
    expect(isResetConfirmationValid(getApplicationResetConfirmationText("de"), "de")).toBe(true);
    expect(isResetConfirmationValid(getApplicationResetConfirmationText("en"), "en")).toBe(true);
  });

  it("rejects other values", () => {
    expect(isResetConfirmationValid("werkreset", "de")).toBe(false);
    expect(isResetConfirmationValid("WERKSRESET", "en")).toBe(false);
  });
});

function seedSettingsState(overrides: Partial<AppState> = {}) {
  replacePersistedState({
    locale: "de",
    appInfo: {
      name: "EssaySaver",
      version: desktopPackageVersion,
      platform: "darwin",
      githubConfigured: true,
    },
    systemRequirements: {
      gitInstalled: true,
      gitLfsInstalled: true,
      projectActionsEnabled: true,
      blockingReason: null,
    },
    authSession: {
      provider: "github",
      githubUser: "tester",
      tokenRef: "github:tester",
      scopes: [],
      expiresAt: null,
    },
    backupPolicy: defaultBackupPolicy,
    themeSettings: defaultThemeSettings,
    projects: [],
    recentSnapshots: [],
    errors: [],
    ...overrides,
  });
}
