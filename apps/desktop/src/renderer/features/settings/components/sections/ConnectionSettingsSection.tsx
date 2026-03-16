import { useMemo } from "react";

import type { BeginGithubAuthResult } from "@essaysaver/contracts";

import { SectionCard } from "../../../../components/composed/SectionCard";
import { Button } from "../../../../components/ui/Button";
import { classNames } from "../../../../components/ui/classNames";
import { useI18n } from "../../../../shared/i18n/useI18n";
import { useRendererStore } from "../../../../shared/state/appStore";
import { AuthVerificationCard } from "../../../auth/components/AuthVerificationCard";
import { getConnectionStatus } from "../../utils/connectionStatus";

type ConnectionSettingsSectionProps = {
  authStatusError: string | null;
  busyAction: string | null;
  pendingAuth: BeginGithubAuthResult | null;
  onCompleteGithubAuth: () => void;
  onSignOut: () => void;
  onStartGithubAuth: () => void;
};

export function ConnectionSettingsSection({
  authStatusError,
  busyAction,
  pendingAuth,
  onCompleteGithubAuth,
  onSignOut,
  onStartGithubAuth,
}: ConnectionSettingsSectionProps) {
  const { t } = useI18n();
  const appInfo = useRendererStore((store) => store.persisted.appInfo);
  const authSession = useRendererStore((store) => store.persisted.authSession);
  const connectionStatus = useMemo(
    () =>
      getConnectionStatus({
        appInfo,
        authSession,
        authStatusError,
        pendingAuth,
        t,
      }),
    [appInfo, authSession, authStatusError, pendingAuth, t],
  );

  return (
    <SectionCard title={t("settings.connectionTitle")}>
      <div className="app-settings-stack">
        <div className="app-settings-status-card">
          <div className="app-settings-status-row">
            <span
              className={classNames(
                "setup-status-dot",
                connectionStatus.tone === "ok" && "setup-status-dot--ok",
                connectionStatus.tone === "missing" && "setup-status-dot--missing",
                connectionStatus.tone === "warning" && "setup-status-dot--warning",
                connectionStatus.tone === "error" && "setup-status-dot--error",
              )}
              aria-hidden="true"
            />
            <div className="app-settings-status-copy">
              <strong>{connectionStatus.label}</strong>
              <p>{connectionStatus.detail}</p>
            </div>
          </div>

          <div className="app-inline-actions">
            {appInfo.githubConfigured && !authSession ? (
              <Button variant="primary" disabled={busyAction !== null} onClick={onStartGithubAuth}>
                {busyAction === "auth:begin" ? t("auth.connecting") : t("auth.connect")}
              </Button>
            ) : null}

            {appInfo.githubConfigured && authSession ? (
              <>
                <Button
                  variant="secondary"
                  disabled={busyAction !== null}
                  onClick={onStartGithubAuth}
                >
                  {busyAction === "auth:begin" ? t("auth.connecting") : t("settings.reconnect")}
                </Button>
                <Button variant="ghost" disabled={busyAction !== null} onClick={onSignOut}>
                  {busyAction === "auth:signout"
                    ? t("settings.disconnecting")
                    : t("settings.disconnect")}
                </Button>
              </>
            ) : null}
          </div>
        </div>

        {pendingAuth ? (
          <AuthVerificationCard
            busyAction={busyAction}
            pendingAuth={pendingAuth}
            onComplete={onCompleteGithubAuth}
          />
        ) : null}
      </div>
    </SectionCard>
  );
}
