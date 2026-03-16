import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export function getDefaultProjectsRoot(): string {
  return path.join(os.homedir(), "Documents", "EssaySaver");
}

export async function ensureDirectory(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function copyPath(sourcePath: string, targetPath: string): Promise<void> {
  await fs.cp(sourcePath, targetPath, { recursive: true, force: true, errorOnExist: false });
}

export async function exists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export function buildManagedProjectPath(slug: string): string {
  return path.join(getDefaultProjectsRoot(), slug);
}

export async function ensureUniqueDirectory(basePath: string): Promise<string> {
  const parentDir = path.dirname(basePath);
  const name = path.basename(basePath);

  await ensureDirectory(parentDir);

  let attempt = basePath;
  let suffix = 2;

  while (await exists(attempt)) {
    attempt = path.join(parentDir, `${name}-${suffix}`);
    suffix += 1;
  }

  await ensureDirectory(attempt);
  return attempt;
}

export async function listFilesRecursive(rootPath: string): Promise<string[]> {
  const entries = await fs.readdir(rootPath, { withFileTypes: true });
  const files = await Promise.all(
    entries
      .filter((entry) => entry.name !== ".git")
      .map(async (entry) => {
        const absolutePath = path.join(rootPath, entry.name);
        if (entry.isDirectory()) {
          const nested = await listFilesRecursive(absolutePath);
          return nested;
        }

        return [absolutePath];
      }),
  );

  return files.flat();
}

export async function removePath(targetPath: string): Promise<void> {
  await fs.rm(targetPath, { recursive: true, force: true });
}

export async function writeBinaryFile(targetPath: string, contents: Uint8Array): Promise<void> {
  await ensureDirectory(path.dirname(targetPath));
  await fs.writeFile(targetPath, contents);
}

export async function readTextFile(targetPath: string): Promise<string> {
  return fs.readFile(targetPath, "utf8");
}
