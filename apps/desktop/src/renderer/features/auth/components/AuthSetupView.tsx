import type { AppState, BeginGithubAuthResult } from "@essaysaver/contracts";

import { SectionCard } from "../../../components/composed/SectionCard";
import { Button } from "../../../components/ui/Button";
import { MessageBanner } from "../../../components/ui/MessageBanner";
import { LogList } from "../../../shared/components/LogList";
import { RequirementsStatus } from "../../../shared/components/RequirementsStatus";
import { useI18n } from "../../../shared/i18n/useI18n";
import { AuthVerificationCard } from "./AuthVerificationCard";
import "./auth.css";

type AuthSetupViewProps = {
  appInfo: AppState["appInfo"];
  busyAction: string | null;
  errors: string[];
  pendingAuth: BeginGithubAuthResult | null;
  requirements: AppState["systemRequirements"];
  onCompleteGithubAuth: () => void;
  onInstallMissingTools: () => Promise<void>;
  onOpenTransparency: () => void;
  onRefreshRequirements: () => Promise<void>;
  onStartGithubAuth: () => void;
};

export function AuthSetupView({
  appInfo,
  busyAction,
  errors,
  pendingAuth,
  requirements,
  onCompleteGithubAuth,
  onInstallMissingTools,
  onOpenTransparency,
  onRefreshRequirements,
  onStartGithubAuth,
}: AuthSetupViewProps) {
  const { t } = useI18n();
  const hasErrors = errors.length > 0;

  return (
    <section className="app-view-shell">
      <SectionCard title={t("auth.toolsTitle")}>
        <RequirementsStatus
          requirements={requirements}
          busyAction={busyAction}
          onInstallMissingTools={onInstallMissingTools}
          onRefresh={onRefreshRequirements}
        />
      </SectionCard>

      <SectionCard title={t("auth.connectTitle")}>
        <div className="app-transparency-note">
          <div className="app-transparency-note-copy">
            <strong>{t("auth.beforeConnectTitle")}</strong>
            <p>{t("auth.beforeConnectBody")}</p>
          </div>
          <Button variant="secondary" disabled={busyAction !== null} onClick={onOpenTransparency}>
            {t("app.transparencyTrigger")}
          </Button>
        </div>

        {!appInfo.githubConfigured ? (
          <MessageBanner tone="warning" title={t("auth.notConfiguredTitle")}>
            <p>{t("auth.notConfiguredBody")}</p>
          </MessageBanner>
        ) : (
          <div className="setup-connection-block">
            <div className="setup-connection-status">
              <span className="setup-status-dot setup-status-dot--missing" aria-hidden="true" />
              <span className="setup-connection-label">{t("auth.disconnected")}</span>
            </div>
            <Button variant="primary" disabled={busyAction !== null} onClick={onStartGithubAuth}>
              {busyAction === "auth:begin" ? t("auth.connecting") : t("auth.connect")}
            </Button>
          </div>
        )}

        {pendingAuth ? (
          <AuthVerificationCard
            busyAction={busyAction}
            pendingAuth={pendingAuth}
            onComplete={onCompleteGithubAuth}
          />
        ) : null}
      </SectionCard>

      {hasErrors ? (
        <SectionCard title={t("auth.systemMessagesTitle")}>
          <LogList entries={errors} />
        </SectionCard>
      ) : null}
    </section>
  );
}
