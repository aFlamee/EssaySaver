import { SectionCard } from "../../../../components/composed/SectionCard";
import { Field } from "../../../../components/ui/Field";
import { useI18n } from "../../../../shared/i18n/useI18n";
import { useRendererStore } from "../../../../shared/state/appStore";
import { useLocaleSettings } from "../../hooks/useLocaleSettings";

export function LanguageSettingsSection() {
  const { t } = useI18n();
  const locale = useRendererStore((store) => store.persisted.locale);
  const { handleLocaleChange, pendingAction, saveError } = useLocaleSettings(locale);

  return (
    <SectionCard title={t("settings.languageTitle")}>
      <div className="app-settings-stack">
        <Field label={t("settings.languageLabel")}>
          <select
            className="app-theme-select"
            value={locale}
            disabled={pendingAction}
            onChange={(event) => void handleLocaleChange(event.target.value as typeof locale)}
          >
            <option value="de">{t("settings.languageOptionDe")}</option>
            <option value="en">{t("settings.languageOptionEn")}</option>
          </select>
        </Field>
        {pendingAction ? (
          <p className="app-settings-input-hint">{t("settings.languageSaving")}</p>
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
