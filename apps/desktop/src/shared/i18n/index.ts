import type { AppLocale, Snapshot } from "@essaysaver/contracts";

import de from "./de.json";
import en from "./en.json";

type TranslationParameters = Record<string, string | number>;

const dictionaries: Record<AppLocale, Record<string, string>> = {
  de,
  en,
};

export function normalizeLocale(locale: string | null | undefined): AppLocale {
  if (!locale) {
    return "en";
  }

  const normalized = locale.trim().toLowerCase();
  if (normalized.startsWith("de")) {
    return "de";
  }

  if (normalized.startsWith("en")) {
    return "en";
  }

  return "en";
}

export function getDictionary(locale: AppLocale): Record<string, string> {
  return dictionaries[locale];
}

export function t(locale: AppLocale, key: string, params?: TranslationParameters): string {
  const template = dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
  if (!params) {
    return template;
  }

  return template.replace(/\{\{(\w+)\}\}/g, (_match, placeholder: string) => {
    const value = params[placeholder];
    return value === undefined ? "" : String(value);
  });
}

export function getIntlLocale(locale: AppLocale): string {
  return locale === "de" ? "de-DE" : "en-US";
}

export function formatDateTime(
  locale: AppLocale,
  value: Date | string,
  options: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    timeStyle: "short",
  },
): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(getIntlLocale(locale), options).format(date);
}

export function formatSnapshotKind(locale: AppLocale, kind: Snapshot["kind"]): string {
  switch (kind) {
    case "automatic":
      return t(locale, "snapshot.kind.automatic");
    case "manual":
      return t(locale, "snapshot.kind.manual");
    case "restore":
      return t(locale, "snapshot.kind.restore");
    case "restore-protection":
      return t(locale, "snapshot.kind.restoreProtection");
  }
}
