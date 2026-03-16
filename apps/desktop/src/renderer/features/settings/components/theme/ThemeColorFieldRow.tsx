import { useCallback, useEffect, useMemo, useState } from "react";

import { useI18n } from "../../../../shared/i18n/useI18n";
import { themeColorFields } from "../../utils/constants";

export type ThemeColorField = (typeof themeColorFields)[number];

function getThemeFieldCopy(
  t: (key: string, params?: Record<string, string | number>) => string,
): Record<
  ThemeColorField,
  {
    title: string;
    description: string;
  }
> {
  return {
    accent: {
      title: t("settings.themeAccentTitle"),
      description: t("settings.themeAccentDescription"),
    },
    background: {
      title: t("settings.themeBackgroundTitle"),
      description: t("settings.themeBackgroundDescription"),
    },
    surface: {
      title: t("settings.themeSurfaceTitle"),
      description: t("settings.themeSurfaceDescription"),
    },
  };
}

type ThemeColorFieldRowProps = {
  field: ThemeColorField;
  value: string;
  onChange: (field: ThemeColorField, value: string) => void;
};

export function ThemeColorFieldRow({ field, value, onChange }: ThemeColorFieldRowProps) {
  const { t } = useI18n();
  const themeFieldCopy = useMemo(() => getThemeFieldCopy(t), [t]);
  const copy = themeFieldCopy[field];
  const [rawValue, setRawValue] = useState(value.toUpperCase());

  useEffect(() => {
    setRawValue(value.toUpperCase());
  }, [value]);

  const handleTextChange = useCallback(
    (nextValue: string) => {
      setRawValue(nextValue.toUpperCase());

      if (/^#[0-9A-Fa-f]{6}$/.test(nextValue)) {
        onChange(field, nextValue);
      }
    },
    [field, onChange],
  );

  return (
    <div className="app-theme-color-row">
      <div className="app-theme-color-copy">
        <strong>{copy.title}</strong>
        <span>{copy.description}</span>
      </div>

      <div className="app-theme-color-control">
        <label className="app-theme-color-picker-label">
          <input
            className="app-theme-color-input"
            type="color"
            aria-label={t("settings.themeColorPicker", { title: copy.title })}
            value={value}
            onChange={(event) => onChange(field, event.target.value)}
          />
        </label>
        <input
          className="app-theme-color-value-input"
          type="text"
          aria-label={t("settings.themeColorHex", { title: copy.title })}
          value={rawValue}
          onChange={(event) => handleTextChange(event.target.value)}
          onBlur={() => setRawValue(value.toUpperCase())}
          maxLength={7}
        />
      </div>
    </div>
  );
}
