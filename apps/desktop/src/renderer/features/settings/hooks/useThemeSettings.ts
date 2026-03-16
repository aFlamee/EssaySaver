import { useCallback, useEffect, useRef, useState } from "react";

import type { AppState, ThemeSeed } from "@essaysaver/contracts";
import {
  applyThemePresetToSettings,
  builtInThemePresets,
  updateThemeDraftSettings,
} from "@essaysaver/domain";

import { applyThemePreset, saveCustomTheme, updateThemeDraft } from "../actions";
import {
  themeCreateOptionValue,
  themeDraftOptionValue,
  themeDraftSaveDelayMs,
} from "../utils/constants";
import { getErrorMessage } from "../utils/getErrorMessage";
import { setPersistedState } from "../../../shared/state/appStore";

export function useThemeSettings(args: {
  themeSettings: AppState["themeSettings"];
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const { t, themeSettings } = args;
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [customThemeName, setCustomThemeName] = useState("");
  const [isCreatingTheme, setIsCreatingTheme] = useState(false);
  const committedThemeSettingsRef = useRef(themeSettings);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRequestIdRef = useRef(0);
  const draftDirtyRef = useRef(false);

  useEffect(() => {
    if (!draftDirtyRef.current && pendingAction === null) {
      committedThemeSettingsRef.current = themeSettings;
    }
  }, [pendingAction, themeSettings]);

  useEffect(() => {
    return () => {
      if (draftTimerRef.current) {
        clearTimeout(draftTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (themeSettings.activeThemeId !== null) {
      setIsCreatingTheme(false);
    }
  }, [themeSettings.activeThemeId]);

  const clearDraftTimer = useCallback(() => {
    if (!draftTimerRef.current) {
      return;
    }

    clearTimeout(draftTimerRef.current);
    draftTimerRef.current = null;
  }, []);

  const commitDraft = useCallback(async (draft: ThemeSeed, requestId: number) => {
    setPendingAction("settings:theme-draft");

    try {
      const savedThemeSettings = await updateThemeDraft(draft);
      if (draftRequestIdRef.current !== requestId) {
        return;
      }

      committedThemeSettingsRef.current = savedThemeSettings;
      draftDirtyRef.current = false;
      setPersistedState((currentState) => ({
        ...currentState,
        themeSettings: savedThemeSettings,
      }));
    } catch (error) {
      if (draftRequestIdRef.current !== requestId) {
        return;
      }

      draftDirtyRef.current = false;
      setSaveError(getErrorMessage(error));
      setPersistedState((currentState) => ({
        ...currentState,
        themeSettings: committedThemeSettingsRef.current,
      }));
    } finally {
      if (draftRequestIdRef.current === requestId) {
        setPendingAction(null);
      }
    }
  }, []);

  const scheduleDraftSave = useCallback(
    (nextDraft: ThemeSeed) => {
      clearDraftTimer();
      const requestId = draftRequestIdRef.current + 1;
      draftRequestIdRef.current = requestId;
      draftTimerRef.current = setTimeout(() => {
        draftTimerRef.current = null;
        void commitDraft(nextDraft, requestId);
      }, themeDraftSaveDelayMs);
    },
    [clearDraftTimer, commitDraft],
  );

  const handleDraftChange = useCallback(
    (field: keyof ThemeSeed, value: ThemeSeed[keyof ThemeSeed]) => {
      setSaveError(null);
      draftDirtyRef.current = true;
      const nextThemeSettings = updateThemeDraftSettings(themeSettings, {
        ...themeSettings.draft,
        [field]: value,
      });

      setPersistedState((currentState) => ({
        ...currentState,
        themeSettings: nextThemeSettings,
      }));
      scheduleDraftSave(nextThemeSettings.draft);
    },
    [scheduleDraftSave, themeSettings],
  );

  const handleThemePresetChange = useCallback(
    async (themeId: string) => {
      if (themeId.length === 0) {
        return;
      }

      if (themeId === themeCreateOptionValue) {
        setSaveError(null);
        setIsCreatingTheme(true);
        return;
      }

      if (themeId === themeDraftOptionValue) {
        setSaveError(null);
        setIsCreatingTheme(false);
        return;
      }

      clearDraftTimer();
      draftRequestIdRef.current += 1;
      draftDirtyRef.current = false;
      setSaveError(null);
      setCustomThemeName("");
      setIsCreatingTheme(false);

      const previousThemeSettings = committedThemeSettingsRef.current;
      const nextThemeSettings = applyThemePresetToSettings(
        themeSettings,
        themeId,
        t("runtime.errorThemeNotFound"),
      );

      setPendingAction("settings:theme-preset");
      setPersistedState((currentState) => ({
        ...currentState,
        themeSettings: nextThemeSettings,
      }));

      try {
        const savedThemeSettings = await applyThemePreset(themeId);
        committedThemeSettingsRef.current = savedThemeSettings;
        setPersistedState((currentState) => ({
          ...currentState,
          themeSettings: savedThemeSettings,
        }));
      } catch (error) {
        setSaveError(getErrorMessage(error));
        setPersistedState((currentState) => ({
          ...currentState,
          themeSettings: previousThemeSettings,
        }));
      } finally {
        setPendingAction(null);
      }
    },
    [clearDraftTimer, t, themeSettings],
  );

  const handleSaveTheme = useCallback(async () => {
    const name = customThemeName.trim();
    if (name.length === 0) {
      return;
    }

    clearDraftTimer();
    draftRequestIdRef.current += 1;
    draftDirtyRef.current = false;
    setSaveError(null);
    setPendingAction("settings:theme-save");

    try {
      const savedThemeSettings = await saveCustomTheme({
        name,
        seed: themeSettings.draft,
      });
      committedThemeSettingsRef.current = savedThemeSettings;
      setPersistedState((currentState) => ({
        ...currentState,
        themeSettings: savedThemeSettings,
      }));
      setCustomThemeName("");
      setIsCreatingTheme(false);
    } catch (error) {
      setSaveError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  }, [clearDraftTimer, customThemeName, themeSettings.draft]);

  const themeSelectValue = isCreatingTheme
    ? themeCreateOptionValue
    : (themeSettings.activeThemeId ?? themeDraftOptionValue);

  return {
    builtInThemePresets,
    customThemeName,
    handleDraftChange,
    handleSaveTheme,
    handleThemePresetChange,
    isCreatingTheme,
    pendingAction,
    saveError,
    setCustomThemeName,
    themeBusy: pendingAction !== null,
    themeSelectValue,
  };
}
