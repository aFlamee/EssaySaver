import { beforeEach, describe, expect, it } from "vitest";

import { defaultBackupPolicy } from "@essaysaver/domain";

import { initialAppState } from "./initialAppState";
import {
  getPersistedState,
  replacePersistedState,
  resetRendererStore,
  setPersistedState,
} from "./appStore";

describe("appStore", () => {
  beforeEach(() => {
    resetRendererStore();
    replacePersistedState({
      ...initialAppState,
      backupPolicy: defaultBackupPolicy,
      projects: [
        {
          id: "project-1",
          name: "Projekt 1",
          slug: "projekt-1",
          rootPath: "/tmp/project-1",
          remoteUrl: "https://example.com/project-1",
          visibility: "private",
          status: "ready",
          createdAt: "2026-03-14T10:00:00.000Z",
          updatedAt: "2026-03-14T10:00:00.000Z",
          lastSnapshotAt: null,
          syncState: "idle",
        },
      ],
    });
  });

  it("keeps untouched slices stable when only the backup policy changes", () => {
    const previousProjects = getPersistedState().projects;

    setPersistedState((currentState) => ({
      ...currentState,
      backupPolicy: {
        ...currentState.backupPolicy,
        autoSnapshotEnabled: true,
      },
    }));

    expect(getPersistedState().backupPolicy.autoSnapshotEnabled).toBe(true);
    expect(getPersistedState().projects).toBe(previousProjects);
  });
});
