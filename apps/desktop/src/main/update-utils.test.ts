import { describe, expect, it } from "vitest";

import {
  compareReleaseVersions,
  resolveDesktopUpdateMode,
  resolvePreferredMacUpdateArch,
  selectMacReleaseAsset,
} from "./update-utils";

describe("update-utils", () => {
  it("compares semantic versions in the expected order", () => {
    expect(compareReleaseVersions("0.1.0", "0.2.0")).toBeLessThan(0);
    expect(compareReleaseVersions("0.2.0", "0.1.0")).toBeGreaterThan(0);
    expect(compareReleaseVersions("1.0.0", "1.0.0")).toBe(0);
  });

  it("chooses arm64 on Apple Silicon even under translation", () => {
    expect(
      resolvePreferredMacUpdateArch({
        processArch: "x64",
        runningUnderArm64Translation: true,
      }),
    ).toBe("arm64");
  });

  it("selects the matching macOS asset for the preferred architecture", () => {
    const asset = selectMacReleaseAsset({
      arch: "x64",
      release: {
        tag_name: "v0.2.0",
        html_url: "https://example.com/release",
        prerelease: false,
        assets: [
          {
            name: "EssaySaver-0.2.0-mac-arm64.dmg",
            browser_download_url: "https://example.com/arm64.dmg",
          },
          {
            name: "EssaySaver-0.2.0-mac-x64.dmg",
            browser_download_url: "https://example.com/x64.dmg",
          },
        ],
      },
    });

    expect(asset?.browser_download_url).toBe("https://example.com/x64.dmg");
  });

  it("disables updates for development builds", () => {
    const mode = resolveDesktopUpdateMode({
      isDevelopment: true,
      isPackaged: false,
      platform: "darwin",
    });

    expect(mode.enabled).toBe(false);
    expect(mode.disabledReason).toContain("veröffentlichten App");
  });

  it("uses background installation for packaged mac releases", () => {
    const mode = resolveDesktopUpdateMode({
      isDevelopment: false,
      isPackaged: true,
      platform: "darwin",
    });

    expect(mode.enabled).toBe(true);
    expect(mode.behavior).toBe("auto-install");
  });
});
