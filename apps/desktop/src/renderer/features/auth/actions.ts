export async function beginGithubAuth() {
  return window.desktopBridge.beginGithubAuth();
}

export async function completeGithubAuth() {
  return window.desktopBridge.completeGithubAuth();
}

export async function signOut() {
  return window.desktopBridge.signOut();
}
