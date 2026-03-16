import { describe, expect, it } from "vitest";

import {
  createInitialDesktopUpdateState,
  reduceDesktopUpdateStateOnCheckStart,
  reduceDesktopUpdateStateOnDownloadComplete,
  reduceDesktopUpdateStateOnDownloadFailure,
  reduceDesktopUpdateStateOnInstallFailure,
  reduceDesktopUpdateStateOnUpdateAvailable,
} from "./update-machine";
import { desktopPackageVersion } from "../shared/desktop-package";

describe("update-machine", () => {
  it("keeps manual-download metadata when an update becomes available", () => {
    const initial = createInitialDesktopUpdateState({
      currentVersion: desktopPackageVersion,
      behavior: "manual-download",
      enabled: true,
      disabledReason: null,
    });

    const next = reduceDesktopUpdateStateOnUpdateAvailable(initial, {
      version: "0.2.0",
      checkedAt: "2026-03-15T11:00:00.000Z",
      targetArch: "arm64",
      downloadUrl: "https://example.com/EssaySaver-0.2.0-mac-arm64.dmg",
      releaseUrl: "https://example.com/release",
    });

    expect(next.status).toBe("available");
    expect(next.availableVersion).toBe("0.2.0");
    expect(next.targetArch).toBe("arm64");
    expect(next.downloadUrl).toContain("mac-arm64.dmg");
  });

  it("returns to available after a download failure when a version is still known", () => {
    const initial = reduceDesktopUpdateStateOnUpdateAvailable(
      createInitialDesktopUpdateState({
        currentVersion: desktopPackageVersion,
        behavior: "auto-install",
        enabled: true,
        disabledReason: null,
      }),
      {
        version: "0.2.0",
        checkedAt: "2026-03-15T11:00:00.000Z",
      },
    );

    const next = reduceDesktopUpdateStateOnDownloadFailure(initial, "network timeout");
    expect(next.status).toBe("available");
    expect(next.message).toBe("network timeout");
    expect(next.errorContext).toBe("download");
    expect(next.canRetry).toBe(true);
  });

  it("keeps install retry state after a failed install", () => {
    const downloading = reduceDesktopUpdateStateOnCheckStart(
      createInitialDesktopUpdateState({
        currentVersion: desktopPackageVersion,
        behavior: "auto-install",
        enabled: true,
        disabledReason: null,
      }),
      "2026-03-15T11:00:00.000Z",
    );
    const downloaded = reduceDesktopUpdateStateOnDownloadComplete(downloading, "0.2.0");
    const failedInstall = reduceDesktopUpdateStateOnInstallFailure(downloaded, "shutdown timeout");

    expect(downloaded.status).toBe("downloaded");
    expect(failedInstall.status).toBe("downloaded");
    expect(failedInstall.message).toBe("shutdown timeout");
    expect(failedInstall.canRetry).toBe(true);
  });
});
