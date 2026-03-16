import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const lfsTrackPatterns = [
  "*.pdf",
  "*.doc",
  "*.docx",
  "*.ppt",
  "*.pptx",
  "*.xls",
  "*.xlsx",
  "*.odt",
  "*.ods",
  "*.odp",
  "*.pages",
  "*.numbers",
  "*.key",
  "*.rtf",
] as const;

const managedAttributesHeader = "# EssaySaver Git LFS rules";
const lfsAttributeLines = lfsTrackPatterns.map(
  (pattern) => `${pattern} filter=lfs diff=lfs merge=lfs -text`,
);

export type CommitRecord = {
  oid: string;
  message: string;
  createdAt: string;
};

export type GitSystemRequirements = {
  gitInstalled: boolean;
  gitLfsInstalled: boolean;
  projectActionsEnabled: boolean;
  blockingReason: string | null;
};

type PushAuth = {
  username: string;
  accessToken: string;
};

type CommandOptions = {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  allowFailure?: boolean;
};

type ExecFileResult = {
  stdout: string;
  stderr: string;
};

type ExecFileImplementation = (
  command: string,
  args: string[],
  options: {
    cwd?: string;
    env?: NodeJS.ProcessEnv;
    maxBuffer: number;
  },
) => Promise<ExecFileResult>;

type EmbeddedGitServiceOptions = {
  environment?: NodeJS.ProcessEnv;
  execFile?: ExecFileImplementation;
  platform?: NodeJS.Platform;
  preferredPaths?: string[];
};

const defaultMacOsPreferredPaths = [
  "/opt/homebrew/bin",
  "/opt/homebrew/sbin",
  "/usr/local/bin",
  "/usr/local/sbin",
] as const;

export class EmbeddedGitService {
  constructor(private readonly options: EmbeddedGitServiceOptions = {}) {}

  async getSystemRequirements(): Promise<GitSystemRequirements> {
    const gitInstalled = await this.commandExists("git", ["--version"]);
    const gitLfsInstalled = gitInstalled && (await this.commandExists("git", ["lfs", "version"]));

    return {
      gitInstalled,
      gitLfsInstalled,
      projectActionsEnabled: gitInstalled && gitLfsInstalled,
      blockingReason: buildBlockingReason(gitInstalled, gitLfsInstalled),
    };
  }

  async installMissingTools(requirements?: GitSystemRequirements): Promise<GitSystemRequirements> {
    const resolvedRequirements = requirements ?? (await this.getSystemRequirements());
    if (resolvedRequirements.projectActionsEnabled) {
      return resolvedRequirements;
    }

    if (this.platform === "darwin") {
      await this.installMissingToolsOnMacOs(resolvedRequirements);
      return this.getSystemRequirements();
    }

    if (this.platform === "win32") {
      await this.installMissingToolsOnWindows();
      return this.getSystemRequirements();
    }

    throw new Error("Automatic installation is not supported on this platform.");
  }

  async initRepository(dir: string): Promise<void> {
    await this.runCommand("git", ["init", "-b", "main"], { cwd: dir });
    await this.runCommand("git", ["lfs", "install", "--local"], { cwd: dir });
    await this.ensureLfsTracking(dir);
  }

  async setRemote(dir: string, url: string): Promise<void> {
    const remotes = await this.runCommand("git", ["remote"], { cwd: dir });
    if (remotes.stdout.split(/\r?\n/).includes("origin")) {
      await this.runCommand("git", ["remote", "set-url", "origin", url], { cwd: dir });
      return;
    }

    await this.runCommand("git", ["remote", "add", "origin", url], { cwd: dir });
  }

  async hasChanges(dir: string): Promise<boolean> {
    const result = await this.runCommand("git", ["status", "--porcelain"], { cwd: dir });
    return result.stdout.trim().length > 0;
  }

  async commitAll(
    dir: string,
    message: string,
    authorName: string,
    authorEmail: string,
  ): Promise<string | null> {
    await this.runCommand("git", ["add", "-A"], { cwd: dir });

    const stagedChanges = await this.runCommand(
      "git",
      ["diff", "--cached", "--quiet", "--exit-code"],
      {
        cwd: dir,
        allowFailure: true,
      },
    );

    if (stagedChanges.code === 0) {
      return null;
    }

    if (stagedChanges.code !== 1) {
      throw new Error(stagedChanges.stderr || stagedChanges.stdout || "Unable to inspect changes.");
    }

    await this.runCommand(
      "git",
      ["-c", `user.name=${authorName}`, "-c", `user.email=${authorEmail}`, "commit", "-m", message],
      { cwd: dir },
    );

    const commit = await this.runCommand("git", ["rev-parse", "HEAD"], { cwd: dir });
    return commit.stdout.trim();
  }

  async push(dir: string, auth: PushAuth): Promise<void> {
    const askPass = await createAskPassFiles(auth.username, auth.accessToken);

    try {
      await this.runCommand("git", ["push", "--set-upstream", "origin", "HEAD"], {
        cwd: dir,
        env: askPass.env,
      });
    } finally {
      await askPass.cleanup();
    }
  }

  async listCommits(dir: string, depth = 24): Promise<CommitRecord[]> {
    const result = await this.runCommand(
      "git",
      ["log", `--max-count=${depth}`, "--format=%H%x1f%cI%x1f%B%x1e"],
      { cwd: dir },
    );

    return result.stdout
      .split("\x1e")
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => {
        const [oid = "", createdAt = "", ...messageParts] = entry.split("\x1f");
        return {
          oid,
          createdAt,
          message: messageParts.join("\x1f").trim(),
        };
      });
  }

  async restoreCommit(dir: string, oid: string): Promise<void> {
    const currentFiles = await this.listTrackedFiles(dir, "HEAD");
    const targetFiles = await this.listTrackedFiles(dir, oid);
    const targetFileSet = new Set(targetFiles);

    await this.runCommand("git", ["restore", "--source", oid, "--worktree", "--", "."], {
      cwd: dir,
    });

    await Promise.all(
      currentFiles
        .filter((filepath) => !targetFileSet.has(filepath))
        .map((filepath) => fs.rm(path.join(dir, filepath), { force: true })),
    );

    await this.runCommand("git", ["lfs", "checkout"], { cwd: dir });
  }

  private async ensureLfsTracking(dir: string): Promise<void> {
    const attributesPath = path.join(dir, ".gitattributes");
    let contents = "";

    try {
      contents = await fs.readFile(attributesPath, "utf8");
    } catch (error) {
      if (!isMissingFileError(error)) {
        throw error;
      }
    }

    const existingLines = new Set(
      contents
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    );
    const missingLines = lfsAttributeLines.filter((line) => !existingLines.has(line));

    if (missingLines.length === 0) {
      return;
    }

    const prefix = contents.trim().length === 0 ? "" : contents.endsWith("\n") ? "" : "\n";
    const nextContents = `${contents}${prefix}${managedAttributesHeader}\n${missingLines.join("\n")}\n`;
    await fs.writeFile(attributesPath, nextContents, "utf8");
  }

  private async listTrackedFiles(dir: string, ref: string): Promise<string[]> {
    const result = await this.runCommand("git", ["ls-tree", "-r", "--name-only", ref], {
      cwd: dir,
    });
    return result.stdout.split(/\r?\n/).filter(Boolean);
  }

  private async commandExists(command: string, args: string[]): Promise<boolean> {
    try {
      await this.runCommand(command, args);
      return true;
    } catch {
      return false;
    }
  }

  private async installMissingToolsOnMacOs(requirements: GitSystemRequirements): Promise<void> {
    const brewCommand =
      (await this.resolveAvailableCommand([
        "/opt/homebrew/bin/brew",
        "/usr/local/bin/brew",
        "brew",
      ])) ?? null;

    if (!brewCommand) {
      throw new Error("Homebrew is unavailable.");
    }

    const packages = requirements.gitInstalled ? ["git-lfs"] : ["git", "git-lfs"];
    await this.runCommand(brewCommand, ["install", ...packages]);
  }

  private async installMissingToolsOnWindows(): Promise<void> {
    const wingetCommand = (await this.resolveAvailableCommand(["winget"])) ?? null;
    if (!wingetCommand) {
      throw new Error("winget is unavailable.");
    }

    await this.runCommand(wingetCommand, [
      "install",
      "--id",
      "Git.Git",
      "--exact",
      "--source",
      "winget",
      "--accept-package-agreements",
      "--accept-source-agreements",
      "--silent",
    ]);
  }

  private async resolveAvailableCommand(candidates: string[]): Promise<string | null> {
    for (const candidate of candidates) {
      if (await this.commandExists(candidate, ["--version"])) {
        return candidate;
      }
    }

    return null;
  }

  private async runCommand(command: string, args: string[], options: CommandOptions = {}) {
    try {
      const result = await this.execFile(command, args, {
        ...(options.cwd ? { cwd: options.cwd } : {}),
        env: this.buildCommandEnv(options.env),
        maxBuffer: 8 * 1024 * 1024,
      });
      return {
        stdout: result.stdout,
        stderr: result.stderr,
        code: 0,
      };
    } catch (error) {
      const commandError = error as NodeJS.ErrnoException & {
        stdout?: string;
        stderr?: string;
        code?: number | string;
      };

      const exitCode =
        typeof commandError.code === "number"
          ? commandError.code
          : commandError.code === "ENOENT"
            ? 127
            : 1;

      if (options.allowFailure) {
        return {
          stdout: commandError.stdout ?? "",
          stderr: commandError.stderr ?? "",
          code: exitCode,
        };
      }

      const output = [commandError.stderr, commandError.stdout]
        .filter((value) => typeof value === "string" && value.trim().length > 0)
        .join("\n")
        .trim();
      throw new Error(output || `Command failed: ${command} ${args.join(" ")}`);
    }
  }

  private buildCommandEnv(overrides?: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
    const basePath = buildCommandPath(this.environment.PATH, this.preferredPaths);
    const nextPath =
      overrides?.PATH === undefined
        ? basePath
        : buildCommandPath(overrides.PATH, this.preferredPaths);
    const mergedEnv: NodeJS.ProcessEnv = {
      ...this.environment,
      ...overrides,
    };

    mergedEnv.PATH = nextPath ?? basePath;
    return mergedEnv;
  }

  private get environment(): NodeJS.ProcessEnv {
    return this.options.environment ?? process.env;
  }

  private get execFile(): ExecFileImplementation {
    return this.options.execFile ?? execFileAsync;
  }

  private get platform(): NodeJS.Platform {
    return this.options.platform ?? process.platform;
  }

  private get preferredPaths(): readonly string[] {
    if (this.options.preferredPaths) {
      return this.options.preferredPaths;
    }

    return this.platform === "darwin" ? defaultMacOsPreferredPaths : [];
  }
}

function buildBlockingReason(gitInstalled: boolean, gitLfsInstalled: boolean): string | null {
  if (!gitInstalled) {
    return "Git fehlt. Bitte Git installieren und danach erneut prüfen.";
  }

  if (!gitLfsInstalled) {
    return "Git LFS fehlt. Bitte Git LFS installieren und danach erneut prüfen.";
  }

  return null;
}

function isMissingFileError(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    error.code === "ENOENT"
  );
}

async function createAskPassFiles(username: string, accessToken: string) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-git-auth-"));
  const scriptName = process.platform === "win32" ? "askpass.cmd" : "askpass.sh";
  const scriptPath = path.join(tempDir, scriptName);
  const scriptContents =
    process.platform === "win32"
      ? [
          "@echo off",
          'echo %* | findstr /I "Username" >nul',
          "if %errorlevel%==0 (",
          "  <nul set /p=%ESSAYSAVER_GIT_USERNAME%",
          ") else (",
          "  <nul set /p=%ESSAYSAVER_GIT_PASSWORD%",
          ")",
        ].join("\r\n")
      : [
          "#!/bin/sh",
          'case "$1" in',
          "  *Username*) printf '%s' \"$ESSAYSAVER_GIT_USERNAME\" ;;",
          "  *) printf '%s' \"$ESSAYSAVER_GIT_PASSWORD\" ;;",
          "esac",
        ].join("\n");

  await fs.writeFile(scriptPath, scriptContents, "utf8");

  if (process.platform !== "win32") {
    await fs.chmod(scriptPath, 0o700);
  }

  return {
    env: {
      GIT_ASKPASS: scriptPath,
      GIT_TERMINAL_PROMPT: "0",
      ESSAYSAVER_GIT_USERNAME: username,
      ESSAYSAVER_GIT_PASSWORD: accessToken,
    },
    cleanup: async () => {
      await fs.rm(tempDir, { recursive: true, force: true });
    },
  };
}

export function buildManagedLfsAttributes(): string[] {
  return [...lfsAttributeLines];
}

function buildCommandPath(
  currentPath: string | undefined,
  preferredPaths: readonly string[],
): string | undefined {
  const entries = [
    ...preferredPaths,
    ...(currentPath?.split(path.delimiter).filter(Boolean) ?? []),
  ];
  const uniqueEntries = [...new Set(entries)];

  return uniqueEntries.length > 0 ? uniqueEntries.join(path.delimiter) : undefined;
}
