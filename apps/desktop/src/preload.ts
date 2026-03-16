import { contextBridge, ipcRenderer } from "electron";

import {
  desktopBridgeChannels,
  type DesktopBridge,
  type DesktopUpdateState,
} from "@essaysaver/contracts";

const desktopBridge: DesktopBridge = {
  getBootstrapState: () => ipcRenderer.invoke(desktopBridgeChannels.getBootstrapState),
  refreshSystemRequirements: () =>
    ipcRenderer.invoke(desktopBridgeChannels.refreshSystemRequirements),
  installMissingTools: () => ipcRenderer.invoke(desktopBridgeChannels.installMissingTools),
  openExternalUrl: (input) => ipcRenderer.invoke(desktopBridgeChannels.openExternalUrl, input),
  writeLogEntry: (input) => ipcRenderer.invoke(desktopBridgeChannels.writeLogEntry, input),
  openLogFile: () => ipcRenderer.invoke(desktopBridgeChannels.openLogFile),
  openLogFolder: () => ipcRenderer.invoke(desktopBridgeChannels.openLogFolder),
  getDesktopUpdateState: () => ipcRenderer.invoke(desktopBridgeChannels.getDesktopUpdateState),
  checkForUpdates: () => ipcRenderer.invoke(desktopBridgeChannels.checkForUpdates),
  downloadUpdate: () => ipcRenderer.invoke(desktopBridgeChannels.downloadUpdate),
  installUpdate: () => ipcRenderer.invoke(desktopBridgeChannels.installUpdate),
  onDesktopUpdateState: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, state: DesktopUpdateState) =>
      listener(state);
    ipcRenderer.on(desktopBridgeChannels.desktopUpdateStateChanged, handler);
    return () => {
      ipcRenderer.removeListener(desktopBridgeChannels.desktopUpdateStateChanged, handler);
    };
  },
  beginGithubAuth: () => ipcRenderer.invoke(desktopBridgeChannels.beginGithubAuth),
  completeGithubAuth: () => ipcRenderer.invoke(desktopBridgeChannels.completeGithubAuth),
  signOut: () => ipcRenderer.invoke(desktopBridgeChannels.signOut),
  createProject: (input) => ipcRenderer.invoke(desktopBridgeChannels.createProject, input),
  pickImportSource: () => ipcRenderer.invoke(desktopBridgeChannels.pickImportSource),
  importProject: (input) => ipcRenderer.invoke(desktopBridgeChannels.importProject, input),
  deleteProject: (input) => ipcRenderer.invoke(desktopBridgeChannels.deleteProject, input),
  resetProjectRepository: (input) =>
    ipcRenderer.invoke(desktopBridgeChannels.resetProjectRepository, input),
  listProjectSnapshots: (projectId) =>
    ipcRenderer.invoke(desktopBridgeChannels.listProjectSnapshots, projectId),
  createSnapshot: (input) => ipcRenderer.invoke(desktopBridgeChannels.createSnapshot, input),
  restoreSnapshot: (input) => ipcRenderer.invoke(desktopBridgeChannels.restoreSnapshot, input),
  openProjectFolder: (projectId) =>
    ipcRenderer.invoke(desktopBridgeChannels.openProjectFolder, projectId),
  openProjectInSystemApp: (projectId) =>
    ipcRenderer.invoke(desktopBridgeChannels.openProjectInSystemApp, projectId),
  updateLocale: (input) => ipcRenderer.invoke(desktopBridgeChannels.updateLocale, input),
  updateBackupPolicy: (input) =>
    ipcRenderer.invoke(desktopBridgeChannels.updateBackupPolicy, input),
  applyThemePreset: (themeId) =>
    ipcRenderer.invoke(desktopBridgeChannels.applyThemePreset, themeId),
  updateThemeDraft: (input) => ipcRenderer.invoke(desktopBridgeChannels.updateThemeDraft, input),
  saveCustomTheme: (input) => ipcRenderer.invoke(desktopBridgeChannels.saveCustomTheme, input),
  resetApplicationData: (input) =>
    ipcRenderer.invoke(desktopBridgeChannels.resetApplicationData, input),
  factoryReset: (input) => ipcRenderer.invoke(desktopBridgeChannels.factoryReset, input),
  runAutoSnapshotPass: () => ipcRenderer.invoke(desktopBridgeChannels.runAutoSnapshotPass),
};

contextBridge.exposeInMainWorld("desktopBridge", desktopBridge);
