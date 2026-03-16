import type { AppState } from "@essaysaver/contracts";

import { Button } from "../../components/ui/Button";
import { useI18n } from "../i18n/useI18n";

type RequirementsStatusProps = {
  requirements: AppState["systemRequirements"];
  busyAction: string | null;
  onInstallMissingTools?: (() => Promise<void>) | undefined;
  onRefresh: () => Promise<void>;
};

export function RequirementsStatus({
  requirements,
  busyAction,
  onInstallMissingTools,
  onRefresh,
}: RequirementsStatusProps) {
  const { t } = useI18n();
  const allReady = requirements.projectActionsEnabled;

  return (
    <div className="setup-status-block">
      <div className="setup-status-rows">
        <div className="setup-status-row">
          <span
            className={`setup-status-dot ${requirements.gitInstalled ? "setup-status-dot--ok" : "setup-status-dot--missing"}`}
          />
          <span className="setup-status-label">{t("requirements.core")}</span>
        </div>
        <div className="setup-status-row">
          <span
            className={`setup-status-dot ${requirements.gitLfsInstalled ? "setup-status-dot--ok" : "setup-status-dot--missing"}`}
          />
          <span className="setup-status-label">{t("requirements.fileHandling")}</span>
        </div>
      </div>

      <div className="setup-status-footer">
        <span
          className={`setup-status-summary ${allReady ? "setup-status-summary--ok" : "setup-status-summary--missing"}`}
        >
          {allReady ? t("requirements.ready") : t("requirements.missing")}
        </span>
        <div className="app-inline-actions">
          {!allReady && onInstallMissingTools ? (
            <Button
              variant="primary"
              disabled={busyAction !== null}
              onClick={() => void onInstallMissingTools()}
            >
              {busyAction === "requirements:install"
                ? t("requirements.installing")
                : t("requirements.install")}
            </Button>
          ) : null}
          <Button
            variant="secondary"
            disabled={busyAction !== null}
            onClick={() => void onRefresh()}
          >
            {busyAction === "requirements:refresh"
              ? t("requirements.refreshing")
              : t("requirements.refresh")}
          </Button>
        </div>
      </div>
    </div>
  );
}
