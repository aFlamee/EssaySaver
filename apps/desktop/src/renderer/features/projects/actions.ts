export async function createProject(name: string) {
  return window.desktopBridge.createProject({ name });
}

export async function pickImportSource() {
  return window.desktopBridge.pickImportSource();
}

export async function importProject(name: string, sourcePath: string) {
  return window.desktopBridge.importProject({ name, sourcePath });
}

export async function createSnapshot(projectId: string, message: string) {
  return window.desktopBridge.createSnapshot({ projectId, message });
}

export async function restoreSnapshot(projectId: string, snapshotId: string) {
  return window.desktopBridge.restoreSnapshot({ projectId, snapshotId });
}

export async function openProjectFolder(projectId: string) {
  return window.desktopBridge.openProjectFolder(projectId);
}

export async function openProjectInSystemApp(projectId: string) {
  return window.desktopBridge.openProjectInSystemApp(projectId);
}

export async function deleteProject(projectId: string, confirmationName: string) {
  return window.desktopBridge.deleteProject({ projectId, confirmationName });
}

export async function resetProjectRepository(projectId: string, confirmationName: string) {
  return window.desktopBridge.resetProjectRepository({ projectId, confirmationName });
}

export async function listProjectSnapshots(projectId: string) {
  return window.desktopBridge.listProjectSnapshots(projectId);
}
