import { describe, expect, it } from "vitest";

import {
  normalizeGithubClientId,
  prepareDesktopPackageJson,
} from "./prepare-desktop-release-config.mjs";

describe("prepare-desktop-release-config", () => {
  it("stores the GitHub client id in desktop package metadata", () => {
    const nextPackageJson = prepareDesktopPackageJson(
      {
        name: "@essaysaver/desktop",
        version: "0.0.2",
      },
      "  abc123  ",
    );

    expect(nextPackageJson.essaysaverBuild).toEqual({
      githubClientId: "abc123",
    });
  });

  it("rejects missing GitHub client ids", () => {
    expect(() => normalizeGithubClientId("")).toThrow(/missing/);
  });
});
