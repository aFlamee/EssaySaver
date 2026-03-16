import { ArrowDownToLine } from "lucide-react";

import { useDesktopUpdateActions } from "../../features/settings/hooks/useDesktopUpdateActions";
import { useI18n } from "../../shared/i18n/useI18n";
import { useRendererStore } from "../../shared/state/appStore";
import { IconButton } from "../ui/IconButton";

export function DesktopUpdateInstallAction() {
  const { t } = useI18n();
  const desktopUpdate = useRendererStore((store) => store.desktopUpdate);
  const { buttonAction, handleAction, pendingAction } = useDesktopUpdateActions({
    desktopUpdateState: desktopUpdate,
    desktopUpdateStatus: desktopUpdate,
  });

  if (buttonAction !== "install") {
    return null;
  }

  const version = desktopUpdate.downloadedVersion ?? desktopUpdate.availableVersion ?? "";

  return (
    <IconButton
      className="app-update-install-action"
      disabled={pendingAction !== null}
      label={t("app.updateInstallActionLabel")}
      title={t("app.updateInstallActionTitle", { version })}
      variant="primary"
      onClick={() => void handleAction()}
    >
      <ArrowDownToLine aria-hidden="true" size={18} strokeWidth={2.1} />
    </IconButton>
  );
}
