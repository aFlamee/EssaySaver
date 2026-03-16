import { useCallback, useEffect, useMemo, useState } from "react";

import type { AppLocale, AppState, Snapshot } from "@essaysaver/contracts";
import { getApplicationResetConfirmationText } from "@essaysaver/contracts";
import { buildProjectPanels } from "@essaysaver/ui-state";

import { useAuthFlow } from "../features/auth/hooks/useAuthFlow";
import { listProjectSnapshots } from "../features/projects/actions";
import { useCreateProjectFlow } from "../features/projects/hooks/useCreateProjectFlow";
import { useDangerZoneFlow } from "../features/projects/hooks/useDangerZoneFlow";
import { useProjectDetailActions } from "../features/projects/hooks/useProjectDetailActions";
import type { CreateMode } from "../features/projects/types";
import {
  factoryReset,
  getDesktopUpdateState as fetchDesktopUpdateState,
  resetApplicationData,
} from "../features/settings/actions";
import {
  getBootstrapState,
  installMissingTools,
  refreshSystemRequirements,
} from "../shared/actions/system";
import { useAsyncAppAction } from "../shared/hooks/useAsyncAppAction";
import { applyThemeToStyleTarget } from "../shared/theme/applyTheme";
import {
  replaceDesktopUpdateState,
  replacePersistedState,
  setPersistedState,
} from "../shared/state/appStore";
import {
  resolveSelectedProjectId,
  resolveSettingsReturnView,
  resolveTransparencyReturnView,
  type AppView,
  type SettingsReturnView,
  type TransparencyReturnView,
} from "./appViewState";

type UseAppControllerArgs = {
  authSession: AppState["authSession"];
  locale: AppLocale;
  projects: AppState["projects"];
  recentSnapshots: AppState["recentSnapshots"];
  systemRequirements: AppState["systemRequirements"];
  themeSettings: AppState["themeSettings"];
};

export function useAppController({
  authSession,
  locale,
  projects,
  recentSnapshots,
  systemRequirements,
  themeSettings,
}: UseAppControllerArgs) {
  const [detailSnapshotsByProjectId, setDetailSnapshotsByProjectId] = useState<
    Record<string, Snapshot[]>
  >({});
  const [hasLoadedBootstrapState, setHasLoadedBootstrapState] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<AppView>("list");
  const [isCreateSurfaceOpen, setIsCreateSurfaceOpen] = useState(false);
  const [lastAuthenticatedView, setLastAuthenticatedView] = useState<SettingsReturnView>("list");
  const [lastTransparencyView, setLastTransparencyView] = useState<TransparencyReturnView>("auth");
  const { busyAction, clearError, error, execute, reportError } = useAsyncAppAction();

  const projectPanels = useMemo(
    () =>
      buildProjectPanels({
        projects,
        recentSnapshots,
      }),
    [projects, recentSnapshots],
  );
  const selectedProjectPanel =
    projectPanels.find((panel) => panel.project.id === selectedProjectId) ?? null;
  const selectedProjectDetailId = selectedProjectPanel?.project.id ?? null;
  const selectedProjectLastSnapshotAt = selectedProjectPanel?.project.lastSnapshotAt ?? null;
  const selectedProjectSnapshots =
    selectedProjectPanel === null
      ? []
      : (detailSnapshotsByProjectId[selectedProjectDetailId as string] ??
        selectedProjectPanel.snapshots);
  const projectActionsEnabled = systemRequirements.projectActionsEnabled;

  const authFlow = useAuthFlow({
    execute,
    setAppState: setPersistedState,
  });
  const {
    authStatusError,
    clearAuthStatusError,
    clearPendingAuth,
    finishGithubAuth,
    handleSignOut,
    pendingAuth,
    startGithubAuth,
  } = authFlow;

  const createProjectFlow = useCreateProjectFlow({
    execute,
    projects,
    setAppState: setPersistedState,
    onProjectReady: (projectId) => {
      setIsCreateSurfaceOpen(false);
      if (projectId) {
        setSelectedProjectId(projectId);
        setCurrentView("detail");
        return;
      }

      setCurrentView("list");
    },
  });
  const {
    createMode,
    handleCreateProject,
    handleImportProject,
    handlePickImportSource,
    importProjectName,
    importSourcePath,
    newProjectName,
    resetCreateFlow,
    selectedImportLabel,
    setCreateMode,
    setImportProjectName,
    setNewProjectName,
  } = createProjectFlow;

  const projectDetailActions = useProjectDetailActions({
    execute,
    reportError,
    setAppState: setPersistedState,
  });
  const {
    handleCreateSnapshot,
    handleOpenProjectFolder,
    handleOpenProjectInSystemApp,
    handleRestoreSnapshot,
    manualMessages,
    updateManualMessage,
  } = projectDetailActions;

  const dangerZoneFlow = useDangerZoneFlow({
    execute,
    projects,
    selectedProjectId,
    setAppState: setPersistedState,
    onProjectDeleted: (nextProjectId) => {
      setCurrentView("list");
      setSelectedProjectId(nextProjectId);
    },
  });
  const {
    deleteConfirmationName,
    handleDeleteProject,
    handleResetProjectRepository,
    resetConfirmationName,
    setDeleteConfirmationName,
    setResetConfirmationName,
  } = dangerZoneFlow;

  useEffect(() => {
    let disposed = false;

    async function loadState() {
      const nextState = await execute("app:bootstrap", getBootstrapState);
      if (!disposed && nextState) {
        replacePersistedState(nextState);
      }

      if (!disposed) {
        setHasLoadedBootstrapState(true);
      }
    }

    void loadState();

    return () => {
      disposed = true;
    };
  }, [execute]);

  useEffect(() => {
    let disposed = false;
    const unsubscribe = window.desktopBridge.onDesktopUpdateState((nextState) => {
      if (!disposed) {
        replaceDesktopUpdateState(nextState);
      }
    });

    async function loadDesktopUpdateState() {
      const nextState = await fetchDesktopUpdateState();
      if (!disposed) {
        replaceDesktopUpdateState(nextState);
      }
    }

    void loadDesktopUpdateState();

    return () => {
      disposed = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    applyThemeToStyleTarget(themeSettings.draft, document.documentElement.style);
  }, [themeSettings.draft]);

  useEffect(() => {
    setSelectedProjectId((current) => resolveSelectedProjectId(current, projectPanels));
  }, [projectPanels]);

  useEffect(() => {
    if (currentView !== "detail" || selectedProjectDetailId === null) {
      return;
    }

    let disposed = false;
    const projectId = selectedProjectDetailId;

    async function loadProjectSnapshots() {
      const snapshots = await execute(`project-snapshots:${projectId}`, () =>
        listProjectSnapshots(projectId),
      );

      if (!disposed && snapshots) {
        setDetailSnapshotsByProjectId((current) => ({
          ...current,
          [projectId]: snapshots,
        }));
      }
    }

    void loadProjectSnapshots();

    return () => {
      disposed = true;
    };
  }, [currentView, execute, selectedProjectDetailId, selectedProjectLastSnapshotAt]);

  useEffect(() => {
    if (!authSession) {
      if (currentView !== "transparency") {
        setCurrentView("list");
      }
      setIsCreateSurfaceOpen(false);
      clearPendingAuth();
      clearAuthStatusError();
      resetCreateFlow();
      return;
    }

    if (currentView === "detail" && selectedProjectPanel === null) {
      setCurrentView("list");
    }
  }, [
    authSession,
    clearAuthStatusError,
    clearPendingAuth,
    currentView,
    resetCreateFlow,
    selectedProjectPanel,
  ]);

  useEffect(() => {
    if (currentView !== "list" && isCreateSurfaceOpen) {
      setIsCreateSurfaceOpen(false);
    }
  }, [currentView, isCreateSurfaceOpen]);

  const handleRefreshSystemRequirements = useCallback(async () => {
    const nextState = await execute("requirements:refresh", refreshSystemRequirements);
    if (nextState) {
      replacePersistedState(nextState);
    }
  }, [execute]);

  const handleInstallMissingTools = useCallback(async () => {
    const nextState = await execute("requirements:install", installMissingTools);
    if (nextState) {
      replacePersistedState(nextState);
    }
  }, [execute]);

  const closeCreateSurface = useCallback(() => {
    setIsCreateSurfaceOpen(false);
    resetCreateFlow();
  }, [resetCreateFlow]);

  const toggleCreateSurface = useCallback(
    (nextMode: CreateMode = "choose") => {
      clearError();
      clearAuthStatusError();
      if (isCreateSurfaceOpen) {
        closeCreateSurface();
        return;
      }

      setCreateMode(nextMode);
      setIsCreateSurfaceOpen(true);
    },
    [clearAuthStatusError, clearError, closeCreateSurface, isCreateSurfaceOpen, setCreateMode],
  );

  const openSettings = useCallback(
    (sourceView: SettingsReturnView) => {
      clearError();
      clearAuthStatusError();
      setIsCreateSurfaceOpen(false);
      resetCreateFlow();
      setLastAuthenticatedView(sourceView);
      setCurrentView("settings");
    },
    [clearAuthStatusError, clearError, resetCreateFlow],
  );

  const handleBackFromSettings = useCallback(() => {
    setCurrentView(resolveSettingsReturnView(lastAuthenticatedView, selectedProjectPanel !== null));
  }, [lastAuthenticatedView, selectedProjectPanel]);

  const handleStartGithubAuth = useCallback(() => {
    clearError();
    clearAuthStatusError();
    void startGithubAuth();
  }, [clearAuthStatusError, clearError, startGithubAuth]);

  const handleFinishGithubAuth = useCallback(() => {
    clearError();
    void finishGithubAuth();
  }, [clearError, finishGithubAuth]);

  const handleDisconnectGithub = useCallback(() => {
    clearError();
    clearAuthStatusError();
    void handleSignOut();
  }, [clearAuthStatusError, clearError, handleSignOut]);

  const handleResetApplicationData = useCallback(() => {
    clearError();
    clearAuthStatusError();
    void execute("settings:reset-application-data", () =>
      resetApplicationData({ confirmationText: getApplicationResetConfirmationText(locale) }),
    ).then((nextState) => {
      if (!nextState) {
        return;
      }

      clearPendingAuth();
      replacePersistedState(nextState);
    });
  }, [clearAuthStatusError, clearError, clearPendingAuth, execute, locale]);

  const handleFactoryReset = useCallback(() => {
    clearError();
    clearAuthStatusError();
    void execute("settings:factory-reset", () =>
      factoryReset({ confirmationText: getApplicationResetConfirmationText(locale) }),
    ).then((nextState) => {
      if (!nextState) {
        return;
      }

      clearPendingAuth();
      replacePersistedState(nextState);
    });
  }, [clearAuthStatusError, clearError, clearPendingAuth, execute, locale]);

  const openTransparency = useCallback(() => {
    if (!authSession) {
      setLastTransparencyView("auth");
    } else if (currentView !== "transparency") {
      setLastTransparencyView(currentView);
    }

    setCurrentView("transparency");
  }, [authSession, currentView]);

  const closeTransparency = useCallback(() => {
    setCurrentView(resolveTransparencyReturnView(authSession !== null, lastTransparencyView));
  }, [authSession, lastTransparencyView]);

  const openProjectDetail = useCallback(
    (projectId: string) => {
      clearAuthStatusError();
      setIsCreateSurfaceOpen(false);
      resetCreateFlow();
      setSelectedProjectId(projectId);
      setCurrentView("detail");
    },
    [clearAuthStatusError, resetCreateFlow],
  );

  return {
    authStatusError,
    busyAction,
    closeCreateSurface,
    closeTransparency,
    createMode,
    currentView,
    deleteConfirmationName,
    error,
    handleBackFromSettings,
    handleCreateProject,
    handleCreateSnapshot,
    handleDeleteProject,
    handleDisconnectGithub,
    handleFactoryReset,
    handleFinishGithubAuth,
    handleImportProject,
    handleInstallMissingTools,
    handleOpenProjectFolder,
    handleOpenProjectInSystemApp,
    handlePickImportSource,
    handleRefreshSystemRequirements,
    handleResetApplicationData,
    handleResetProjectRepository,
    handleRestoreSnapshot,
    handleStartGithubAuth,
    hasLoadedBootstrapState,
    importProjectName,
    importSourcePath,
    isCreateSurfaceOpen,
    manualMessages,
    newProjectName,
    openProjectDetail,
    openSettings,
    openTransparency,
    pendingAuth,
    projectActionsEnabled,
    projectPanels,
    resetConfirmationName,
    selectedImportLabel,
    selectedProjectPanel,
    selectedProjectSnapshots,
    setCreateMode,
    setCurrentView,
    setDeleteConfirmationName,
    setImportProjectName,
    setNewProjectName,
    setResetConfirmationName,
    toggleCreateSurface,
    updateManualMessage,
  };
}
