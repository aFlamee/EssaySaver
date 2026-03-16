import { describe, expect, it } from "vitest";
import type { DesktopUpdateState } from "@essaysaver/contracts";
import { desktopPackageVersion } from "../../../shared/desktop-package";

import {
  resolveDesktopUpdateButtonAction,
  shouldHighlightDesktopUpdateError,
} from "./desktopUpdate.logic";

const baseState: DesktopUpdateState = {
  enabled: true,
  disabledReason: null,
  behavior: "auto-install",
  status: "idle",
  currentVersion: desktopPackageVersion,
  availableVersion: null,
  downloadedVersion: null,
  downloadPercent: null,
  checkedAt: null,
  message: null,
  errorContext: null,
  canRetry: false,
  targetArch: null,
  downloadUrl: null,
  releaseUrl: null,
};

describe("desktop update ui logic", () => {
  it("resolves install action when a windows update is downloaded", () => {
    expect(
      resolveDesktopUpdateButtonAction({
        ...baseState,
        status: "downloaded",
        downloadedVersion: "0.2.0",
      }),
    ).toBe("install");
  });

  it("resolves download action when a mac update is available", () => {
    expect(
      resolveDesktopUpdateButtonAction({
        ...baseState,
        behavior: "manual-download",
        status: "available",
        availableVersion: "0.2.0",
        downloadUrl: "https://example.com/EssaySaver-0.2.0-mac-arm64.dmg",
      }),
    ).toBe("download");
  });

  it("highlights only actionable updater errors", () => {
    expect(
      shouldHighlightDesktopUpdateError({
        ...baseState,
        status: "error",
        message: "network timeout",
        errorContext: "download",
        canRetry: true,
      }),
    ).toBe(true);

    expect(
      shouldHighlightDesktopUpdateError({
        ...baseState,
        status: "error",
        message: "api rate limited",
        errorContext: "check",
        canRetry: true,
      }),
    ).toBe(false);
  });
});
