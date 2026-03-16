import { autoUpdater } from "electron-updater";
import type { App } from "electron";

import type { DesktopUpdateActionResult, DesktopUpdateState } from "@essaysaver/contracts";

import {
  createInitialDesktopUpdateState,
  reduceDesktopUpdateStateOnCheckFailure,
  reduceDesktopUpdateStateOnCheckStart,
  reduceDesktopUpdateStateOnDownloadComplete,
  reduceDesktopUpdateStateOnDownloadFailure,
  reduceDesktopUpdateStateOnDownloadProgress,
  reduceDesktopUpdateStateOnDownloadStart,
  reduceDesktopUpdateStateOnInstallFailure,
  reduceDesktopUpdateStateOnNoUpdate,
  reduceDesktopUpdateStateOnUpdateAvailable,
} from "./update-machine";
import {
  compareReleaseVersions,
  resolveDesktopUpdateMode,
  resolvePreferredMacUpdateArch,
  selectMacReleaseAsset,
  type GitHubLatestRelease,
} from "./update-utils";

const AUTO_UPDATE_STARTUP_DELAY_MS = 2_500;
const AUTO_UPDATE_POLL_INTERVAL_MS = 4 * 60 * 60 * 1000;
const GITHUB_RELEASE_API_URL = "https://api.github.com/repos/aFlamee/EssaySaver/releases/latest";
const APP_USER_AGENT = "EssaySaver-Desktop-Updater";

type DesktopUpdaterDependencies = {
  app: App;
  isDevelopment: boolean;
  openExternalUrl: (url: string) => Promise<void>;
};

type Listener = (state: DesktopUpdateState) => void;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class DesktopUpdater {
  private readonly listeners = new Set<Listener>();
  private readonly stateMode;
  private updateCheckInFlight = false;
  private updateDownloadInFlight = false;
  private updateStartupTimer: ReturnType<typeof setTimeout> | null = null;
  private updatePollTimer: ReturnType<typeof setInterval> | null = null;
  private lastLoggedDownloadMilestone = -1;
  private state: DesktopUpdateState;

  constructor(private readonly dependencies: DesktopUpdaterDependencies) {
    this.stateMode = resolveDesktopUpdateMode({
      isDevelopment: dependencies.isDevelopment,
      isPackaged: dependencies.app.isPackaged,
      platform: process.platform,
    });
    this.state = createInitialDesktopUpdateState({
      currentVersion: dependencies.app.getVersion(),
      behavior: this.stateMode.behavior,
      enabled: this.stateMode.enabled,
      disabledReason: this.stateMode.disabledReason,
    });
  }

  start() {
    if (!this.state.enabled) {
      return;
    }

    if (this.state.behavior === "auto-install") {
      this.configureAutomaticUpdater();
    }

    this.scheduleAutomaticChecks();
  }

  dispose() {
    if (this.updateStartupTimer) {
      clearTimeout(this.updateStartupTimer);
      this.updateStartupTimer = null;
    }

    if (this.updatePollTimer) {
      clearInterval(this.updatePollTimer);
      this.updatePollTimer = null;
    }

    autoUpdater.removeAllListeners();
  }

  getState(): DesktopUpdateState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async checkForUpdates(reason = "manual"): Promise<DesktopUpdateState> {
    if (!this.state.enabled || this.updateCheckInFlight) {
      return this.state;
    }

    if (this.state.status === "downloading" || this.state.status === "downloaded") {
      console.info(
        `[desktop-updater] Skipping update check (${reason}) while status=${this.state.status}.`,
      );
      return this.state;
    }

    this.updateCheckInFlight = true;
    const checkedAt = new Date().toISOString();
    this.setState(reduceDesktopUpdateStateOnCheckStart(this.state, checkedAt));
    console.info(`[desktop-updater] Checking for updates (${reason})...`);

    try {
      if (this.state.behavior === "auto-install") {
        await autoUpdater.checkForUpdates();
      } else {
        await this.checkMacRelease();
      }
    } catch (error) {
      const message = getErrorMessage(error);
      this.setState(reduceDesktopUpdateStateOnCheckFailure(this.state, message, checkedAt));
      console.error(`[desktop-updater] Failed to check for updates: ${message}`);
    } finally {
      this.updateCheckInFlight = false;
    }

    return this.state;
  }

  async downloadUpdate(reason = "manual"): Promise<DesktopUpdateActionResult> {
    if (!this.state.enabled) {
      return {
        accepted: false,
        completed: false,
        state: this.state,
      };
    }

    if (this.state.behavior === "manual-download") {
      if (this.state.status !== "available" || this.state.downloadUrl === null) {
        return {
          accepted: false,
          completed: false,
          state: this.state,
        };
      }

      try {
        await this.dependencies.openExternalUrl(this.state.downloadUrl);
        return {
          accepted: true,
          completed: true,
          state: this.state,
        };
      } catch (error) {
        const message = getErrorMessage(error);
        this.setState(reduceDesktopUpdateStateOnDownloadFailure(this.state, message));
        return {
          accepted: true,
          completed: false,
          state: this.state,
        };
      }
    }

    if (this.updateDownloadInFlight || this.state.status !== "available") {
      return {
        accepted: false,
        completed: false,
        state: this.state,
      };
    }

    this.updateDownloadInFlight = true;
    this.setState(reduceDesktopUpdateStateOnDownloadStart(this.state));
    console.info(`[desktop-updater] Downloading update (${reason})...`);

    try {
      await autoUpdater.downloadUpdate();
      return {
        accepted: true,
        completed: true,
        state: this.state,
      };
    } catch (error) {
      const message = getErrorMessage(error);
      this.setState(reduceDesktopUpdateStateOnDownloadFailure(this.state, message));
      console.error(`[desktop-updater] Failed to download update: ${message}`);
      return {
        accepted: true,
        completed: false,
        state: this.state,
      };
    } finally {
      this.updateDownloadInFlight = false;
    }
  }

  async installUpdate(): Promise<DesktopUpdateActionResult> {
    if (
      !this.state.enabled ||
      this.state.behavior !== "auto-install" ||
      this.state.status !== "downloaded"
    ) {
      return {
        accepted: false,
        completed: false,
        state: this.state,
      };
    }

    try {
      autoUpdater.quitAndInstall();
      return {
        accepted: true,
        completed: true,
        state: this.state,
      };
    } catch (error) {
      const message = getErrorMessage(error);
      this.setState(reduceDesktopUpdateStateOnInstallFailure(this.state, message));
      console.error(`[desktop-updater] Failed to install update: ${message}`);
      return {
        accepted: true,
        completed: false,
        state: this.state,
      };
    }
  }

  private setState(nextState: DesktopUpdateState) {
    this.state = nextState;
    for (const listener of this.listeners) {
      listener(nextState);
    }
  }

  private scheduleAutomaticChecks() {
    this.updateStartupTimer = setTimeout(() => {
      this.updateStartupTimer = null;
      void this.checkForUpdates("startup");
    }, AUTO_UPDATE_STARTUP_DELAY_MS);
    this.updateStartupTimer.unref();

    this.updatePollTimer = setInterval(() => {
      void this.checkForUpdates("poll");
    }, AUTO_UPDATE_POLL_INTERVAL_MS);
    this.updatePollTimer.unref();
  }

  private configureAutomaticUpdater() {
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.allowPrerelease = false;
    autoUpdater.allowDowngrade = false;

    autoUpdater.on("checking-for-update", () => {
      console.info("[desktop-updater] Looking for updates...");
    });
    autoUpdater.on("update-available", (info) => {
      this.setState(
        reduceDesktopUpdateStateOnUpdateAvailable(this.state, {
          version: info.version,
          checkedAt: new Date().toISOString(),
        }),
      );
      this.lastLoggedDownloadMilestone = -1;
      console.info(`[desktop-updater] Update available: ${info.version}`);

      if (this.state.behavior === "auto-install") {
        void this.downloadUpdate("background");
      }
    });
    autoUpdater.on("update-not-available", () => {
      this.setState(reduceDesktopUpdateStateOnNoUpdate(this.state, new Date().toISOString()));
      this.lastLoggedDownloadMilestone = -1;
      console.info("[desktop-updater] No updates available.");
    });
    autoUpdater.on("error", (error) => {
      const message = getErrorMessage(error);
      if (!this.updateCheckInFlight && !this.updateDownloadInFlight) {
        this.setState(
          reduceDesktopUpdateStateOnCheckFailure(this.state, message, new Date().toISOString()),
        );
      }
      console.error(`[desktop-updater] Updater error: ${message}`);
    });
    autoUpdater.on("download-progress", (progress) => {
      const percent = Math.max(0, Math.min(100, progress.percent));
      const nextMilestone = Math.floor(percent / 10);
      if (nextMilestone > this.lastLoggedDownloadMilestone || percent === 100) {
        this.lastLoggedDownloadMilestone = nextMilestone;
        console.info(`[desktop-updater] Download progress: ${Math.floor(percent)}%`);
      }
      this.setState(reduceDesktopUpdateStateOnDownloadProgress(this.state, percent));
    });
    autoUpdater.on("update-downloaded", (info) => {
      this.setState(reduceDesktopUpdateStateOnDownloadComplete(this.state, info.version));
      console.info(`[desktop-updater] Update downloaded: ${info.version}`);
    });
  }

  private async checkMacRelease() {
    const response = await fetch(GITHUB_RELEASE_API_URL, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": APP_USER_AGENT,
      },
    });

    if (!response.ok) {
      throw new Error(`GitHub release lookup failed with ${response.status}.`);
    }

    const release = (await response.json()) as GitHubLatestRelease;
    const latestVersion = release.tag_name.replace(/^v/, "");
    const checkedAt = new Date().toISOString();

    if (
      release.prerelease ||
      compareReleaseVersions(latestVersion, this.state.currentVersion) <= 0
    ) {
      this.setState(reduceDesktopUpdateStateOnNoUpdate(this.state, checkedAt));
      console.info("[desktop-updater] No updates available.");
      return;
    }

    const preferredArch = resolvePreferredMacUpdateArch({
      processArch: process.arch,
      runningUnderArm64Translation: this.dependencies.app.runningUnderARM64Translation === true,
    });
    const asset = selectMacReleaseAsset({
      release,
      arch: preferredArch,
    });

    if (asset === null) {
      throw new Error(`Keine passende macOS-Datei für ${preferredArch} gefunden.`);
    }

    this.setState(
      reduceDesktopUpdateStateOnUpdateAvailable(this.state, {
        version: latestVersion,
        checkedAt,
        targetArch: preferredArch,
        downloadUrl: asset.browser_download_url,
        releaseUrl: release.html_url,
      }),
    );
    console.info(`[desktop-updater] Update available: ${latestVersion}`);
  }
}
