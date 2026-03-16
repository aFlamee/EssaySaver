import { useEffect, useRef, useState } from "react";

import { useI18n } from "../../../shared/i18n/useI18n";
import { ProjectCreateChoosePanel } from "./create/ProjectCreateChoosePanel";
import { ProjectCreateNewPanel } from "./create/ProjectCreateNewPanel";
import { ProjectImportPanel } from "./create/ProjectImportPanel";
import type { CreateMode } from "../types";
import "./projects.css";

type ProjectCreateSurfaceProps = {
  busyAction: string | null;
  createMode: CreateMode;
  importProjectName: string;
  importSourcePath: string;
  newProjectName: string;
  projectActionsEnabled: boolean;
  selectedImportLabel: string;
  onClose: () => void;
  onCreateProject: () => Promise<void>;
  onImportProject: () => Promise<void>;
  onNewProjectNameChange: (value: string) => void;
  onPickImportSource: () => Promise<void>;
  onSelectMode: (nextMode: CreateMode) => void;
  onSetImportProjectName: (value: string) => void;
};

export function ProjectCreateSurface({
  busyAction,
  createMode,
  importProjectName,
  importSourcePath,
  newProjectName,
  projectActionsEnabled,
  selectedImportLabel,
  onClose,
  onCreateProject,
  onImportProject,
  onNewProjectNameChange,
  onPickImportSource,
  onSelectMode,
  onSetImportProjectName,
}: ProjectCreateSurfaceProps) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [panelHeight, setPanelHeight] = useState<number | null>(null);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) {
      return;
    }

    const updatePanelHeight = () => {
      setPanelHeight(Math.ceil(panel.getBoundingClientRect().height));
    };

    updatePanelHeight();

    const observer = new ResizeObserver(() => {
      updatePanelHeight();
    });

    observer.observe(panel);

    return () => {
      observer.disconnect();
    };
  }, [createMode]);

  const shellStyle = panelHeight ? { height: `${panelHeight}px` } : undefined;

  return (
    <div className="app-create-surface-popover">
      <section
        id="project-create-surface"
        aria-label={t("projects.createDialogLabel")}
        className="app-create-surface-shell"
        data-mode={createMode}
        role="dialog"
        style={shellStyle}
      >
        <div
          className="app-create-surface-panel"
          data-mode={createMode}
          key={createMode}
          ref={panelRef}
        >
          {createMode === "choose" ? (
            <ProjectCreateChoosePanel
              busyAction={busyAction}
              projectActionsEnabled={projectActionsEnabled}
              onClose={onClose}
              onSelectMode={onSelectMode}
            />
          ) : createMode === "new" ? (
            <ProjectCreateNewPanel
              busyAction={busyAction}
              newProjectName={newProjectName}
              projectActionsEnabled={projectActionsEnabled}
              onCreateProject={onCreateProject}
              onNewProjectNameChange={onNewProjectNameChange}
              onSelectMode={onSelectMode}
            />
          ) : (
            <ProjectImportPanel
              busyAction={busyAction}
              importProjectName={importProjectName}
              importSourcePath={importSourcePath}
              projectActionsEnabled={projectActionsEnabled}
              selectedImportLabel={selectedImportLabel}
              onImportProject={onImportProject}
              onPickImportSource={onPickImportSource}
              onSelectMode={onSelectMode}
              onSetImportProjectName={onSetImportProjectName}
            />
          )}
        </div>
      </section>
    </div>
  );
}
