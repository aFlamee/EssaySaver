import { SectionCard } from "../../../../components/composed/SectionCard";
import { Button } from "../../../../components/ui/Button";
import { Field } from "../../../../components/ui/Field";
import { useI18n } from "../../../../shared/i18n/useI18n";
import { useRendererStore } from "../../../../shared/state/appStore";
import { useThemeSettings } from "../../hooks/useThemeSettings";
import {
  themeColorFields,
  themeCreateOptionValue,
  themeDraftOptionValue,
} from "../../utils/constants";
import { ThemeColorFieldRow, type ThemeColorField } from "../theme/ThemeColorFieldRow";
import { ThemeContrastRow } from "../theme/ThemeContrastRow";
import { ThemePreview } from "../theme/ThemePreview";

export function ThemeSettingsSection() {
  const { t } = useI18n();
  const themeSettings = useRendererStore((store) => store.persisted.themeSettings);
  const {
    builtInThemePresets,
    customThemeName,
    handleDraftChange,
    handleSaveTheme,
    handleThemePresetChange,
    isCreatingTheme,
    pendingAction,
    saveError,
    setCustomThemeName,
    themeBusy,
    themeSelectValue,
  } = useThemeSettings({ themeSettings, t });

  return (
    <SectionCard title={t("settings.themeTitle")}>
      <div className="app-theme-stack">
        <div className="app-theme-head">
          <div className="app-theme-select-row">
            <div className="app-theme-picker">
              <Field label={t("settings.themePresetLabel")}>
                <select
                  className="app-theme-select"
                  value={themeSelectValue}
                  disabled={themeBusy}
                  onChange={(event) => void handleThemePresetChange(event.target.value)}
                >
                  {themeSettings.activeThemeId === null ? (
                    <option value={themeDraftOptionValue}>{t("settings.themeDraftOption")}</option>
                  ) : null}
                  <option value={themeCreateOptionValue}>{t("settings.themeCreateOption")}</option>
                  <optgroup label={t("settings.themeBuiltInGroup")}>
                    {builtInThemePresets.map((themePreset) => (
                      <option key={themePreset.id} value={themePreset.id}>
                        {t(`settings.themePreset.${themePreset.id}`) !==
                        `settings.themePreset.${themePreset.id}`
                          ? t(`settings.themePreset.${themePreset.id}`)
                          : themePreset.name}
                      </option>
                    ))}
                  </optgroup>
                  {themeSettings.customThemes.length > 0 ? (
                    <optgroup label={t("settings.themeCustomGroup")}>
                      {themeSettings.customThemes.map((themePreset) => (
                        <option key={themePreset.id} value={themePreset.id}>
                          {themePreset.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
              </Field>
            </div>

            <ThemePreview themeSeed={themeSettings.draft} />
          </div>

          <div className="app-theme-grid">
            {themeColorFields.map((field) => (
              <ThemeColorFieldRow
                key={field}
                field={field}
                value={themeSettings.draft[field]}
                onChange={(nextField: ThemeColorField, value: string) =>
                  handleDraftChange(nextField, value)
                }
              />
            ))}
            <ThemeContrastRow
              value={themeSettings.draft.surfaceContrast}
              onChange={(value) => handleDraftChange("surfaceContrast", value)}
            />
          </div>
        </div>

        {isCreatingTheme ? (
          <div className="app-theme-save">
            <Field label={t("settings.themeNameLabel")}>
              <input
                value={customThemeName}
                maxLength={40}
                placeholder={t("settings.themeNamePlaceholder")}
                onChange={(event) => setCustomThemeName(event.target.value)}
              />
            </Field>

            <Button
              variant="secondary"
              disabled={themeBusy || customThemeName.trim().length === 0}
              onClick={() => void handleSaveTheme()}
            >
              {pendingAction === "settings:theme-save"
                ? t("settings.themeSaving")
                : t("settings.themeSave")}
            </Button>
          </div>
        ) : null}

        {saveError ? (
          <p className="app-settings-input-hint" role="alert">
            {saveError}
          </p>
        ) : null}
      </div>
    </SectionCard>
  );
}
