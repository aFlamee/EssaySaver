import { useI18n } from "../../../../shared/i18n/useI18n";

type ThemeContrastRowProps = {
  value: number;
  onChange: (value: number) => void;
};

export function ThemeContrastRow({ value, onChange }: ThemeContrastRowProps) {
  const { t } = useI18n();

  return (
    <div className="app-theme-contrast-row">
      <div className="app-theme-color-copy">
        <strong>{t("settings.themeContrastTitle")}</strong>
        <span>{t("settings.themeContrastDescription")}</span>
      </div>

      <div className="app-theme-contrast-control">
        <input
          className="app-theme-contrast-input"
          type="range"
          min={0}
          max={100}
          step={1}
          aria-label={t("settings.themeContrastAria")}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <span className="app-theme-contrast-value">{value}</span>
      </div>
    </div>
  );
}
