import { useMemo } from "react";

import {
  formatDateTime as formatDateTimeForLocale,
  formatSnapshotKind as formatSnapshotKindForLocale,
  t as translate,
} from "../../../shared/i18n";
import { useRendererStore } from "../state/appStore";

export function useI18n() {
  const locale = useRendererStore((store) => store.persisted.locale);

  return useMemo(
    () => ({
      locale,
      t: (key: string, params?: Record<string, string | number>) => translate(locale, key, params),
      formatDateTime: (value: Date | string, options?: Intl.DateTimeFormatOptions) =>
        formatDateTimeForLocale(locale, value, options),
      formatSnapshotKind: (kind: Parameters<typeof formatSnapshotKindForLocale>[1]) =>
        formatSnapshotKindForLocale(locale, kind),
    }),
    [locale],
  );
}
