#!/usr/bin/env node

import desktopPackageJson from "../apps/desktop/package.json" with { type: "json" };

const releaseVersionPattern = /^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$/;

export function normalizeReleaseVersion(rawVersion) {
  const version = rawVersion.trim().replace(/^v/, "");
  if (!releaseVersionPattern.test(version)) {
    throw new Error(`Invalid desktop release version: ${rawVersion}`);
  }
  return version;
}

export function validateDesktopReleaseVersion(
  rawVersion,
  packageVersion = desktopPackageJson.version,
) {
  const normalizedVersion = normalizeReleaseVersion(rawVersion);
  if (normalizedVersion !== packageVersion) {
    throw new Error(
      `Desktop release version ${normalizedVersion} does not match apps/desktop/package.json version ${packageVersion}.`,
    );
  }
  return normalizedVersion;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rawVersion = process.argv[2];
  if (!rawVersion) {
    throw new Error("Usage: node scripts/validate-desktop-release-version.mjs <version>");
  }

  process.stdout.write(validateDesktopReleaseVersion(rawVersion));
}
