#!/usr/bin/env node

import fs from "node:fs/promises";
import { pathToFileURL } from "node:url";

export function prepareDesktopPackageJson(packageJson, githubClientId) {
  const normalizedGithubClientId = normalizeGithubClientId(githubClientId);

  return {
    ...packageJson,
    essaysaverBuild: {
      ...packageJson.essaysaverBuild,
      githubClientId: normalizedGithubClientId,
    },
  };
}

export function normalizeGithubClientId(rawGithubClientId) {
  if (typeof rawGithubClientId !== "string" || rawGithubClientId.trim().length === 0) {
    throw new Error("ESSAYSAVER_GITHUB_CLIENT_ID is missing.");
  }

  return rawGithubClientId.trim();
}

export async function writeDesktopReleaseConfig(packageJsonPath, githubClientId) {
  const contents = await fs.readFile(packageJsonPath, "utf8");
  const packageJson = JSON.parse(contents);
  const nextPackageJson = prepareDesktopPackageJson(packageJson, githubClientId);
  await fs.writeFile(packageJsonPath, `${JSON.stringify(nextPackageJson, null, 2)}\n`, "utf8");
}

async function main() {
  const packageJsonPath = process.argv[2];
  if (!packageJsonPath) {
    throw new Error("Usage: node scripts/prepare-desktop-release-config.mjs <package-json-path>");
  }

  await writeDesktopReleaseConfig(packageJsonPath, process.env.ESSAYSAVER_GITHUB_CLIENT_ID);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
