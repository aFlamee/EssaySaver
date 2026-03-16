import { useCallback, useEffect, useMemo, useState } from "react";

import type { AppState } from "@essaysaver/contracts";

import { updateBackupPolicy } from "../actions";
import { persistBackupPolicy } from "../backupPolicyPersistence";
import { presetIntervals } from "../utils/constants";
import { getErrorMessage } from "../utils/getErrorMessage";
import { setPersistedState } from "../../../shared/state/appStore";

export function useAutomaticBackupSettings(
  backupPolicy: AppState["backupPolicy"],
  projects: AppState["projects"],
) {
  const [customInterval, setCustomInterval] = useState(String(backupPolicy.intervalMinutes));
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setCustomInterval(String(backupPolicy.intervalMinutes));
  }, [backupPolicy.intervalMinutes]);

  const persistNextPolicy = useCallback(
    async (nextPolicy: AppState["backupPolicy"], actionId: string) => {
      setSaveError(null);
      setPendingAction(actionId);

      try {
        await persistBackupPolicy({
          nextPolicy,
          previousPolicy: backupPolicy,
          savePolicy: updateBackupPolicy,
          setPersistedState,
        });
      } catch (error) {
        setSaveError(getErrorMessage(error));
      } finally {
        setPendingAction(null);
      }
    },
    [backupPolicy],
  );

  const applyCustomInterval = useCallback(
    async (value: string) => {
      if (value.length === 0) {
        return;
      }

      const nextMinutes = Number(value);
      if (Number.isNaN(nextMinutes) || nextMinutes < 1 || nextMinutes > 99) {
        return;
      }

      if (backupPolicy.autoSnapshotEnabled && nextMinutes === backupPolicy.intervalMinutes) {
        return;
      }

      await persistNextPolicy(
        {
          ...backupPolicy,
          autoSnapshotEnabled: true,
          intervalMinutes: nextMinutes,
        },
        "settings:auto-interval-custom",
      );
    },
    [backupPolicy, persistNextPolicy],
  );

  const handleCustomIntervalChange = useCallback((value: string) => {
    const nextValue = value.replace(/\D/g, "").slice(0, 2);
    setCustomInterval(nextValue);
  }, []);

  const handleToggleAutoSnapshots = useCallback(async () => {
    await persistNextPolicy(
      {
        ...backupPolicy,
        autoSnapshotEnabled: !backupPolicy.autoSnapshotEnabled,
      },
      "settings:auto-toggle",
    );
  }, [backupPolicy, persistNextPolicy]);

  const handleUpdateInterval = useCallback(
    async (minutes: number) => {
      if (minutes < 1 || minutes > 99) {
        return;
      }

      if (backupPolicy.autoSnapshotEnabled && backupPolicy.intervalMinutes === minutes) {
        return;
      }

      await persistNextPolicy(
        {
          ...backupPolicy,
          autoSnapshotEnabled: true,
          intervalMinutes: minutes,
        },
        `settings:auto-interval:${minutes}`,
      );
    },
    [backupPolicy, persistNextPolicy],
  );

  const handleSetAutoSnapshotAllProjects = useCallback(
    async (selected: boolean) => {
      await persistNextPolicy(
        {
          ...backupPolicy,
          projectScope: selected ? "all" : "selected",
          selectedProjectIds: [],
        },
        "settings:auto-projects-all",
      );
    },
    [backupPolicy, persistNextPolicy],
  );

  const handleSetAutoSnapshotProject = useCallback(
    async (projectId: string, selected: boolean) => {
      if (!projects.some((project) => project.id === projectId)) {
        return;
      }

      const currentSelectedProjectIds =
        backupPolicy.projectScope === "all"
          ? projects.map((project) => project.id)
          : backupPolicy.selectedProjectIds;
      const nextSelectedProjectIds = selected
        ? [...new Set([...currentSelectedProjectIds, projectId])]
        : currentSelectedProjectIds.filter((currentProjectId) => currentProjectId !== projectId);

      await persistNextPolicy(
        {
          ...backupPolicy,
          projectScope: "selected",
          selectedProjectIds: nextSelectedProjectIds,
        },
        `settings:auto-projects-item:${projectId}`,
      );
    },
    [backupPolicy, persistNextPolicy, projects],
  );

  const customIntervalInvalid =
    customInterval.length > 0 && (Number(customInterval) < 1 || Number(customInterval) > 99);
  const selectedProjectIds = useMemo(
    () =>
      new Set(
        backupPolicy.projectScope === "all"
          ? projects.map((project) => project.id)
          : backupPolicy.selectedProjectIds,
      ),
    [backupPolicy.projectScope, backupPolicy.selectedProjectIds, projects],
  );
  const allProjectsSelected =
    backupPolicy.projectScope === "all" ||
    (projects.length > 0 && projects.every((project) => selectedProjectIds.has(project.id)));

  return {
    allProjectsSelected,
    applyCustomInterval,
    backupBusy: pendingAction !== null,
    customInterval,
    customIntervalInvalid,
    handleCustomIntervalChange,
    handleSetAutoSnapshotAllProjects,
    handleSetAutoSnapshotProject,
    handleToggleAutoSnapshots,
    handleUpdateInterval,
    presetIntervals,
    saveError,
    selectedProjectIds,
  };
}
