import type { AppState, Project, Snapshot } from "@essaysaver/contracts";

export type ProjectPanelState = {
  project: Project;
  snapshots: Snapshot[];
  latestSnapshot: Snapshot | null;
  snapshotCount: number;
};

export function buildProjectPanels({
  projects,
  recentSnapshots,
}: Pick<AppState, "projects" | "recentSnapshots">): ProjectPanelState[] {
  return projects.map((project) => {
    const snapshots = recentSnapshots.filter((snapshot) => snapshot.projectId === project.id);
    return {
      project,
      snapshots,
      latestSnapshot: snapshots[0] ?? null,
      snapshotCount: snapshots.length,
    };
  });
}
