import { Button } from "../../../../components/ui/Button";
import { Field } from "../../../../components/ui/Field";
import { useI18n } from "../../../../shared/i18n/useI18n";
import type { CreateMode } from "../../types";

type ProjectImportPanelProps = {
  busyAction: string | null;
  importProjectName: string;
  importSourcePath: string;
  projectActionsEnabled: boolean;
  selectedImportLabel: string;
  onImportProject: () => Promise<void>;
  onPickImportSource: () => Promise<void>;
  onSelectMode: (nextMode: CreateMode) => void;
  onSetImportProjectName: (value: string) => void;
};

export function ProjectImportPanel({
  busyAction,
  importProjectName,
  importSourcePath,
  projectActionsEnabled,
  selectedImportLabel,
  onImportProject,
  onPickImportSource,
  onSelectMode,
  onSetImportProjectName,
}: ProjectImportPanelProps) {
  const { t } = useI18n();

  return (
    <>
      <div className="app-create-surface-header">
        <div className="app-create-surface-copy">
          <h2 className="app-create-surface-title">{t("projects.createImportTitle")}</h2>
          <p className="app-create-surface-description">{t("projects.createImportDescription")}</p>
        </div>
        <Button
          variant="ghost"
          disabled={busyAction !== null}
          onClick={() => onSelectMode("choose")}
        >
          {t("common.back")}
        </Button>
      </div>

      <Field label={t("projects.folderLabel")}>
        <div className="app-picker-row">
          <Button
            variant="primary"
            disabled={!projectActionsEnabled || busyAction !== null}
            onClick={() => void onPickImportSource()}
          >
            {busyAction === "project:pick-import"
              ? t("common.loadingEllipsis")
              : t("common.select")}
          </Button>
          <div className="app-path-display" title={importSourcePath || selectedImportLabel}>
            {selectedImportLabel}
          </div>
        </div>
      </Field>

      <Field label={t("projects.nameLabel")}>
        <input
          value={importProjectName}
          onChange={(event) => onSetImportProjectName(event.target.value)}
          placeholder={t("projects.namePlaceholder")}
        />
      </Field>

      <div className="app-inline-actions">
        <Button
          variant="primary"
          disabled={
            !projectActionsEnabled ||
            !importSourcePath ||
            !importProjectName.trim() ||
            busyAction !== null
          }
          onClick={() => void onImportProject()}
        >
          {busyAction === "project:import" ? t("projects.importing") : t("projects.import")}
        </Button>
      </div>
    </>
  );
}
