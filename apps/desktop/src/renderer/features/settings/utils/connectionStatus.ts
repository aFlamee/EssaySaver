import type { AppState, BeginGithubAuthResult } from "@essaysaver/contracts";

export type ConnectionStatus = {
  detail: string;
  label: string;
  tone: "ok" | "missing" | "warning" | "error";
};

export function getConnectionStatus(args: {
  appInfo: AppState["appInfo"];
  authSession: AppState["authSession"];
  authStatusError: string | null;
  pendingAuth: BeginGithubAuthResult | null;
  t: (key: string, params?: Record<string, string | number>) => string;
}): ConnectionStatus {
  const { appInfo, authSession, authStatusError, pendingAuth, t } = args;

  if (authStatusError) {
    return {
      label: t("settings.connectionStatusError"),
      detail: authStatusError,
      tone: "error",
    };
  }

  if (!appInfo.githubConfigured) {
    return {
      label: t("settings.connectionStatusNotConfigured"),
      detail: t("settings.connectionStatusNotConfiguredDetail"),
      tone: "warning",
    };
  }

  if (pendingAuth) {
    return {
      label: t("settings.connectionStatusPending"),
      detail: t("settings.connectionStatusPendingDetail"),
      tone: "warning",
    };
  }

  if (authSession) {
    return {
      label: t("settings.connectionStatusConnected"),
      detail: t("settings.connectionStatusConnectedDetail", {
        githubUser: authSession.githubUser,
      }),
      tone: "ok",
    };
  }

  return {
    label: t("settings.connectionStatusDisconnected"),
    detail: t("settings.connectionStatusDisconnectedDetail"),
    tone: "missing",
  };
}
