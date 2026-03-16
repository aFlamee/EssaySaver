import type { AppState } from "@essaysaver/contracts";
import type { ProjectPanelState } from "@essaysaver/ui-state";

import { ProjectListItem } from "../../../components/composed/ProjectListItem";
import { SectionCard } from "../../../components/composed/SectionCard";
import { LogList } from "../../../shared/components/LogList";
import { RequirementsStatus } from "../../../shared/components/RequirementsStatus";
import { useI18n } from "../../../shared/i18n/useI18n";
import { formatProjectPreview } from "../../../shared/utils/project-formatters";
import "./projects.css";

type ProjectListViewProps = {
  busyAction: string | null;
  errors: string[];
  projectPanels: ProjectPanelState[];
  requirements: AppState["systemRequirements"];
  onOpenProject: (projectId: string) => void;
  onRefreshRequirements: () => Promise<void>;
};

export function ProjectListView({
  busyAction,
  errors,
  projectPanels,
  requirements,
  onOpenProject,
  onRefreshRequirements,
}: ProjectListViewProps) {
  const { locale, t } = useI18n();

  return (
    <section className="app-view-shell app-project-list-view">
      {!requirements.projectActionsEnabled ? (
        <RequirementsStatus
          requirements={requirements}
          busyAction={busyAction}
          onRefresh={onRefreshRequirements}
        />
      ) : null}

      {projectPanels.length === 0 ? (
        <SectionCard title={t("projects.listTitle")}>
          <p className="app-empty-copy">{t("projects.empty")}</p>
        </SectionCard>
      ) : (
        <div className="app-project-feed">
          {projectPanels.map((panel) => (
            <ProjectListItem
              key={panel.project.id}
              title={panel.project.name}
              description={formatProjectPreview(locale, panel)}
              disabled={busyAction !== null}
              onClick={() => onOpenProject(panel.project.id)}
            />
          ))}
        </div>
      )}

      {errors.length > 0 ? (
        <SectionCard title={t("projects.systemMessagesTitle")}>
          <LogList entries={errors} />
        </SectionCard>
      ) : null}
    </section>
  );
}
