import { beforeEach, describe, expect, it } from "vitest";

import { defaultBackupPolicy } from "@essaysaver/domain";

import { initialAppState } from "../../shared/state/initialAppState";
import {
  getPersistedState,
  replacePersistedState,
  resetRendererStore,
  setPersistedState,
} from "../../shared/state/appStore";
import { persistBackupPolicy } from "./backupPolicyPersistence";

describe("persistBackupPolicy", () => {
  beforeEach(() => {
    resetRendererStore();
    replacePersistedState({
      ...initialAppState,
      backupPolicy: defaultBackupPolicy,
    });
  });

  it("updates the visible backup policy immediately and keeps the saved value", async () => {
    const previousPolicy = getPersistedState().backupPolicy;
    const nextPolicy = {
      ...previousPolicy,
      autoSnapshotEnabled: true,
      intervalMinutes: 2,
    };
    const savedPolicy = {
      ...nextPolicy,
      intervalMinutes: 5,
    };
    let resolveSave!: (value: typeof savedPolicy) => void;
    const savePromise = new Promise<typeof savedPolicy>((resolve) => {
      resolveSave = resolve;
    });

    const persistencePromise = persistBackupPolicy({
      nextPolicy,
      previousPolicy,
      savePolicy: async () => savePromise,
      setPersistedState,
    });

    expect(getPersistedState().backupPolicy).toEqual(nextPolicy);

    resolveSave(savedPolicy);

    await expect(persistencePromise).resolves.toEqual(savedPolicy);
    expect(getPersistedState().backupPolicy).toEqual(savedPolicy);
  });

  it("rolls the visible backup policy back when saving fails", async () => {
    const previousPolicy = getPersistedState().backupPolicy;
    const nextPolicy = {
      ...previousPolicy,
      autoSnapshotEnabled: true,
      intervalMinutes: 30,
    };
    let rejectSave!: (error: Error) => void;
    const savePromise = new Promise<typeof nextPolicy>((_resolve, reject) => {
      rejectSave = reject;
    });

    const persistencePromise = persistBackupPolicy({
      nextPolicy,
      previousPolicy,
      savePolicy: async () => savePromise,
      setPersistedState,
    });

    expect(getPersistedState().backupPolicy).toEqual(nextPolicy);

    rejectSave(new Error("Speichern fehlgeschlagen."));

    await expect(persistencePromise).rejects.toThrow("Speichern fehlgeschlagen.");
    expect(getPersistedState().backupPolicy).toEqual(previousPolicy);
  });
});
