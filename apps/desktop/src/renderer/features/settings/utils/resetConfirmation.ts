import type { AppLocale } from "@essaysaver/contracts";
import { getApplicationResetConfirmationText } from "@essaysaver/contracts";

export function isResetConfirmationValid(value: string, locale: AppLocale): boolean {
  return value.trim() === getApplicationResetConfirmationText(locale);
}
