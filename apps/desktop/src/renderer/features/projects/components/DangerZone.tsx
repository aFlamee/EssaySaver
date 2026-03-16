import type { Project } from "@essaysaver/contracts";

import { DangerSectionCard } from "../../../components/composed/DangerSectionCard";
import { Button } from "../../../components/ui/Button";
import { Field } from "../../../components/ui/Field";
import { useI18n } from "../../../shared/i18n/useI18n";
import "./projects.css";

type DangerZoneProps = {
  busyAction: string | null;
  deleteConfirmationName: string;
  project: Project;
  projectActionsEnabled: boolean;
  resetConfirmationName: string;
  onDeleteConfirmationNameChange: (value: string) => void;
  onDeleteProject: (projectId: string) => Promise<void>;
  onResetConfirmationNameChange: (value: string) => void;
  onResetProjectRepository: (projectId: string) => Promise<void>;
};

export function DangerZone({
  busyAction,
  deleteConfirmationName,
  project,
  projectActionsEnabled,
  resetConfirmationName,
  onDeleteConfirmationNameChange,
  onDeleteProject,
  onResetConfirmationNameChange,
  onResetProjectRepository,
}: DangerZoneProps) {
  const { t } = useI18n();
  const deleteActionId = `project:delete:${project.id}`;
  const resetActionId = `project:reset:${project.id}`;
  const deleteConfirmed = deleteConfirmationName.trim() === project.name;
  const resetConfirmed = resetConfirmationName.trim() === project.name;

  return (
    <DangerSectionCard title={t("projects.dangerTitle")}>
      <div className="app-danger-list">
        <article className="app-danger-action">
          <div className="app-danger-copy">
            <strong>{t("projects.deleteTitle")}</strong>
            <p>{t("projects.deleteBody")}</p>
          </div>

          <Field label={t("projects.confirmProjectNameLabel")}>
            <input
              value={deleteConfirmationName}
              onChange={(event) => onDeleteConfirmationNameChange(event.target.value)}
              placeholder={project.name}
            />
          </Field>

          <div className="app-inline-actions">
            <Button
              variant="danger"
              disabled={!deleteConfirmed || busyAction !== null}
              onClick={() => void onDeleteProject(project.id)}
            >
              {busyAction === deleteActionId ? t("projects.deleting") : t("projects.deleteTitle")}
            </Button>
          </div>
        </article>

        <article className="app-danger-action">
          <div className="app-danger-copy">
            <strong>{t("projects.resetTitle")}</strong>
            <p>{t("projects.resetBody")}</p>
          </div>

          <Field label={t("projects.confirmProjectNameLabel")}>
            <input
              value={resetConfirmationName}
              onChange={(event) => onResetConfirmationNameChange(event.target.value)}
              placeholder={project.name}
            />
          </Field>

          <div className="app-inline-actions">
            <Button
              variant="danger"
              className="app-danger-button-secondary"
              disabled={!projectActionsEnabled || !resetConfirmed || busyAction !== null}
              onClick={() => void onResetProjectRepository(project.id)}
            >
              {busyAction === resetActionId ? t("projects.restarting") : t("projects.resetTitle")}
            </Button>
          </div>
        </article>
      </div>
    </DangerSectionCard>
  );
}
