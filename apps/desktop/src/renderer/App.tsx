import type { ReactNode } from "react";

import { AppHeader, type ViewChromeConfig } from "./components/composed/AppHeader";
import { DesktopUpdateInstallAction } from "./components/composed/DesktopUpdateInstallAction";
import { ProjectCreateTrigger } from "./components/composed/ProjectCreateTrigger";
import { ProjectSettingsTrigger } from "./components/composed/ProjectSettingsTrigger";
import { MessageBanner } from "./components/ui/MessageBanner";
import { AuthSetupView } from "./features/auth/components/AuthSetupView";
import { ProjectCreateSurface } from "./features/projects/components/ProjectCreateSurface";
import { ProjectDetailView } from "./features/projects/components/ProjectDetailView";
import { ProjectListView } from "./features/projects/components/ProjectListView";
import { SettingsView } from "./features/settings/components/SettingsView";
import { TransparencyView } from "./features/transparency/components/TransparencyView";
import { useAppController } from "./hooks/useAppController";
import { useI18n } from "./shared/i18n/useI18n";
import { useRendererStore } from "./shared/state/appStore";

export function App() {
  const { t } = useI18n();
  const appInfo = useRendererStore((store) => store.persisted.appInfo);
  const authSession = useRendererStore((store) => store.persisted.authSession);
  const errors = useRendererStore((store) => store.persisted.errors);
  const locale = useRendererStore((store) => store.persisted.locale);
  const projects = useRendererStore((store) => store.persisted.projects);
  const recentSnapshots = useRendererStore((store) => store.persisted.recentSnapshots);
  const systemRequirements = useRendererStore((store) => store.persisted.systemRequirements);
  const themeSettings = useRendererStore((store) => store.persisted.themeSettings);
  const {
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
  } = useAppController({
    authSession,
    locale,
    projects,
    recentSnapshots,
    systemRequirements,
    themeSettings,
  });

  if (!hasLoadedBootstrapState) {
    return (
      <main className="app-shell" aria-busy="true">
        <div className="app-view-shell" />
      </main>
    );
  }

  const defaultBrandAction =
    currentView === "transparency" ? undefined : (
      <button type="button" className="app-brand-link" onClick={openTransparency}>
        {t("app.transparencyTrigger")}
      </button>
    );
  const floatingAction = <DesktopUpdateInstallAction />;

  let viewChrome: ViewChromeConfig;
  let viewContent: ReactNode;

  if (currentView === "transparency") {
    viewChrome = {
      backAction: {
        label: t("common.back"),
        onClick: closeTransparency,
      },
      floatingAction,
      title: t("app.transparencyTitle"),
    };
    viewContent = <TransparencyView />;
  } else if (!authSession) {
    viewChrome = {
      brandAction: defaultBrandAction,
      floatingAction,
      title: t("app.setupTitle"),
    };
    viewContent = (
      <AuthSetupView
        appInfo={appInfo}
        busyAction={busyAction}
        errors={errors}
        pendingAuth={pendingAuth}
        requirements={systemRequirements}
        onCompleteGithubAuth={handleFinishGithubAuth}
        onInstallMissingTools={handleInstallMissingTools}
        onOpenTransparency={openTransparency}
        onRefreshRequirements={handleRefreshSystemRequirements}
        onStartGithubAuth={handleStartGithubAuth}
      />
    );
  } else if (currentView === "settings") {
    viewChrome = {
      backAction: {
        label: t("common.back"),
        onClick: handleBackFromSettings,
        disabled: busyAction !== null,
      },
      brandAction: defaultBrandAction,
      floatingAction,
      title: t("app.settingsTitle"),
    };
    viewContent = (
      <SettingsView
        authStatusError={authStatusError}
        busyAction={busyAction}
        pendingAuth={pendingAuth}
        onCompleteGithubAuth={handleFinishGithubAuth}
        onFactoryReset={handleFactoryReset}
        onInstallMissingTools={handleInstallMissingTools}
        onRefreshRequirements={handleRefreshSystemRequirements}
        onResetApplicationData={handleResetApplicationData}
        onSignOut={handleDisconnectGithub}
        onStartGithubAuth={handleStartGithubAuth}
      />
    );
  } else if (currentView === "detail" && selectedProjectPanel) {
    viewChrome = {
      backAction: {
        label: t("common.projectsBack"),
        onClick: () => setCurrentView("list"),
        disabled: busyAction !== null,
      },
      brandAction: defaultBrandAction,
      headerActions: (
        <div className="app-header-actions">
          <ProjectSettingsTrigger
            disabled={busyAction !== null}
            onClick={() => openSettings("detail")}
          />
        </div>
      ),
      floatingAction,
      title: selectedProjectPanel.project.name,
    };
    viewContent = (
      <ProjectDetailView
        busyAction={busyAction}
        dangerZone={{
          deleteConfirmationName,
          resetConfirmationName,
          onDeleteConfirmationNameChange: setDeleteConfirmationName,
          onDeleteProject: handleDeleteProject,
          onResetConfirmationNameChange: setResetConfirmationName,
          onResetProjectRepository: handleResetProjectRepository,
        }}
        errors={errors}
        manualMessage={manualMessages[selectedProjectPanel.project.id] ?? ""}
        projectActionsEnabled={projectActionsEnabled}
        requirements={systemRequirements}
        snapshots={selectedProjectSnapshots}
        selectedProjectPanel={selectedProjectPanel}
        onCreateSnapshot={handleCreateSnapshot}
        onManualMessageChange={updateManualMessage}
        onOpenProjectFolder={handleOpenProjectFolder}
        onOpenProjectInSystemApp={handleOpenProjectInSystemApp}
        onRefreshRequirements={handleRefreshSystemRequirements}
        onRestoreSnapshot={handleRestoreSnapshot}
      />
    );
  } else {
    viewChrome = {
      brandAction: defaultBrandAction,
      headerActions: (
        <div className="app-header-actions">
          <ProjectCreateTrigger
            disabled={!projectActionsEnabled || busyAction !== null}
            expanded={isCreateSurfaceOpen}
            onRequestClose={closeCreateSurface}
            onToggle={() => toggleCreateSurface("choose")}
          >
            {isCreateSurfaceOpen ? (
              <ProjectCreateSurface
                busyAction={busyAction}
                createMode={createMode}
                importProjectName={importProjectName}
                importSourcePath={importSourcePath}
                newProjectName={newProjectName}
                projectActionsEnabled={projectActionsEnabled}
                selectedImportLabel={selectedImportLabel}
                onClose={closeCreateSurface}
                onCreateProject={handleCreateProject}
                onImportProject={handleImportProject}
                onNewProjectNameChange={setNewProjectName}
                onPickImportSource={handlePickImportSource}
                onSelectMode={setCreateMode}
                onSetImportProjectName={setImportProjectName}
              />
            ) : null}
          </ProjectCreateTrigger>
          <ProjectSettingsTrigger
            disabled={busyAction !== null}
            onClick={() => openSettings("list")}
          />
        </div>
      ),
      floatingAction,
      title: t("app.projectsTitle"),
    };
    viewContent = (
      <ProjectListView
        busyAction={busyAction}
        errors={errors}
        projectPanels={projectPanels}
        requirements={systemRequirements}
        onOpenProject={openProjectDetail}
        onRefreshRequirements={handleRefreshSystemRequirements}
      />
    );
  }

  return (
    <main className="app-shell">
      <AppHeader config={viewChrome} />

      {error ? (
        <MessageBanner tone="error" role="alert" title={t("common.error")}>
          <p>{error}</p>
        </MessageBanner>
      ) : null}

      {viewContent}
    </main>
  );
}
