import type { SetStateAction } from "react";

import type { AppState, BackupPolicy } from "@essaysaver/contracts";

type PersistedStateSetter = (nextState: SetStateAction<AppState>) => void;

type PersistBackupPolicyOptions = {
  nextPolicy: BackupPolicy;
  previousPolicy: BackupPolicy;
  savePolicy: (policy: BackupPolicy) => Promise<BackupPolicy>;
  setPersistedState: PersistedStateSetter;
};

export async function persistBackupPolicy({
  nextPolicy,
  previousPolicy,
  savePolicy,
  setPersistedState,
}: PersistBackupPolicyOptions) {
  setPersistedState((currentState) => ({
    ...currentState,
    backupPolicy: nextPolicy,
  }));

  try {
    const savedPolicy = await savePolicy(nextPolicy);
    setPersistedState((currentState) => ({
      ...currentState,
      backupPolicy: savedPolicy,
    }));
    return savedPolicy;
  } catch (error) {
    setPersistedState((currentState) => ({
      ...currentState,
      backupPolicy: previousPolicy,
    }));
    throw error;
  }
}
