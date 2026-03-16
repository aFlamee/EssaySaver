import type { ProjectPanelState } from "@essaysaver/ui-state";

import { SectionCard } from "../../../../components/composed/SectionCard";
import { Button } from "../../../../components/ui/Button";
import { useI18n } from "../../../../shared/i18n/useI18n";
import {
  formatProjectTimestamp,
  formatSyncState,
} from "../../../../shared/utils/project-formatters";

type ProjectOverviewCardProps = {
  busyAction: string | null;
  projectPanel: ProjectPanelState;
  onOpenProjectFolder: (projectId: string) => Promise<void>;
  onOpenProjectInSystemApp: (projectId: string) => Promise<void>;
};

export function ProjectOverviewCard({
  busyAction,
  projectPanel,
  onOpenProjectFolder,
  onOpenProjectInSystemApp,
}: ProjectOverviewCardProps) {
  const { locale, t } = useI18n();
  const { project } = projectPanel;

  return (
    <SectionCard
      title={t("projects.detailTitle")}
      actions={
        <div className="app-project-card-actions">
          <Button
            variant="secondary"
            disabled={busyAction !== null}
            onClick={() => void onOpenProjectInSystemApp(project.id)}
          >
            {t("common.open")}
          </Button>
          <Button
            variant="ghost"
            disabled={busyAction !== null}
            onClick={() => void onOpenProjectFolder(project.id)}
          >
            {t("projects.openFolder")}
          </Button>
        </div>
      }
    >
      <div className="app-project-card">
        <div className="app-project-stat-grid">
          <article className="app-project-stat">
            <span className="app-project-stat-label">{t("projects.statusLabel")}</span>
            <strong>{formatSyncState(locale, project.syncState)}</strong>
          </article>
          <article className="app-project-stat">
            <span className="app-project-stat-label">{t("projects.lastBackupLabel")}</span>
            <strong>{formatProjectTimestamp(locale, project.lastSnapshotAt)}</strong>
          </article>
        </div>

        <div className="app-project-path-block">
          <span className="app-project-stat-label">{t("projects.pathLabel")}</span>
          <p className="app-path-value" title={project.rootPath}>
            {project.rootPath}
          </p>
        </div>
      </div>
    </SectionCard>
  );
}
