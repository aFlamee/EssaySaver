import { renderToStaticMarkup } from "react-dom/server";

import { describe, expect, it, vi } from "vitest";

import { AuthSetupView } from "./AuthSetupView";
import { desktopPackageVersion } from "../../../../shared/desktop-package";

describe("AuthSetupView", () => {
  it("shows the install action when tools are missing during setup", () => {
    const markup = renderToStaticMarkup(
      <AuthSetupView
        appInfo={{
          name: "EssaySaver",
          version: desktopPackageVersion,
          platform: "darwin",
          githubConfigured: true,
        }}
        busyAction={null}
        errors={[]}
        pendingAuth={null}
        requirements={{
          gitInstalled: true,
          gitLfsInstalled: false,
          projectActionsEnabled: false,
          blockingReason: "Git LFS fehlt.",
        }}
        onCompleteGithubAuth={vi.fn()}
        onInstallMissingTools={vi.fn(async () => {})}
        onOpenTransparency={vi.fn()}
        onRefreshRequirements={vi.fn(async () => {})}
        onStartGithubAuth={vi.fn()}
      />,
    );

    expect(markup).toContain("Install missing tools");
    expect(markup).toContain("Check again");
  });
});
