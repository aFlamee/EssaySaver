import { renderToStaticMarkup } from "react-dom/server";

import { beforeEach, describe, expect, it } from "vitest";

import { DesktopUpdateInstallAction } from "./DesktopUpdateInstallAction";
import { desktopPackageVersion } from "../../../shared/desktop-package";
import { resetRendererStore, setDesktopUpdateState } from "../../shared/state/appStore";

describe("DesktopUpdateInstallAction", () => {
  beforeEach(() => {
    resetRendererStore();
  });

  it("renders only when a downloaded update can be applied", () => {
    expect(renderToStaticMarkup(<DesktopUpdateInstallAction />)).toBe("");

    setDesktopUpdateState({
      enabled: true,
      disabledReason: null,
      behavior: "auto-install",
      status: "downloaded",
      currentVersion: desktopPackageVersion,
      availableVersion: desktopPackageVersion,
      downloadedVersion: desktopPackageVersion,
      downloadPercent: 100,
      checkedAt: "2026-03-15T11:00:00.000Z",
      message: null,
      errorContext: null,
      canRetry: true,
      targetArch: null,
      downloadUrl: null,
      releaseUrl: null,
    });

    const markup = renderToStaticMarkup(<DesktopUpdateInstallAction />);

    expect(markup).toContain("Apply the new version now");
    expect(markup).toContain(`Version ${desktopPackageVersion} is ready`);
  });
});
