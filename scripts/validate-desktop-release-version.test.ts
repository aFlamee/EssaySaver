import { describe, expect, it } from "vitest";
import desktopPackageJson from "../apps/desktop/package.json";

import {
  normalizeReleaseVersion,
  validateDesktopReleaseVersion,
} from "./validate-desktop-release-version.mjs";

describe("validate-desktop-release-version", () => {
  it("normalizes the leading v prefix", () => {
    expect(normalizeReleaseVersion("v1.2.3")).toBe("1.2.3");
  });

  it("accepts an exact match against the desktop package version", () => {
    expect(
      validateDesktopReleaseVersion(`v${desktopPackageJson.version}`, desktopPackageJson.version),
    ).toBe(desktopPackageJson.version);
  });

  it("rejects mismatched versions", () => {
    expect(() => validateDesktopReleaseVersion("v0.2.0", desktopPackageJson.version)).toThrow(
      /does not match/,
    );
  });
});
