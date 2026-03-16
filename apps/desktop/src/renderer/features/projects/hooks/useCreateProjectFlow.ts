import { useCallback, useMemo, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

import type { AppState } from "@essaysaver/contracts";

import { createProject, importProject, pickImportSource } from "../actions";
import type { CreateMode } from "../types";
import { useI18n } from "../../../shared/i18n/useI18n";
import type { ExecuteAsyncAction } from "../../../shared/hooks/useAsyncAppAction";
import { getPathLabel, getProjectNameFromPath } from "../../../shared/utils/path-label";

type UseCreateProjectFlowOptions = {
  execute: ExecuteAsyncAction;
  projects: AppState["projects"];
  setAppState: Dispatch<SetStateAction<AppState>>;
  onProjectReady: (projectId: string | null) => void;
};

function getCreatedProjectId(previousProjects: AppState["projects"], nextState: AppState) {
  return (
    nextState.projects.find(
      (project) => !previousProjects.some((previousProject) => previousProject.id === project.id),
    )?.id ??
    nextState.projects.at(-1)?.id ??
    null
  );
}

export function useCreateProjectFlow({
  execute,
  projects,
  setAppState,
  onProjectReady,
}: UseCreateProjectFlowOptions) {
  const { t } = useI18n();
  const [createMode, setCreateMode] = useState<CreateMode>("choose");
  const [newProjectName, setNewProjectName] = useState("");
  const [importSourcePath, setImportSourcePath] = useState("");
  const [importProjectName, setImportProjectName] = useState("");

  const selectedImportLabel = useMemo(
    () => getPathLabel(importSourcePath, t("common.notAvailable")),
    [importSourcePath, t],
  );

  const chooseMode = useCallback((nextMode: CreateMode = "choose") => {
    setCreateMode(nextMode);
  }, []);

  const resetCreateFlow = useCallback(() => {
    setCreateMode("choose");
    setNewProjectName("");
    setImportSourcePath("");
    setImportProjectName("");
  }, []);

  const handlePickImportSource = useCallback(async () => {
    const pickedPath = await execute("project:pick-import", pickImportSource);
    if (pickedPath) {
      setImportSourcePath(pickedPath);
      setImportProjectName((current) => current || getProjectNameFromPath(pickedPath));
    }
  }, [execute]);

  const handleCreateProject = useCallback(async () => {
    const previousProjects = projects;
    const nextState = await execute("project:create", () => createProject(newProjectName.trim()));
    if (nextState) {
      setAppState(nextState);
      setNewProjectName("");
      setCreateMode("choose");
      onProjectReady(getCreatedProjectId(previousProjects, nextState));
    }
  }, [execute, newProjectName, onProjectReady, projects, setAppState]);

  const handleImportProject = useCallback(async () => {
    const previousProjects = projects;
    const nextState = await execute("project:import", () =>
      importProject(importProjectName.trim(), importSourcePath),
    );
    if (nextState) {
      setAppState(nextState);
      setImportSourcePath("");
      setImportProjectName("");
      setCreateMode("choose");
      onProjectReady(getCreatedProjectId(previousProjects, nextState));
    }
  }, [execute, importProjectName, importSourcePath, onProjectReady, projects, setAppState]);

  return {
    createMode,
    handleCreateProject,
    handleImportProject,
    handlePickImportSource,
    importProjectName,
    importSourcePath,
    newProjectName,
    resetCreateFlow,
    selectedImportLabel,
    setCreateMode: chooseMode,
    setImportProjectName,
    setNewProjectName,
  };
}
