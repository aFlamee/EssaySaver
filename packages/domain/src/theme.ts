import type { HexColor, ThemePreset, ThemeSeed, ThemeSettings } from "@essaysaver/contracts";

type RgbColor = {
  r: number;
  g: number;
  b: number;
};

type ThemePresetInput = Partial<Omit<ThemePreset, "seed">> & {
  seed?: Partial<ThemeSeed> | null;
};

type ThemeSettingsInput = Partial<Omit<ThemeSettings, "draft" | "customThemes">> & {
  draft?: Partial<ThemeSeed> | null;
  customThemes?: ThemePresetInput[] | null;
};

export type ResolvedTheme = {
  bg: string;
  bgGlow: string;
  surface: string;
  surfaceAlt: string;
  surfaceSoft: string;
  input: string;
  line: string;
  lineStrong: string;
  text: string;
  textMid: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentText: string;
  accentSurface: string;
  accentSurfaceStrong: string;
  focusRing: string;
  focusOutline: string;
  danger: string;
  dangerHover: string;
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  dangerTextMid: string;
  dangerTextMuted: string;
  dangerSurface: string;
  success: string;
  successMuted: string;
  warningBg: string;
  warningBorder: string;
  shadowCard: string;
  shadowSoft: string;
};

export const defaultThemeSeed: ThemeSeed = {
  accent: "#c48b3f",
  background: "#141210",
  surface: "#1e1a17",
  surfaceContrast: 50,
};

export const builtInThemePresets: ThemePreset[] = [
  {
    id: "standard",
    name: "Standard",
    seed: defaultThemeSeed,
  },
  {
    id: "graphit",
    name: "Graphit",
    seed: {
      accent: "#6f88c8",
      background: "#14181d",
      surface: "#20262d",
      surfaceContrast: 50,
    },
  },
  {
    id: "sand",
    name: "Sand",
    seed: {
      accent: "#cb7b4f",
      background: "#f3ede4",
      surface: "#fffaf2",
      surfaceContrast: 50,
    },
  },
  {
    id: "tannengruen",
    name: "Tannengrün",
    seed: {
      accent: "#7cb26a",
      background: "#111715",
      surface: "#1b2621",
      surfaceContrast: 50,
    },
  },
  {
    id: "nachtblau",
    name: "Nachtblau",
    seed: {
      accent: "#84a8ff",
      background: "#101522",
      surface: "#182033",
      surfaceContrast: 50,
    },
  },
];

export const defaultThemeSettings: ThemeSettings = {
  activeThemeId: "standard",
  draft: defaultThemeSeed,
  customThemes: [],
};

export function normalizeThemeSeed(themeSeed: Partial<ThemeSeed> | null | undefined): ThemeSeed {
  return {
    accent: normalizeHexColor(themeSeed?.accent, defaultThemeSeed.accent),
    background: normalizeHexColor(themeSeed?.background, defaultThemeSeed.background),
    surface: normalizeHexColor(themeSeed?.surface, defaultThemeSeed.surface),
    surfaceContrast: normalizeSurfaceContrast(
      themeSeed?.surfaceContrast,
      defaultThemeSeed.surfaceContrast,
    ),
  };
}

export function normalizeThemeSettings(
  themeSettings: ThemeSettingsInput | null | undefined,
): ThemeSettings {
  const customThemes =
    Array.isArray(themeSettings?.customThemes) && themeSettings.customThemes.length > 0
      ? themeSettings.customThemes.flatMap((themePreset) => {
          const id = typeof themePreset?.id === "string" ? themePreset.id.trim() : "";
          const name = typeof themePreset?.name === "string" ? themePreset.name.trim() : "";

          if (!id || !name) {
            return [];
          }

          return [
            {
              id,
              name,
              seed: normalizeThemeSeed(themePreset.seed),
            },
          ];
        })
      : [];
  const dedupedCustomThemes = customThemes.filter(
    (themePreset, index) =>
      customThemes.findIndex((entry) => entry.id === themePreset.id) === index,
  );
  const draft = normalizeThemeSeed(themeSettings?.draft);

  return {
    activeThemeId: findMatchingThemeId(draft, dedupedCustomThemes),
    draft,
    customThemes: dedupedCustomThemes,
  };
}

export function findMatchingThemeId(draft: ThemeSeed, customThemes: ThemePreset[]): string | null {
  const themePreset = findThemePresetBySeed(draft, customThemes);
  return themePreset?.id ?? null;
}

export function findThemePresetById(
  themeId: string,
  customThemes: ThemePreset[],
): ThemePreset | null {
  return (
    builtInThemePresets.find((themePreset) => themePreset.id === themeId) ??
    customThemes.find((themePreset) => themePreset.id === themeId) ??
    null
  );
}

export function findThemePresetBySeed(
  draft: ThemeSeed,
  customThemes: ThemePreset[],
): ThemePreset | null {
  const normalizedDraft = normalizeThemeSeed(draft);
  return (
    builtInThemePresets.find((themePreset) => themeSeedsEqual(themePreset.seed, normalizedDraft)) ??
    customThemes.find((themePreset) => themeSeedsEqual(themePreset.seed, normalizedDraft)) ??
    null
  );
}

export function applyThemePresetToSettings(
  currentThemeSettings: ThemeSettings,
  themeId: string,
  missingThemeMessage = "The selected theme could not be found.",
): ThemeSettings {
  const themePreset = findThemePresetById(themeId, currentThemeSettings.customThemes);
  if (!themePreset) {
    throw new Error(missingThemeMessage);
  }

  return normalizeThemeSettings({
    ...currentThemeSettings,
    activeThemeId: themePreset.id,
    draft: themePreset.seed,
  });
}

export function updateThemeDraftSettings(
  currentThemeSettings: ThemeSettings,
  draft: ThemeSeed,
): ThemeSettings {
  return normalizeThemeSettings({
    ...currentThemeSettings,
    draft,
  });
}

export function addCustomTheme(
  currentThemeSettings: ThemeSettings,
  customTheme: ThemePreset,
): ThemeSettings {
  return normalizeThemeSettings({
    ...currentThemeSettings,
    activeThemeId: customTheme.id,
    draft: customTheme.seed,
    customThemes: [...currentThemeSettings.customThemes, customTheme],
  });
}

export function themeSeedsEqual(left: ThemeSeed, right: ThemeSeed): boolean {
  return (
    normalizeHexColor(left.accent, defaultThemeSeed.accent) ===
      normalizeHexColor(right.accent, defaultThemeSeed.accent) &&
    normalizeHexColor(left.background, defaultThemeSeed.background) ===
      normalizeHexColor(right.background, defaultThemeSeed.background) &&
    normalizeHexColor(left.surface, defaultThemeSeed.surface) ===
      normalizeHexColor(right.surface, defaultThemeSeed.surface) &&
    normalizeSurfaceContrast(left.surfaceContrast, defaultThemeSeed.surfaceContrast) ===
      normalizeSurfaceContrast(right.surfaceContrast, defaultThemeSeed.surfaceContrast)
  );
}

export function buildResolvedTheme(themeSeed: ThemeSeed): ResolvedTheme {
  const draft = normalizeThemeSeed(themeSeed);
  const background = parseHexColor(draft.background);
  const surfaceTint = parseHexColor(draft.surface);
  const accent = parseHexColor(draft.accent);
  const contrastStrength = draft.surfaceContrast / 100;
  const isDarkMode = getRelativeLuminance(background) < 0.32;
  const surfaceWeight = interpolate(
    isDarkMode ? 0.14 : 0.1,
    isDarkMode ? 0.42 : 0.34,
    contrastStrength,
  );
  const surfaceAltWeight = interpolate(
    surfaceWeight + 0.06,
    surfaceWeight + 0.12,
    contrastStrength,
  );
  const inputWeight = interpolate(surfaceWeight + 0.1, surfaceAltWeight + 0.08, contrastStrength);
  const surfaceBase = mixColors(background, surfaceTint, surfaceWeight);
  const surfaceAltBase = mixColors(background, surfaceTint, surfaceAltWeight);
  const inputBase = mixColors(background, surfaceTint, inputWeight);
  const text = pickReadableText([background, surfaceBase, surfaceAltBase, inputBase]);
  const textMid = mixColors(text, background, isDarkMode ? 0.24 : 0.32);
  const textMuted = mixColors(text, background, isDarkMode ? 0.42 : 0.5);
  const line = mixColors(surfaceAltBase, text, interpolate(0.1, 0.2, contrastStrength));
  const lineStrong = mixColors(surfaceAltBase, text, interpolate(0.18, 0.32, contrastStrength));
  const accentHover = isDarkMode ? lightenColor(accent, 0.08) : darkenColor(accent, 0.08);
  const accentText = pickReadableText([accent, mixColors(accent, background, 0.14)]);
  const accentSurface = mixColors(surfaceAltBase, accent, isDarkMode ? 0.26 : 0.2);
  const accentSurfaceStrong = mixColors(surfaceAltBase, accent, isDarkMode ? 0.38 : 0.32);
  const danger = parseHexColor("#7f3135");
  const success = parseHexColor("#5cb87a");
  const warning = parseHexColor("#c48b3f");
  const dangerSurfaceBase = mixColors(background, danger, isDarkMode ? 0.11 : 0.09);
  const dangerBgBase = mixColors(surfaceAltBase, danger, isDarkMode ? 0.22 : 0.18);
  const dangerBorder = mixColors(dangerSurfaceBase, danger, isDarkMode ? 0.28 : 0.24);
  const dangerText = pickReadableText([dangerSurfaceBase, dangerBgBase, danger]);
  const dangerTextMid = mixColors(dangerText, dangerSurfaceBase, isDarkMode ? 0.18 : 0.26);
  const dangerTextMuted = mixColors(dangerText, dangerSurfaceBase, isDarkMode ? 0.34 : 0.42);
  const warningBg = mixColors(surfaceAltBase, warning, isDarkMode ? 0.24 : 0.18);
  const warningBorder = mixColors(warning, text, isDarkMode ? 0.22 : 0.12);
  const successMuted = mixColors(surfaceAltBase, success, isDarkMode ? 0.24 : 0.18);
  const surfaceAlpha = interpolate(
    isDarkMode ? 0.01 : 0.01,
    isDarkMode ? 0.04 : 0.05,
    contrastStrength,
  );
  const surfaceAltAlpha = Math.min(0.08, surfaceAlpha + 0.02);
  const surfaceSoftAlpha = Math.max(0.01, surfaceAlpha);
  const inputAlpha = Math.min(0.14, surfaceAltAlpha + 0.03);

  return {
    bg: toHexColor(background),
    bgGlow: toRgbaString(accent, isDarkMode ? 0.16 : 0.09),
    surface: toRgbaString(surfaceBase, surfaceAlpha),
    surfaceAlt: toRgbaString(surfaceAltBase, surfaceAltAlpha),
    surfaceSoft: toRgbaString(surfaceBase, surfaceSoftAlpha),
    input: toRgbaString(inputBase, inputAlpha),
    line: toRgbaString(line, isDarkMode ? 0.14 : 0.08),
    lineStrong: toRgbaString(lineStrong, isDarkMode ? 0.22 : 0.12),
    text: toHexColor(text),
    textMid: toHexColor(textMid),
    textMuted: toHexColor(textMuted),
    accent: toHexColor(accent),
    accentHover: toHexColor(accentHover),
    accentText: toHexColor(accentText),
    accentSurface: toRgbaString(accentSurface, isDarkMode ? 0.44 : 0.34),
    accentSurfaceStrong: toRgbaString(accentSurfaceStrong, isDarkMode ? 0.64 : 0.48),
    focusRing: toRgbaString(accent, isDarkMode ? 0.22 : 0.18),
    focusOutline: toRgbaString(accent, isDarkMode ? 0.56 : 0.48),
    danger: toHexColor(danger),
    dangerHover: toHexColor(isDarkMode ? lightenColor(danger, 0.04) : darkenColor(danger, 0.04)),
    dangerBg: toHexColor(dangerBgBase),
    dangerBorder: toHexColor(dangerBorder),
    dangerText: toHexColor(dangerText),
    dangerTextMid: toHexColor(dangerTextMid),
    dangerTextMuted: toHexColor(dangerTextMuted),
    dangerSurface: toHexColor(dangerSurfaceBase),
    success: toHexColor(success),
    successMuted: toRgbaString(successMuted, isDarkMode ? 0.34 : 0.24),
    warningBg: toRgbaString(warningBg, isDarkMode ? 0.54 : 0.44),
    warningBorder: toHexColor(warningBorder),
    shadowCard: "none",
    shadowSoft: "none",
  };
}

function normalizeHexColor(value: unknown, fallback: HexColor): HexColor {
  if (typeof value !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value)) {
    return fallback;
  }

  return value.toLowerCase() as HexColor;
}

function parseHexColor(color: HexColor): RgbColor {
  const normalizedColor = color.slice(1);

  return {
    r: Number.parseInt(normalizedColor.slice(0, 2), 16),
    g: Number.parseInt(normalizedColor.slice(2, 4), 16),
    b: Number.parseInt(normalizedColor.slice(4, 6), 16),
  };
}

function toHexColor(color: RgbColor): HexColor {
  return `#${toHexSegment(color.r)}${toHexSegment(color.g)}${toHexSegment(color.b)}` as HexColor;
}

function toHexSegment(channel: number): string {
  return clampChannel(channel).toString(16).padStart(2, "0");
}

function clampChannel(channel: number): number {
  return Math.min(255, Math.max(0, Math.round(channel)));
}

function mixColors(left: RgbColor, right: RgbColor, rightWeight: number): RgbColor {
  const weight = clampUnit(rightWeight);
  const leftWeight = 1 - weight;

  return {
    r: left.r * leftWeight + right.r * weight,
    g: left.g * leftWeight + right.g * weight,
    b: left.b * leftWeight + right.b * weight,
  };
}

function lightenColor(color: RgbColor, amount: number): RgbColor {
  return mixColors(color, { r: 255, g: 255, b: 255 }, amount);
}

function darkenColor(color: RgbColor, amount: number): RgbColor {
  return mixColors(color, { r: 0, g: 0, b: 0 }, amount);
}

function toRgbaString(color: RgbColor, alpha: number): string {
  return `rgba(${clampChannel(color.r)}, ${clampChannel(color.g)}, ${clampChannel(color.b)}, ${clampUnit(alpha)})`;
}

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, Number(value.toFixed(4))));
}

function normalizeSurfaceContrast(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(100, Math.max(0, Math.round(value)));
}

function pickReadableText(backgrounds: RgbColor[]): RgbColor {
  const lightText = parseHexColor("#f4efe6");
  const darkText = parseHexColor("#171412");
  const lightScore = getMinimumContrast(backgrounds, lightText);
  const darkScore = getMinimumContrast(backgrounds, darkText);

  return lightScore >= darkScore ? lightText : darkText;
}

function getMinimumContrast(backgrounds: RgbColor[], textColor: RgbColor): number {
  return backgrounds.reduce((lowestContrast, background) => {
    return Math.min(lowestContrast, getContrastRatio(background, textColor));
  }, Number.POSITIVE_INFINITY);
}

function getContrastRatio(left: RgbColor, right: RgbColor): number {
  const leftLuminance = getRelativeLuminance(left);
  const rightLuminance = getRelativeLuminance(right);
  const lighter = Math.max(leftLuminance, rightLuminance);
  const darker = Math.min(leftLuminance, rightLuminance);

  return (lighter + 0.05) / (darker + 0.05);
}

function getRelativeLuminance(color: RgbColor): number {
  const red = normalizeLuminanceChannel(color.r);
  const green = normalizeLuminanceChannel(color.g);
  const blue = normalizeLuminanceChannel(color.b);

  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function normalizeLuminanceChannel(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function interpolate(min: number, max: number, strength: number): number {
  return min + (max - min) * clampUnit(strength);
}
