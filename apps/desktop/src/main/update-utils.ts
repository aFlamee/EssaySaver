import type { DesktopUpdateBehavior, DesktopUpdateTargetArch } from "@essaysaver/contracts";

const releaseVersionPattern = /^v?(?<main>\d+(?:\.\d+){2})(?:-(?<prerelease>[0-9A-Za-z.-]+))?$/;

export type GitHubReleaseAsset = {
  name: string;
  browser_download_url: string;
};

export type GitHubLatestRelease = {
  tag_name: string;
  html_url: string;
  prerelease: boolean;
  assets: GitHubReleaseAsset[];
};

export function resolveDesktopUpdateMode(args: {
  isDevelopment: boolean;
  isPackaged: boolean;
  platform: NodeJS.Platform;
}): {
  enabled: boolean;
  behavior: DesktopUpdateBehavior;
  disabledReason: string | null;
} {
  if (args.isDevelopment || !args.isPackaged) {
    return {
      enabled: false,
      behavior: "auto-install",
      disabledReason: "Updates sind nur in einer veröffentlichten App verfügbar.",
    };
  }

  if (args.platform === "win32") {
    return {
      enabled: true,
      behavior: "auto-install",
      disabledReason: null,
    };
  }

  if (args.platform === "darwin") {
    return {
      enabled: true,
      behavior: "auto-install",
      disabledReason: null,
    };
  }

  return {
    enabled: false,
    behavior: "auto-install",
    disabledReason: "Updates sind auf diesem System noch nicht eingerichtet.",
  };
}

type ParsedVersion = {
  main: number[];
  prerelease: string[];
};

function parseVersion(input: string): ParsedVersion | null {
  const match = input.trim().match(releaseVersionPattern);
  if (!match?.groups?.main) {
    return null;
  }

  return {
    main: match.groups.main.split(".").map(Number),
    prerelease: match.groups.prerelease?.split(".").filter(Boolean) ?? [],
  };
}

function comparePrereleaseIdentifier(left: string, right: string): number {
  const leftNumeric = /^\d+$/.test(left);
  const rightNumeric = /^\d+$/.test(right);

  if (leftNumeric && rightNumeric) {
    return Number(left) - Number(right);
  }

  if (leftNumeric) {
    return -1;
  }

  if (rightNumeric) {
    return 1;
  }

  return left.localeCompare(right);
}

export function compareReleaseVersions(left: string, right: string): number {
  const parsedLeft = parseVersion(left);
  const parsedRight = parseVersion(right);

  if (!parsedLeft || !parsedRight) {
    return left.localeCompare(right);
  }

  const segmentLength = Math.max(parsedLeft.main.length, parsedRight.main.length);
  for (let index = 0; index < segmentLength; index += 1) {
    const leftValue = parsedLeft.main[index] ?? 0;
    const rightValue = parsedRight.main[index] ?? 0;
    if (leftValue !== rightValue) {
      return leftValue - rightValue;
    }
  }

  if (parsedLeft.prerelease.length === 0 && parsedRight.prerelease.length === 0) {
    return 0;
  }
  if (parsedLeft.prerelease.length === 0) {
    return 1;
  }
  if (parsedRight.prerelease.length === 0) {
    return -1;
  }

  const prereleaseLength = Math.max(parsedLeft.prerelease.length, parsedRight.prerelease.length);
  for (let index = 0; index < prereleaseLength; index += 1) {
    const leftValue = parsedLeft.prerelease[index];
    const rightValue = parsedRight.prerelease[index];

    if (leftValue === undefined) {
      return -1;
    }
    if (rightValue === undefined) {
      return 1;
    }

    const comparison = comparePrereleaseIdentifier(leftValue, rightValue);
    if (comparison !== 0) {
      return comparison;
    }
  }

  return 0;
}

export function resolvePreferredMacUpdateArch(args: {
  processArch: NodeJS.Architecture;
  runningUnderArm64Translation: boolean;
}): DesktopUpdateTargetArch {
  if (args.runningUnderArm64Translation || args.processArch === "arm64") {
    return "arm64";
  }

  return "x64";
}

export function selectMacReleaseAsset(args: {
  release: GitHubLatestRelease;
  arch: DesktopUpdateTargetArch;
}): GitHubReleaseAsset | null {
  const suffix = `-mac-${args.arch}.dmg`;
  return args.release.assets.find((asset) => asset.name.endsWith(suffix)) ?? null;
}
