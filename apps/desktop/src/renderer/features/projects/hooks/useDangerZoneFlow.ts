import { useCallback, useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

import type { AppState } from "@essaysaver/contracts";

import { deleteProject, resetProjectRepository } from "../actions";
import type { ExecuteAsyncAction } from "../../../shared/hooks/useAsyncAppAction";

type UseDangerZoneFlowOptions = {
  execute: ExecuteAsyncAction;
  projects: AppState["projects"];
  selectedProjectId: string | null;
  setAppState: Dispatch<SetStateAction<AppState>>;
  onProjectDeleted: (nextProjectId: string | null) => void;
};

export function useDangerZoneFlow({
  execute,
  projects,
  selectedProjectId,
  setAppState,
  onProjectDeleted,
}: UseDangerZoneFlowOptions) {
  const [deleteConfirmationName, setDeleteConfirmationName] = useState("");
  const [resetConfirmationName, setResetConfirmationName] = useState("");

  useEffect(() => {
    setDeleteConfirmationName("");
    setResetConfirmationName("");
  }, [selectedProjectId]);

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      const expectedProjectCount = projects.length;
      const nextState = await execute(`project:delete:${projectId}`, () =>
        deleteProject(projectId, deleteConfirmationName.trim()),
      );
      if (nextState) {
        setAppState(nextState);
        setDeleteConfirmationName("");
        setResetConfirmationName("");
        onProjectDeleted(
          nextState.projects.length < expectedProjectCount
            ? (nextState.projects[0]?.id ?? null)
            : null,
        );
      }
    },
    [deleteConfirmationName, execute, onProjectDeleted, projects.length, setAppState],
  );

  const handleResetProjectRepository = useCallback(
    async (projectId: string) => {
      const nextState = await execute(`project:reset:${projectId}`, () =>
        resetProjectRepository(projectId, resetConfirmationName.trim()),
      );
      if (nextState) {
        setAppState(nextState);
        setResetConfirmationName("");
      }
    },
    [execute, resetConfirmationName, setAppState],
  );

  return {
    deleteConfirmationName,
    handleDeleteProject,
    handleResetProjectRepository,
    resetConfirmationName,
    setDeleteConfirmationName,
    setResetConfirmationName,
  };
}
