import { Button } from "../../../../components/ui/Button";
import { Field } from "../../../../components/ui/Field";
import { useI18n } from "../../../../shared/i18n/useI18n";
import type { CreateMode } from "../../types";

type ProjectCreateNewPanelProps = {
  busyAction: string | null;
  newProjectName: string;
  projectActionsEnabled: boolean;
  onCreateProject: () => Promise<void>;
  onNewProjectNameChange: (value: string) => void;
  onSelectMode: (nextMode: CreateMode) => void;
};

export function ProjectCreateNewPanel({
  busyAction,
  newProjectName,
  projectActionsEnabled,
  onCreateProject,
  onNewProjectNameChange,
  onSelectMode,
}: ProjectCreateNewPanelProps) {
  const { t } = useI18n();

  return (
    <>
      <div className="app-create-surface-header">
        <div className="app-create-surface-copy">
          <h2 className="app-create-surface-title">{t("projects.createNewTitle")}</h2>
          <p className="app-create-surface-description">{t("projects.createNewDescription")}</p>
        </div>
        <Button
          variant="ghost"
          disabled={busyAction !== null}
          onClick={() => onSelectMode("choose")}
        >
          {t("common.back")}
        </Button>
      </div>

      <Field label={t("projects.nameLabel")}>
        <input
          autoFocus
          value={newProjectName}
          onChange={(event) => onNewProjectNameChange(event.target.value)}
          placeholder={t("projects.namePlaceholder")}
        />
      </Field>

      <div className="app-inline-actions">
        <Button
          variant="primary"
          disabled={!projectActionsEnabled || !newProjectName.trim() || busyAction !== null}
          onClick={() => void onCreateProject()}
        >
          {busyAction === "project:create" ? t("projects.creating") : t("projects.create")}
        </Button>
      </div>
    </>
  );
}
