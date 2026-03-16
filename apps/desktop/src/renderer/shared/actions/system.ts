export async function getBootstrapState() {
  return window.desktopBridge.getBootstrapState();
}

export async function refreshSystemRequirements() {
  return window.desktopBridge.refreshSystemRequirements();
}

export async function installMissingTools() {
  return window.desktopBridge.installMissingTools();
}
