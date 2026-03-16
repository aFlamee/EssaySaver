import "./settings.css";

import { AutomaticBackupSettingsSection } from "./sections/AutomaticBackupSettingsSection";
import { AdvancedSettingsDangerZoneSection } from "./sections/AdvancedSettingsDangerZoneSection";
import { ConnectionSettingsSection } from "./sections/ConnectionSettingsSection";
import { LanguageSettingsSection } from "./sections/LanguageSettingsSection";
import { ThemeSettingsSection } from "./sections/ThemeSettingsSection";
import { ToolsSettingsSection } from "./sections/ToolsSettingsSection";
import type { SettingsViewProps } from "../types";
import { isResetConfirmationValid } from "../utils/resetConfirmation";

export { isResetConfirmationValid };

export function SettingsView({
  authStatusError,
  busyAction,
  pendingAuth,
  onCompleteGithubAuth,
  onFactoryReset,
  onInstallMissingTools,
  onRefreshRequirements,
  onResetApplicationData,
  onSignOut,
  onStartGithubAuth,
}: SettingsViewProps) {
  return (
    <section className="app-view-shell">
      <ToolsSettingsSection
        busyAction={busyAction}
        onInstallMissingTools={onInstallMissingTools}
        onRefreshRequirements={onRefreshRequirements}
      />
      <ConnectionSettingsSection
        authStatusError={authStatusError}
        busyAction={busyAction}
        pendingAuth={pendingAuth}
        onCompleteGithubAuth={onCompleteGithubAuth}
        onSignOut={onSignOut}
        onStartGithubAuth={onStartGithubAuth}
      />
      <LanguageSettingsSection />
      <ThemeSettingsSection />
      <AutomaticBackupSettingsSection />
      <AdvancedSettingsDangerZoneSection
        busyAction={busyAction}
        onFactoryReset={onFactoryReset}
        onResetApplicationData={onResetApplicationData}
      />
    </section>
  );
}
