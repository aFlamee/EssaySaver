import { useCallback, useState } from "react";

import { openLogFile, openLogFolder } from "../actions";
import { getErrorMessage } from "../utils/getErrorMessage";

type LogActionKind = "file" | "folder";

export function useLogFileActions() {
  const [busyAction, setBusyAction] = useState<LogActionKind | null>(null);
  const [logActionError, setLogActionError] = useState<string | null>(null);

  const handleOpenLogFile = useCallback(async () => {
    setBusyAction("file");
    setLogActionError(null);

    try {
      await openLogFile();
    } catch (error) {
      setLogActionError(getErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  }, []);

  const handleOpenLogFolder = useCallback(async () => {
    setBusyAction("folder");
    setLogActionError(null);

    try {
      await openLogFolder();
    } catch (error) {
      setLogActionError(getErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  }, []);

  return {
    busyAction,
    handleOpenLogFile,
    handleOpenLogFolder,
    logActionError,
  };
}
