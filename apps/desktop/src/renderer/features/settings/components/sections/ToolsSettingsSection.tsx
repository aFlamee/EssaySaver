import { Button } from "../../../../components/ui/Button";
import { SectionCard } from "../../../../components/composed/SectionCard";
import { RequirementsStatus } from "../../../../shared/components/RequirementsStatus";
import { useI18n } from "../../../../shared/i18n/useI18n";
import { useRendererStore } from "../../../../shared/state/appStore";
import { useLogFileActions } from "../../hooks/useLogFileActions";

type ToolsSettingsSectionProps = {
  busyAction: string | null;
  onInstallMissingTools: () => Promise<void>;
  onRefreshRequirements: () => Promise<void>;
};

export function ToolsSettingsSection({
  busyAction,
  onInstallMissingTools,
  onRefreshRequirements,
}: ToolsSettingsSectionProps) {
  const { t } = useI18n();
  const appInfo = useRendererStore((store) => store.persisted.appInfo);
  const requirements = useRendererStore((store) => store.persisted.systemRequirements);
  const {
    busyAction: logBusyAction,
    handleOpenLogFile,
    handleOpenLogFolder,
    logActionError,
  } = useLogFileActions();

  return (
    <SectionCard
      title={t("settings.toolsTitle")}
      actions={<span className="app-settings-version-badge">v{appInfo.version}</span>}
    >
      <div className="app-settings-stack">
        <RequirementsStatus
          requirements={requirements}
          busyAction={busyAction}
          onInstallMissingTools={onInstallMissingTools}
          onRefresh={onRefreshRequirements}
        />

        <article className="app-settings-status-card">
          <div className="app-settings-status-copy">
            <strong>{t("settings.logsTitle")}</strong>
            <p>{t("settings.logsBody")}</p>
          </div>

          <div className="app-inline-actions">
            <Button
              variant="secondary"
              disabled={logBusyAction !== null}
              onClick={() => void handleOpenLogFile()}
            >
              {logBusyAction === "file"
                ? t("settings.logsOpeningFile")
                : t("settings.logsOpenFile")}
            </Button>
            <Button
              variant="ghost"
              disabled={logBusyAction !== null}
              onClick={() => void handleOpenLogFolder()}
            >
              {logBusyAction === "folder"
                ? t("settings.logsOpeningFolder")
                : t("settings.logsOpenFolder")}
            </Button>
          </div>

          {logActionError ? (
            <p className="app-settings-input-hint" role="alert">
              {logActionError}
            </p>
          ) : null}
        </article>
      </div>
    </SectionCard>
  );
}
