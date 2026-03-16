import { SectionCard } from "../../../../components/composed/SectionCard";
import { Button } from "../../../../components/ui/Button";
import { classNames } from "../../../../components/ui/classNames";
import { useI18n } from "../../../../shared/i18n/useI18n";
import { useRendererStore } from "../../../../shared/state/appStore";
import { useAutomaticBackupSettings } from "../../hooks/useAutomaticBackupSettings";
import { BackupProjectTable } from "../backups/BackupProjectTable";

export function AutomaticBackupSettingsSection() {
  const { t } = useI18n();
  const backupPolicy = useRendererStore((store) => store.persisted.backupPolicy);
  const projects = useRendererStore((store) => store.persisted.projects);
  const {
    allProjectsSelected,
    applyCustomInterval,
    backupBusy,
    customInterval,
    customIntervalInvalid,
    handleCustomIntervalChange,
    handleSetAutoSnapshotAllProjects,
    handleSetAutoSnapshotProject,
    handleToggleAutoSnapshots,
    handleUpdateInterval,
    presetIntervals,
    saveError,
    selectedProjectIds,
  } = useAutomaticBackupSettings(backupPolicy, projects);

  return (
    <SectionCard title={t("settings.backupsTitle")}>
      <p className="app-section-description">{t("settings.backupsDescription")}</p>

      <div className="app-snapshot-controls-row" aria-busy={backupBusy}>
        <Button
          variant={!backupPolicy.autoSnapshotEnabled ? "primary" : "secondary"}
          disabled={backupBusy}
          onClick={() => void handleToggleAutoSnapshots()}
        >
          {t("settings.backupsOff")}
        </Button>

        <div
          className={classNames(
            "app-snapshot-interval-group",
            backupPolicy.autoSnapshotEnabled &&
              !presetIntervals.includes(
                backupPolicy.intervalMinutes as (typeof presetIntervals)[number],
              ) &&
              "app-snapshot-interval-group--active",
          )}
        >
          <input
            className="app-snapshot-interval-input"
            inputMode="numeric"
            maxLength={2}
            pattern="[0-9]*"
            placeholder={t("settings.backupsIntervalPlaceholder")}
            disabled={backupBusy}
            value={customInterval}
            onChange={(event) => handleCustomIntervalChange(event.target.value)}
            onBlur={() => void applyCustomInterval(customInterval)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") {
                return;
              }

              event.preventDefault();
              void applyCustomInterval(customInterval);
            }}
          />
          <span className="app-snapshot-interval-suffix">
            {t("settings.backupsIntervalSuffix")}
          </span>
        </div>

        {presetIntervals.map((minutes) => (
          <Button
            key={minutes}
            variant={
              backupPolicy.autoSnapshotEnabled && backupPolicy.intervalMinutes === minutes
                ? "primary"
                : "secondary"
            }
            disabled={backupBusy}
            onClick={() => void handleUpdateInterval(minutes)}
          >
            {t("settings.backupsPresetInterval", { minutes })}
          </Button>
        ))}
      </div>

      {customIntervalInvalid ? (
        <p className="app-settings-input-hint">{t("settings.backupsIntervalInvalid")}</p>
      ) : null}

      {saveError ? (
        <p className="app-settings-input-hint" role="alert">
          {saveError}
        </p>
      ) : null}

      <BackupProjectTable
        allProjectsSelected={allProjectsSelected}
        backupBusy={backupBusy}
        projects={projects}
        selectedProjectIds={selectedProjectIds}
        onToggleAllProjects={handleSetAutoSnapshotAllProjects}
        onToggleProject={handleSetAutoSnapshotProject}
      />
    </SectionCard>
  );
}
