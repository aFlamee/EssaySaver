const githubApiBaseUrl = "https://api.github.com";
const githubDeviceCodeUrl = "https://github.com/login/device/code";
const githubAccessTokenUrl = "https://github.com/login/oauth/access_token";

export type GithubDeviceFlowHandle = {
  deviceCode: string;
  verificationUri: string;
  userCode: string;
  interval: number;
  expiresIn: number;
};

export type GithubProfile = {
  login: string;
};

export type GithubAuthResult = {
  accessToken: string;
  tokenType: string;
  scope: string;
  profile: GithubProfile;
};

type GithubRepo = {
  clone_url: string;
};

export class GitHubAuthClient {
  constructor(private readonly clientId: string) {}

  isConfigured(): boolean {
    return this.clientId.length > 0;
  }

  async beginDeviceFlow(): Promise<GithubDeviceFlowHandle> {
    if (!this.isConfigured()) {
      throw new Error("GitHub OAuth client ID is missing. Set ESSAYSAVER_GITHUB_CLIENT_ID.");
    }

    const response = await fetch(githubDeviceCodeUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: this.clientId,
        scope: "repo delete_repo read:user",
      }),
    });

    if (!response.ok) {
      throw new Error(
        `Could not start GitHub sign-in (${response.status}): ${await readGithubError(response)}`,
      );
    }

    const payload = (await response.json()) as {
      device_code: string;
      verification_uri: string;
      user_code: string;
      interval?: number;
      expires_in: number;
    };

    return {
      deviceCode: payload.device_code,
      verificationUri: payload.verification_uri,
      userCode: payload.user_code,
      interval: payload.interval ?? 5,
      expiresIn: payload.expires_in,
    };
  }

  async completeDeviceFlow(handle: GithubDeviceFlowHandle): Promise<GithubAuthResult> {
    if (!this.isConfigured()) {
      throw new Error("GitHub OAuth client ID is missing. Set ESSAYSAVER_GITHUB_CLIENT_ID.");
    }

    const deadline = Date.now() + handle.expiresIn * 1000;

    while (Date.now() < deadline) {
      const response = await fetch(githubAccessTokenUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          client_id: this.clientId,
          device_code: handle.deviceCode,
          grant_type: "urn:ietf:params:oauth:grant-type:device_code",
        }),
      });

      if (!response.ok) {
        throw new Error(
          `Could not finish GitHub sign-in (${response.status}): ${await readGithubError(response)}`,
        );
      }

      const payload = (await response.json()) as
        | { access_token: string; token_type: string; scope: string }
        | { error: string; error_description?: string; interval?: number };

      if ("access_token" in payload) {
        const profile = await this.fetchProfile(payload.access_token);
        return {
          accessToken: payload.access_token,
          tokenType: payload.token_type,
          scope: payload.scope,
          profile,
        };
      }

      if (payload.error === "authorization_pending") {
        await wait(payload.interval ?? handle.interval);
        continue;
      }

      if (payload.error === "slow_down") {
        await wait((payload.interval ?? handle.interval) + 5);
        continue;
      }

      throw new Error(payload.error_description ?? "GitHub sign-in failed.");
    }

    throw new Error("GitHub sign-in timed out.");
  }

  async createPrivateRepo(accessToken: string, repoName: string): Promise<string> {
    const response = await fetch(`${githubApiBaseUrl}/user/repos`, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${accessToken}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: repoName,
        private: true,
        auto_init: false,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Could not create GitHub repository (${response.status}): ${body}`);
    }

    const payload = (await response.json()) as GithubRepo;
    return payload.clone_url;
  }

  async deleteRepo(accessToken: string, target: string): Promise<void> {
    const { owner, repo } = parseGithubRepoTarget(target);
    const response = await fetch(`${githubApiBaseUrl}/repos/${owner}/${repo}`, {
      method: "DELETE",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${accessToken}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Could not delete GitHub repository (${response.status}): ${body}`);
    }
  }

  private async fetchProfile(accessToken: string): Promise<GithubProfile> {
    const response = await fetch(`${githubApiBaseUrl}/user`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${accessToken}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });

    if (!response.ok) {
      throw new Error(`Could not load GitHub profile (${response.status}).`);
    }

    return (await response.json()) as GithubProfile;
  }
}

async function readGithubError(response: Response): Promise<string> {
  const fallback = response.statusText || "GitHub request failed.";

  try {
    const payload = (await response.json()) as {
      error?: string;
      error_description?: string;
      message?: string;
    };

    return payload.error_description ?? payload.message ?? payload.error ?? fallback;
  } catch {
    return fallback;
  }
}

function wait(seconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, seconds * 1000);
  });
}

function parseGithubRepoTarget(target: string): { owner: string; repo: string } {
  const trimmedTarget = target.trim();
  const ownerRepoMatch = trimmedTarget.match(
    /^(?<owner>[A-Za-z0-9_.-]+)\/(?<repo>[A-Za-z0-9_.-]+?)(?:\.git)?$/,
  );

  if (ownerRepoMatch?.groups) {
    return {
      owner: ownerRepoMatch.groups.owner!,
      repo: stripGitSuffix(ownerRepoMatch.groups.repo!),
    };
  }

  const sshMatch = trimmedTarget.match(
    /^git@github\.com:(?<owner>[A-Za-z0-9_.-]+)\/(?<repo>[A-Za-z0-9_.-]+?)(?:\.git)?$/,
  );

  if (sshMatch?.groups) {
    return {
      owner: sshMatch.groups.owner!,
      repo: stripGitSuffix(sshMatch.groups.repo!),
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmedTarget);
  } catch {
    throw new Error("Unsupported GitHub repository target.");
  }

  if (parsedUrl.hostname !== "github.com") {
    throw new Error("Only github.com repositories are supported.");
  }

  const segments = parsedUrl.pathname
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (segments.length < 2) {
    throw new Error("GitHub repository target is missing owner or repository.");
  }

  return {
    owner: segments[0]!,
    repo: stripGitSuffix(segments[1]!),
  };
}

function stripGitSuffix(value: string): string {
  return value.replace(/\.git$/, "");
}
