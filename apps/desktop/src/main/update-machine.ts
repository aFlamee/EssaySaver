import type {
  DesktopUpdateBehavior,
  DesktopUpdateState,
  DesktopUpdateTargetArch,
} from "@essaysaver/contracts";

type InitialDesktopUpdateStateInput = {
  currentVersion: string;
  behavior: DesktopUpdateBehavior;
  enabled: boolean;
  disabledReason: string | null;
};

type AvailableUpdateInput = {
  version: string;
  checkedAt: string;
  targetArch?: DesktopUpdateTargetArch | null;
  downloadUrl?: string | null;
  releaseUrl?: string | null;
};

export function createInitialDesktopUpdateState(
  input: InitialDesktopUpdateStateInput,
): DesktopUpdateState {
  return {
    enabled: input.enabled,
    disabledReason: input.disabledReason,
    behavior: input.behavior,
    status: input.enabled ? "idle" : "disabled",
    currentVersion: input.currentVersion,
    availableVersion: null,
    downloadedVersion: null,
    downloadPercent: null,
    checkedAt: null,
    message: null,
    errorContext: null,
    canRetry: false,
    targetArch: null,
    downloadUrl: null,
    releaseUrl: null,
  };
}

export function reduceDesktopUpdateStateOnCheckStart(
  state: DesktopUpdateState,
  checkedAt: string,
): DesktopUpdateState {
  return {
    ...state,
    status: "checking",
    checkedAt,
    message: null,
    errorContext: null,
    canRetry: false,
  };
}

export function reduceDesktopUpdateStateOnCheckFailure(
  state: DesktopUpdateState,
  message: string,
  checkedAt: string,
): DesktopUpdateState {
  return {
    ...state,
    status: "error",
    checkedAt,
    message,
    errorContext: "check",
    canRetry: true,
    downloadPercent: null,
  };
}

export function reduceDesktopUpdateStateOnNoUpdate(
  state: DesktopUpdateState,
  checkedAt: string,
): DesktopUpdateState {
  return {
    ...state,
    status: "up-to-date",
    checkedAt,
    availableVersion: null,
    downloadedVersion: null,
    downloadPercent: null,
    message: null,
    errorContext: null,
    canRetry: false,
    targetArch: null,
    downloadUrl: null,
    releaseUrl: null,
  };
}

export function reduceDesktopUpdateStateOnUpdateAvailable(
  state: DesktopUpdateState,
  input: AvailableUpdateInput,
): DesktopUpdateState {
  return {
    ...state,
    status: "available",
    checkedAt: input.checkedAt,
    availableVersion: input.version,
    downloadedVersion: null,
    downloadPercent: null,
    message: null,
    errorContext: null,
    canRetry: false,
    targetArch: input.targetArch ?? null,
    downloadUrl: input.downloadUrl ?? null,
    releaseUrl: input.releaseUrl ?? null,
  };
}

export function reduceDesktopUpdateStateOnDownloadStart(
  state: DesktopUpdateState,
): DesktopUpdateState {
  return {
    ...state,
    status: "downloading",
    downloadPercent: 0,
    message: null,
    errorContext: null,
    canRetry: false,
  };
}

export function reduceDesktopUpdateStateOnDownloadProgress(
  state: DesktopUpdateState,
  percent: number,
): DesktopUpdateState {
  return {
    ...state,
    status: "downloading",
    downloadPercent: percent,
    message: null,
    errorContext: null,
    canRetry: false,
  };
}

export function reduceDesktopUpdateStateOnDownloadFailure(
  state: DesktopUpdateState,
  message: string,
): DesktopUpdateState {
  return {
    ...state,
    status: state.availableVersion ? "available" : "error",
    message,
    downloadPercent: null,
    errorContext: "download",
    canRetry: state.availableVersion !== null,
  };
}

export function reduceDesktopUpdateStateOnDownloadComplete(
  state: DesktopUpdateState,
  version: string,
): DesktopUpdateState {
  return {
    ...state,
    status: "downloaded",
    availableVersion: version,
    downloadedVersion: version,
    downloadPercent: 100,
    message: null,
    errorContext: null,
    canRetry: true,
  };
}

export function reduceDesktopUpdateStateOnInstallFailure(
  state: DesktopUpdateState,
  message: string,
): DesktopUpdateState {
  return {
    ...state,
    status: "downloaded",
    message,
    errorContext: "install",
    canRetry: true,
  };
}
