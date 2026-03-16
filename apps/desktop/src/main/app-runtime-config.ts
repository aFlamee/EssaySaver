import fs from "node:fs/promises";
import path from "node:path";

type DesktopPackageMetadata = {
  essaysaverBuild?: {
    githubClientId?: string;
  };
};

export type AppRuntimeConfig = {
  githubClientId: string;
};

export async function resolveAppRuntimeConfig(appPath: string): Promise<AppRuntimeConfig> {
  const packageMetadata = await readDesktopPackageMetadata(appPath);

  return {
    githubClientId: resolveConfiguredValue(
      process.env.ESSAYSAVER_GITHUB_CLIENT_ID,
      packageMetadata.essaysaverBuild?.githubClientId,
    ),
  };
}

async function readDesktopPackageMetadata(appPath: string): Promise<DesktopPackageMetadata> {
  const packageJsonPath = path.join(appPath, "package.json");

  try {
    const contents = await fs.readFile(packageJsonPath, "utf8");
    return JSON.parse(contents) as DesktopPackageMetadata;
  } catch {
    return {};
  }
}

function resolveConfiguredValue(...candidates: Array<string | undefined>): string {
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }

  return "";
}
