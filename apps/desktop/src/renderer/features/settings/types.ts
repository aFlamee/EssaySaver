import type { BeginGithubAuthResult } from "@essaysaver/contracts";

export type SettingsViewProps = {
  authStatusError: string | null;
  busyAction: string | null;
  pendingAuth: BeginGithubAuthResult | null;
  onInstallMissingTools: () => Promise<void>;
  onCompleteGithubAuth: () => void;
  onFactoryReset: () => void;
  onRefreshRequirements: () => Promise<void>;
  onResetApplicationData: () => void;
  onSignOut: () => void;
  onStartGithubAuth: () => void;
};
