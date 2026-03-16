import type { CSSProperties } from "react";

import type { ThemeSeed } from "@essaysaver/contracts";
import { buildResolvedTheme } from "@essaysaver/domain";

type StyleTarget = {
  setProperty: (property: string, value: string) => void;
};

export function getThemeCssVariables(themeSeed: ThemeSeed): Record<string, string> {
  const resolvedTheme = buildResolvedTheme(themeSeed);

  return {
    "--color-bg": resolvedTheme.bg,
    "--color-bg-glow": resolvedTheme.bgGlow,
    "--color-surface": resolvedTheme.surface,
    "--color-surface-alt": resolvedTheme.surfaceAlt,
    "--color-surface-soft": resolvedTheme.surfaceSoft,
    "--color-input": resolvedTheme.input,
    "--color-line": resolvedTheme.line,
    "--color-line-strong": resolvedTheme.lineStrong,
    "--color-text": resolvedTheme.text,
    "--color-text-mid": resolvedTheme.textMid,
    "--color-text-muted": resolvedTheme.textMuted,
    "--color-accent": resolvedTheme.accent,
    "--color-accent-hover": resolvedTheme.accentHover,
    "--color-accent-text": resolvedTheme.accentText,
    "--color-accent-surface": resolvedTheme.accentSurface,
    "--color-accent-surface-strong": resolvedTheme.accentSurfaceStrong,
    "--color-focus-ring": resolvedTheme.focusRing,
    "--color-focus-outline": resolvedTheme.focusOutline,
    "--color-danger": resolvedTheme.danger,
    "--color-danger-hover": resolvedTheme.dangerHover,
    "--color-danger-bg": resolvedTheme.dangerBg,
    "--color-danger-border": resolvedTheme.dangerBorder,
    "--color-danger-text": resolvedTheme.dangerText,
    "--color-danger-text-mid": resolvedTheme.dangerTextMid,
    "--color-danger-text-muted": resolvedTheme.dangerTextMuted,
    "--color-danger-surface": resolvedTheme.dangerSurface,
    "--color-success": resolvedTheme.success,
    "--color-success-muted": resolvedTheme.successMuted,
    "--color-warning-bg": resolvedTheme.warningBg,
    "--color-warning-border": resolvedTheme.warningBorder,
    "--shadow-card": resolvedTheme.shadowCard,
    "--shadow-soft": resolvedTheme.shadowSoft,
  };
}

export function applyThemeToStyleTarget(themeSeed: ThemeSeed, styleTarget: StyleTarget): void {
  const themeCssVariables = getThemeCssVariables(themeSeed);

  for (const [property, value] of Object.entries(themeCssVariables)) {
    styleTarget.setProperty(property, value);
  }
}

export function getThemePreviewStyle(themeSeed: ThemeSeed): CSSProperties {
  return getThemeCssVariables(themeSeed) as CSSProperties;
}
