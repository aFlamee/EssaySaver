import type { AppState, Snapshot } from "@essaysaver/contracts";
import type { ProjectPanelState } from "@essaysaver/ui-state";

import { SectionCard } from "../../../components/composed/SectionCard";
import { RequirementsStatus } from "../../../shared/components/RequirementsStatus";
import { useI18n } from "../../../shared/i18n/useI18n";
import { ManualBackupCard } from "./detail/ManualBackupCard";
import { ProjectMessagesCard } from "./detail/ProjectMessagesCard";
import { ProjectOverviewCard } from "./detail/ProjectOverviewCard";
import { DangerZone } from "./DangerZone";
import { SnapshotTimeline } from "./SnapshotTimeline";
import "./projects.css";

type ProjectDetailViewProps = {
  busyAction: string | null;
  dangerZone: {
    deleteConfirmationName: string;
    resetConfirmationName: string;
    onDeleteConfirmationNameChange: (value: string) => void;
    onDeleteProject: (projectId: string) => Promise<void>;
    onResetConfirmationNameChange: (value: string) => void;
    onResetProjectRepository: (projectId: string) => Promise<void>;
  };
  errors: string[];
  manualMessage: string;
  projectActionsEnabled: boolean;
  snapshots: Snapshot[];
  selectedProjectPanel: ProjectPanelState;
  requirements: AppState["systemRequirements"];
  onCreateSnapshot: (projectId: string) => Promise<void>;
  onManualMessageChange: (projectId: string, value: string) => void;
  onOpenProjectFolder: (projectId: string) => Promise<void>;
  onOpenProjectInSystemApp: (projectId: string) => Promise<void>;
  onRefreshRequirements: () => Promise<void>;
  onRestoreSnapshot: (projectId: string, snapshotId: string) => Promise<void>;
};

export function ProjectDetailView({
  busyAction,
  dangerZone,
  errors,
  manualMessage,
  projectActionsEnabled,
  requirements,
  snapshots,
  selectedProjectPanel,
  onCreateSnapshot,
  onManualMessageChange,
  onOpenProjectFolder,
  onOpenProjectInSystemApp,
  onRefreshRequirements,
  onRestoreSnapshot,
}: ProjectDetailViewProps) {
  const { t } = useI18n();
  const { project } = selectedProjectPanel;

  return (
    <section className="app-view-shell">
      {!projectActionsEnabled ? (
        <RequirementsStatus
          requirements={requirements}
          busyAction={busyAction}
          onRefresh={onRefreshRequirements}
        />
      ) : null}

      <ProjectOverviewCard
        busyAction={busyAction}
        projectPanel={selectedProjectPanel}
        onOpenProjectFolder={onOpenProjectFolder}
        onOpenProjectInSystemApp={onOpenProjectInSystemApp}
      />

      <ManualBackupCard
        busyAction={busyAction}
        manualMessage={manualMessage}
        projectActionsEnabled={projectActionsEnabled}
        projectId={project.id}
        onCreateSnapshot={onCreateSnapshot}
        onManualMessageChange={onManualMessageChange}
      />

      <SectionCard title={t("projects.backupsTitle")}>
        <SnapshotTimeline
          busyAction={busyAction}
          project={project}
          projectActionsEnabled={projectActionsEnabled}
          snapshots={snapshots}
          onRestore={onRestoreSnapshot}
        />
      </SectionCard>

      <ProjectMessagesCard errors={errors} />

      <DangerZone
        busyAction={busyAction}
        deleteConfirmationName={dangerZone.deleteConfirmationName}
        project={project}
        projectActionsEnabled={projectActionsEnabled}
        resetConfirmationName={dangerZone.resetConfirmationName}
        onDeleteConfirmationNameChange={dangerZone.onDeleteConfirmationNameChange}
        onDeleteProject={dangerZone.onDeleteProject}
        onResetConfirmationNameChange={dangerZone.onResetConfirmationNameChange}
        onResetProjectRepository={dangerZone.onResetProjectRepository}
      />
    </section>
  );
}
