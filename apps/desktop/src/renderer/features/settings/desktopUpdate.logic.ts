import type { DesktopUpdateState } from "@essaysaver/contracts";

export type DesktopUpdateButtonAction = "check" | "download" | "install" | "none";

export function resolveDesktopUpdateButtonAction(
  state: DesktopUpdateState,
): DesktopUpdateButtonAction {
  if (!state.enabled) {
    return "none";
  }

  if (state.status === "downloaded") {
    return state.behavior === "auto-install" ? "install" : "none";
  }

  if (state.status === "available") {
    return "download";
  }

  if (state.status === "downloading" || state.status === "checking") {
    return "none";
  }

  if (state.status === "error" && state.canRetry) {
    if (state.errorContext === "install" && state.downloadedVersion) {
      return "install";
    }

    if (state.availableVersion) {
      return "download";
    }
  }

  return "check";
}

export function shouldHighlightDesktopUpdateError(state: DesktopUpdateState): boolean {
  return (
    state.status === "error" &&
    state.message !== null &&
    (state.errorContext === "download" || state.errorContext === "install")
  );
}
