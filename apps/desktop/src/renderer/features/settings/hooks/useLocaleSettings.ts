import { useCallback, useState } from "react";

import type { AppLocale } from "@essaysaver/contracts";

import { updateLocale } from "../actions";
import { getErrorMessage } from "../utils/getErrorMessage";
import { setPersistedState } from "../../../shared/state/appStore";

export function useLocaleSettings(locale: AppLocale) {
  const [pendingAction, setPendingAction] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleLocaleChange = useCallback(
    async (nextLocale: AppLocale) => {
      if (nextLocale === locale) {
        return;
      }

      const previousLocale = locale;
      setSaveError(null);
      setPendingAction(true);
      setPersistedState((currentState) => ({
        ...currentState,
        locale: nextLocale,
      }));

      try {
        const savedLocale = await updateLocale(nextLocale);
        setPersistedState((currentState) => ({
          ...currentState,
          locale: savedLocale,
        }));
      } catch (error) {
        setPersistedState((currentState) => ({
          ...currentState,
          locale: previousLocale,
        }));
        setSaveError(getErrorMessage(error));
      } finally {
        setPendingAction(false);
      }
    },
    [locale],
  );

  return {
    handleLocaleChange,
    pendingAction,
    saveError,
  };
}
