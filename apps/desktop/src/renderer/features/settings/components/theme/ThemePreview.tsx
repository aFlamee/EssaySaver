import type { ThemeSeed } from "@essaysaver/contracts";

import { useI18n } from "../../../../shared/i18n/useI18n";
import { getThemePreviewStyle } from "../../../../shared/theme/applyTheme";

type ThemePreviewProps = {
  themeSeed: ThemeSeed;
};

export function ThemePreview({ themeSeed }: ThemePreviewProps) {
  const { t } = useI18n();

  return (
    <div className="app-theme-preview" style={getThemePreviewStyle(themeSeed)}>
      <div className="app-theme-preview-shell">
        <div className="app-theme-preview-topbar">
          <div className="app-theme-preview-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="app-theme-preview-tag">{t("settings.themePreviewLabel")}</div>
        </div>

        <div className="app-theme-preview-body">
          <article className="app-theme-preview-card">
            <strong>{t("settings.themePreviewTitle")}</strong>
            <p>{t("settings.themePreviewBody")}</p>
            <div className="app-theme-preview-input" aria-hidden="true" />
            <div className="app-theme-preview-actions">
              <div className="app-theme-preview-button">{t("settings.themePreviewAction")}</div>
              <span className="app-theme-preview-meta">{t("settings.themePreviewMeta")}</span>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
