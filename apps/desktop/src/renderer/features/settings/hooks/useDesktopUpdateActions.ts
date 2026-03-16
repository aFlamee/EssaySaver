import { useCallback, useMemo, useState } from "react";

import { checkForUpdates, downloadUpdate, installUpdate } from "../actions";
import {
  resolveDesktopUpdateButtonAction,
  shouldHighlightDesktopUpdateError,
} from "../desktopUpdate.logic";
import { getErrorMessage } from "../utils/getErrorMessage";

export function useDesktopUpdateActions(args: {
  desktopUpdateStatus: {
    message: string | null;
    status: string;
  };
  desktopUpdateState: Parameters<typeof resolveDesktopUpdateButtonAction>[0];
}) {
  const { desktopUpdateState, desktopUpdateStatus } = args;
  const [pendingAction, setPendingAction] = useState<"check" | "download" | "install" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const buttonAction = useMemo(
    () => resolveDesktopUpdateButtonAction(desktopUpdateState),
    [desktopUpdateState],
  );

  const visibleError = useMemo(
    () =>
      actionError ??
      (shouldHighlightDesktopUpdateError(desktopUpdateState) ? desktopUpdateStatus.message : null),
    [actionError, desktopUpdateState, desktopUpdateStatus.message],
  );

  const handleAction = useCallback(async () => {
    if (buttonAction === "none") {
      return;
    }

    setActionError(null);
    setPendingAction(buttonAction);

    try {
      if (buttonAction === "check") {
        await checkForUpdates();
        return;
      }

      if (buttonAction === "download") {
        const result = await downloadUpdate();
        if (!result.completed && result.state.message) {
          setActionError(result.state.message);
        }
        return;
      }

      const result = await installUpdate();
      if (!result.completed && result.state.message) {
        setActionError(result.state.message);
      }
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  }, [buttonAction]);

  return {
    buttonAction,
    handleAction,
    pendingAction,
    visibleError,
  };
}
