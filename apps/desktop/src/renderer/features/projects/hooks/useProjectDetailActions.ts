import { useCallback, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

import type { AppState } from "@essaysaver/contracts";

import {
  createSnapshot,
  openProjectFolder,
  openProjectInSystemApp,
  restoreSnapshot,
} from "../actions";
import { useI18n } from "../../../shared/i18n/useI18n";
import type { ExecuteAsyncAction } from "../../../shared/hooks/useAsyncAppAction";

type UseProjectDetailActionsOptions = {
  execute: ExecuteAsyncAction;
  reportError: (message: string) => void;
  setAppState: Dispatch<SetStateAction<AppState>>;
};

export function useProjectDetailActions({
  execute,
  reportError,
  setAppState,
}: UseProjectDetailActionsOptions) {
  const { t } = useI18n();
  const [manualMessages, setManualMessages] = useState<Record<string, string>>({});

  const updateManualMessage = useCallback((projectId: string, value: string) => {
    setManualMessages((current) => ({
      ...current,
      [projectId]: value,
    }));
  }, []);

  const handleCreateSnapshot = useCallback(
    async (projectId: string) => {
      const message = manualMessages[projectId]?.trim();
      if (!message) {
        reportError(t("projects.manualMessageRequired"));
        return;
      }

      const nextState = await execute(`snapshot:${projectId}`, () =>
        createSnapshot(projectId, message),
      );
      if (nextState) {
        setAppState(nextState);
        setManualMessages((current) => ({
          ...current,
          [projectId]: "",
        }));
      }
    },
    [execute, manualMessages, reportError, setAppState, t],
  );

  const handleRestoreSnapshot = useCallback(
    async (projectId: string, snapshotId: string) => {
      const nextState = await execute(`restore:${snapshotId}`, () =>
        restoreSnapshot(projectId, snapshotId),
      );
      if (nextState) {
        setAppState(nextState);
      }
    },
    [execute, setAppState],
  );

  const handleOpenProjectFolder = useCallback(
    async (projectId: string) => {
      await execute(`folder:${projectId}`, () => openProjectFolder(projectId));
    },
    [execute],
  );

  const handleOpenProjectInSystemApp = useCallback(
    async (projectId: string) => {
      await execute(`open:${projectId}`, () => openProjectInSystemApp(projectId));
    },
    [execute],
  );

  return {
    handleCreateSnapshot,
    handleOpenProjectFolder,
    handleOpenProjectInSystemApp,
    handleRestoreSnapshot,
    manualMessages,
    updateManualMessage,
  };
}
