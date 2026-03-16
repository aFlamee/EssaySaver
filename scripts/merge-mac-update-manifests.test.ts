import { describe, expect, it } from "vitest";

import {
  mergeMacUpdateManifests,
  parseMacUpdateManifest,
  serializeMacUpdateManifest,
} from "./merge-mac-update-manifests.mjs";

describe("merge-mac-update-manifests", () => {
  it("merges the files from both manifests into one output", () => {
    const primary = parseMacUpdateManifest(
      `version: 0.2.0
files:
  - url: EssaySaver-0.2.0-mac-arm64.zip
    sha512: arm
    size: 12
releaseDate: '2026-03-15T11:00:00.000Z'
`,
      "primary.yml",
    );
    const secondary = parseMacUpdateManifest(
      `version: 0.2.0
files:
  - url: EssaySaver-0.2.0-mac-x64.zip
    sha512: intel
    size: 34
releaseDate: '2026-03-15T11:05:00.000Z'
`,
      "secondary.yml",
    );

    const merged = mergeMacUpdateManifests(primary, secondary);
    expect(merged.files).toHaveLength(2);
    expect(merged.releaseDate).toBe("2026-03-15T11:05:00.000Z");
    expect(serializeMacUpdateManifest(merged)).toContain("EssaySaver-0.2.0-mac-x64.zip");
  });

  it("rejects manifests with different versions", () => {
    const primary = parseMacUpdateManifest(
      `version: 0.2.0
files:
  - url: EssaySaver-0.2.0-mac-arm64.zip
    sha512: arm
    size: 12
releaseDate: '2026-03-15T11:00:00.000Z'
`,
      "primary.yml",
    );
    const secondary = parseMacUpdateManifest(
      `version: 0.3.0
files:
  - url: EssaySaver-0.3.0-mac-x64.zip
    sha512: intel
    size: 34
releaseDate: '2026-03-15T11:05:00.000Z'
`,
      "secondary.yml",
    );

    expect(() => mergeMacUpdateManifests(primary, secondary)).toThrow(/different versions/);
  });
});
