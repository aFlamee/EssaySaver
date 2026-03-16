import type { ProjectPanelState } from "@essaysaver/ui-state";

export type AuthenticatedView = "list" | "detail" | "settings";
export type AppView = AuthenticatedView | "transparency";
export type SettingsReturnView = "list" | "detail";
export type TransparencyReturnView = AuthenticatedView | "auth";

export function resolveSelectedProjectId(
  currentProjectId: string | null,
  projectPanels: ProjectPanelState[],
): string | null {
  if (projectPanels.length === 0) {
    return null;
  }

  if (currentProjectId && projectPanels.some((panel) => panel.project.id === currentProjectId)) {
    return currentProjectId;
  }

  return projectPanels[0]?.project.id ?? null;
}

export function resolveSettingsReturnView(
  lastAuthenticatedView: SettingsReturnView,
  hasSelectedProject: boolean,
): AuthenticatedView {
  if (lastAuthenticatedView === "detail" && hasSelectedProject) {
    return "detail";
  }

  return "list";
}

export function resolveTransparencyReturnView(
  isAuthenticated: boolean,
  lastTransparencyView: TransparencyReturnView,
): AppView {
  if (!isAuthenticated || lastTransparencyView === "auth") {
    return "list";
  }

  return lastTransparencyView;
}
