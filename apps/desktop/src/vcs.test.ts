import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { afterEach, describe, expect, it } from "vitest";

import { buildManagedLfsAttributes, EmbeddedGitService } from "@essaysaver/vcs";

const execFileAsync = promisify(execFile);
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map(async (dir) => {
      await fs.rm(dir, { recursive: true, force: true });
    }),
  );
});

describe("EmbeddedGitService", () => {
  it("detects missing Git when the executable is unavailable", async () => {
    const service = new EmbeddedGitService();
    (
      service as unknown as {
        commandExists: (command: string, args: string[]) => Promise<boolean>;
      }
    ).commandExists = async () => false;

    const requirements = await service.getSystemRequirements();

    expect(requirements.gitInstalled).toBe(false);
    expect(requirements.gitLfsInstalled).toBe(false);
    expect(requirements.projectActionsEnabled).toBe(false);
  });

  it("detects missing Git LFS separately from Git", async () => {
    const fakeBinDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-fake-git-"));
    tempDirs.push(fakeBinDir);

    const fakeGitPath = path.join(fakeBinDir, "git");
    await fs.writeFile(
      fakeGitPath,
      [
        "#!/bin/sh",
        'if [ "$1" = "--version" ]; then',
        '  echo "git version 2.0.0"',
        "  exit 0",
        "fi",
        'if [ "$1" = "lfs" ] && [ "$2" = "version" ]; then',
        "  echo \"git: 'lfs' is not a git command.\" >&2",
        "  exit 1",
        "fi",
        "exit 1",
      ].join("\n"),
      "utf8",
    );
    await fs.chmod(fakeGitPath, 0o700);

    const service = new EmbeddedGitService({
      environment: { PATH: fakeBinDir },
      platform: "linux",
    });
    const requirements = await service.getSystemRequirements();

    expect(requirements.gitInstalled).toBe(true);
    expect(requirements.gitLfsInstalled).toBe(false);
    expect(requirements.projectActionsEnabled).toBe(false);
  });

  it("uses preferred macOS paths when the default PATH misses Git LFS", async () => {
    const systemBinDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-system-git-"));
    const homebrewBinDir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-homebrew-git-"));
    tempDirs.push(systemBinDir, homebrewBinDir);

    await fs.writeFile(
      path.join(systemBinDir, "git"),
      [
        "#!/bin/sh",
        'if [ "$1" = "--version" ]; then',
        '  echo "git version 2.0.0"',
        "  exit 0",
        "fi",
        'if [ "$1" = "lfs" ] && [ "$2" = "version" ]; then',
        "  echo \"git: 'lfs' is not a git command.\" >&2",
        "  exit 1",
        "fi",
        "exit 1",
      ].join("\n"),
      "utf8",
    );
    await fs.chmod(path.join(systemBinDir, "git"), 0o700);

    await fs.writeFile(
      path.join(homebrewBinDir, "git"),
      [
        "#!/bin/sh",
        'if [ "$1" = "--version" ]; then',
        '  echo "git version 2.50.1"',
        "  exit 0",
        "fi",
        'if [ "$1" = "lfs" ] && [ "$2" = "version" ]; then',
        '  echo "git-lfs/3.6.0"',
        "  exit 0",
        "fi",
        "exit 1",
      ].join("\n"),
      "utf8",
    );
    await fs.chmod(path.join(homebrewBinDir, "git"), 0o700);

    const service = new EmbeddedGitService({
      environment: { PATH: systemBinDir },
      platform: "darwin",
      preferredPaths: [homebrewBinDir],
    });

    const requirements = await service.getSystemRequirements();

    expect(requirements.gitInstalled).toBe(true);
    expect(requirements.gitLfsInstalled).toBe(true);
    expect(requirements.projectActionsEnabled).toBe(true);
  });

  it("installs missing tools on macOS with Homebrew", async () => {
    const commands: Array<{ command: string; args: string[] }> = [];
    const service = new EmbeddedGitService({
      platform: "darwin",
      execFile: async (command, args) => {
        commands.push({ command, args });

        if (command === "/opt/homebrew/bin/brew" && args.length === 1 && args[0] === "--version") {
          return { stdout: "Homebrew 4.0.0", stderr: "" };
        }

        if (command === "/opt/homebrew/bin/brew" && args.join(" ") === "install git-lfs") {
          return { stdout: "", stderr: "" };
        }

        if (command === "git" && args.join(" ") === "--version") {
          return { stdout: "git version 2.50.1", stderr: "" };
        }

        if (command === "git" && args.join(" ") === "lfs version") {
          return { stdout: "git-lfs/3.6.0", stderr: "" };
        }

        throw new Error(`Unexpected command: ${command} ${args.join(" ")}`);
      },
    });

    const requirements = await service.installMissingTools({
      gitInstalled: true,
      gitLfsInstalled: false,
      projectActionsEnabled: false,
      blockingReason: "Git LFS fehlt.",
    });

    expect(requirements.projectActionsEnabled).toBe(true);
    expect(commands).toContainEqual({
      command: "/opt/homebrew/bin/brew",
      args: ["install", "git-lfs"],
    });
  });

  it("installs missing tools on Windows with winget", async () => {
    const commands: Array<{ command: string; args: string[] }> = [];
    const service = new EmbeddedGitService({
      platform: "win32",
      execFile: async (command, args) => {
        commands.push({ command, args });

        if (command === "winget" && args.length === 1 && args[0] === "--version") {
          return { stdout: "v1.10.0", stderr: "" };
        }

        if (
          command === "winget" &&
          args.join(" ") ===
            "install --id Git.Git --exact --source winget --accept-package-agreements --accept-source-agreements --silent"
        ) {
          return { stdout: "", stderr: "" };
        }

        if (command === "git" && args.join(" ") === "--version") {
          return { stdout: "git version 2.50.1.windows.1", stderr: "" };
        }

        if (command === "git" && args.join(" ") === "lfs version") {
          return { stdout: "git-lfs/3.6.0", stderr: "" };
        }

        throw new Error(`Unexpected command: ${command} ${args.join(" ")}`);
      },
    });

    const requirements = await service.installMissingTools({
      gitInstalled: false,
      gitLfsInstalled: false,
      projectActionsEnabled: false,
      blockingReason: "Git fehlt.",
    });

    expect(requirements.projectActionsEnabled).toBe(true);
    expect(commands).toContainEqual({
      command: "winget",
      args: [
        "install",
        "--id",
        "Git.Git",
        "--exact",
        "--source",
        "winget",
        "--accept-package-agreements",
        "--accept-source-agreements",
        "--silent",
      ],
    });
  });

  it("creates the managed LFS .gitattributes rules without touching text files", async () => {
    const dir = await createTempRepositoryRoot();
    const service = new EmbeddedGitService();

    await service.initRepository(dir);

    const attributes = await fs.readFile(path.join(dir, ".gitattributes"), "utf8");
    for (const line of buildManagedLfsAttributes()) {
      expect(attributes).toContain(line);
    }
    expect(attributes).not.toContain("*.txt filter=lfs");
    expect(attributes).not.toContain(".essaysaver/**");
  });

  it("preserves existing .gitattributes entries and only appends missing LFS rules", async () => {
    const dir = await createTempRepositoryRoot();
    await fs.writeFile(
      path.join(dir, ".gitattributes"),
      ["*.custom binary", buildManagedLfsAttributes()[0]].join("\n"),
      "utf8",
    );

    const service = new EmbeddedGitService();
    await service.initRepository(dir);

    const attributes = await fs.readFile(path.join(dir, ".gitattributes"), "utf8");
    expect(attributes).toContain("*.custom binary");

    for (const line of buildManagedLfsAttributes()) {
      expect(attributes).toContain(line);
    }

    const occurrences = attributes.match(/\*\.pdf filter=lfs diff=lfs merge=lfs -text/g) ?? [];
    expect(occurrences).toHaveLength(1);
  });

  it("stores tracked document files as LFS pointers while text files stay regular Git blobs", async () => {
    const dir = await createTempRepositoryRoot();
    const service = new EmbeddedGitService();
    await service.initRepository(dir);

    await fs.writeFile(path.join(dir, "draft.docx"), "first binary draft", "utf8");
    await fs.writeFile(path.join(dir, "notes.txt"), "plain text notes", "utf8");

    const commitHash = await service.commitAll(
      dir,
      "Initial files",
      "EssaySaver",
      "essaysaver@example.com",
    );

    expect(commitHash).toBeTruthy();

    const docxBlob = await runGit(dir, ["show", "HEAD:draft.docx"]);
    const notesBlob = await runGit(dir, ["show", "HEAD:notes.txt"]);
    const lfsFiles = await runGit(dir, ["lfs", "ls-files"]);

    expect(docxBlob).toContain("version https://git-lfs.github.com/spec/v1");
    expect(notesBlob).toBe("plain text notes");
    expect(lfsFiles).toContain("draft.docx");
  });

  it("restores an older LFS-backed snapshot into the working tree with hydrated file contents", async () => {
    const dir = await createTempRepositoryRoot();
    const service = new EmbeddedGitService();
    await service.initRepository(dir);

    await fs.writeFile(path.join(dir, "essay.docx"), "first draft", "utf8");
    const firstCommit = await service.commitAll(
      dir,
      "Initial draft",
      "EssaySaver",
      "essaysaver@example.com",
    );

    await fs.writeFile(path.join(dir, "essay.docx"), "revised draft", "utf8");
    const secondCommit = await service.commitAll(
      dir,
      "Second draft",
      "EssaySaver",
      "essaysaver@example.com",
    );

    expect(firstCommit).toBeTruthy();
    expect(secondCommit).toBeTruthy();

    await service.restoreCommit(dir, firstCommit!);

    const restoredText = await fs.readFile(path.join(dir, "essay.docx"), "utf8");
    expect(restoredText).toBe("first draft");
    expect(restoredText).not.toContain("version https://git-lfs.github.com/spec/v1");
  });
});

async function createTempRepositoryRoot(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "essaysaver-vcs-"));
  tempDirs.push(dir);
  return dir;
}

async function runGit(dir: string, args: string[]): Promise<string> {
  const result = await execFileAsync("git", args, {
    cwd: dir,
    maxBuffer: 8 * 1024 * 1024,
  });
  return result.stdout.trim();
}
