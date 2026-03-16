import { useState } from "react";

import { getApplicationResetConfirmationText } from "@essaysaver/contracts";

import { DangerSectionCard } from "../../../../components/composed/DangerSectionCard";
import { Button } from "../../../../components/ui/Button";
import { Field } from "../../../../components/ui/Field";
import { useI18n } from "../../../../shared/i18n/useI18n";
import { useRendererStore } from "../../../../shared/state/appStore";
import { useExternalLinkAction } from "../../hooks/useExternalLinkAction";
import { githubAccessRemovalUrl, githubAccountDeletionUrl } from "../../utils/constants";
import { isResetConfirmationValid } from "../../utils/resetConfirmation";

type AdvancedSettingsDangerZoneSectionProps = {
  busyAction: string | null;
  onFactoryReset: () => void;
  onResetApplicationData: () => void;
};

export function AdvancedSettingsDangerZoneSection({
  busyAction,
  onFactoryReset,
  onResetApplicationData,
}: AdvancedSettingsDangerZoneSectionProps) {
  const { locale, t } = useI18n();
  const authSession = useRendererStore((store) => store.persisted.authSession);
  const { handleOpenLink, linkBusyUrl, linkError } = useExternalLinkAction();
  const [appResetConfirmation, setAppResetConfirmation] = useState("");
  const [factoryResetConfirmation, setFactoryResetConfirmation] = useState("");
  const resetConfirmationText = getApplicationResetConfirmationText(locale);
  const appResetConfirmed = isResetConfirmationValid(appResetConfirmation, locale);
  const factoryResetConfirmed = isResetConfirmationValid(factoryResetConfirmation, locale);

  return (
    <DangerSectionCard title={t("settings.resetTitle")}>
      <div className="app-danger-list">
        <article className="app-danger-action">
          <div className="app-danger-copy">
            <strong>{t("settings.resetAppTitle")}</strong>
            <p>{t("settings.resetAppBody")}</p>
          </div>

          <Field
            label={t("settings.resetConfirmationLabel", {
              confirmationText: resetConfirmationText,
            })}
          >
            <input
              value={appResetConfirmation}
              onChange={(event) => setAppResetConfirmation(event.target.value)}
              placeholder={resetConfirmationText}
              spellCheck={false}
            />
          </Field>

          <div className="app-inline-actions">
            <Button
              variant="danger"
              className="app-danger-button-secondary"
              disabled={!appResetConfirmed || busyAction !== null}
              onClick={() => void onResetApplicationData()}
            >
              {busyAction === "settings:reset-application-data"
                ? t("settings.resetAppBusy")
                : t("settings.resetAppAction")}
            </Button>
          </div>
        </article>

        <article className="app-danger-action">
          <div className="app-danger-copy">
            <strong>{t("settings.resetFactoryTitle")}</strong>
            <p>{t("settings.resetFactoryBody")}</p>
          </div>

          <Field
            label={t("settings.resetConfirmationLabel", {
              confirmationText: resetConfirmationText,
            })}
          >
            <input
              value={factoryResetConfirmation}
              onChange={(event) => setFactoryResetConfirmation(event.target.value)}
              placeholder={resetConfirmationText}
              spellCheck={false}
            />
          </Field>

          {!authSession ? (
            <p className="app-settings-input-hint">
              {t("settings.resetFactoryConnectionRequired")}
            </p>
          ) : null}

          <div className="app-inline-actions">
            <Button
              variant="danger"
              disabled={!authSession || !factoryResetConfirmed || busyAction !== null}
              onClick={() => void onFactoryReset()}
            >
              {busyAction === "settings:factory-reset"
                ? t("settings.resetFactoryBusy")
                : t("settings.resetFactoryAction")}
            </Button>
          </div>
        </article>
      </div>

      <div className="app-settings-help-list">
        <article className="app-settings-help-card">
          <div className="app-settings-help-copy">
            <strong>{t("settings.helpAccessTitle")}</strong>
            <p>{t("settings.helpAccessBody")}</p>
          </div>

          <ol className="app-settings-help-steps">
            <li>{t("settings.helpAccessStep1")}</li>
            <li>{t("settings.helpAccessStep2")}</li>
            <li>{t("settings.helpAccessStep3")}</li>
          </ol>

          <div className="app-inline-actions">
            <a
              className="app-link-button"
              href={githubAccessRemovalUrl}
              aria-disabled={linkBusyUrl !== null}
              onClick={(event) => {
                event.preventDefault();
                if (linkBusyUrl !== null) {
                  return;
                }

                void handleOpenLink(githubAccessRemovalUrl);
              }}
            >
              {linkBusyUrl === githubAccessRemovalUrl
                ? t("settings.opening")
                : t("settings.helpAccessAction")}
            </a>
          </div>
        </article>

        <article className="app-settings-help-card">
          <div className="app-settings-help-copy">
            <strong>{t("settings.helpDeleteTitle")}</strong>
            <p>{t("settings.helpDeleteBody")}</p>
          </div>

          <ol className="app-settings-help-steps">
            <li>{t("settings.helpDeleteStep1")}</li>
            <li>{t("settings.helpDeleteStep2")}</li>
            <li>{t("settings.helpDeleteStep3")}</li>
          </ol>

          <div className="app-inline-actions">
            <a
              className="app-link-button"
              href={githubAccountDeletionUrl}
              aria-disabled={linkBusyUrl !== null}
              onClick={(event) => {
                event.preventDefault();
                if (linkBusyUrl !== null) {
                  return;
                }

                void handleOpenLink(githubAccountDeletionUrl);
              }}
            >
              {linkBusyUrl === githubAccountDeletionUrl
                ? t("settings.opening")
                : t("settings.helpDeleteAction")}
            </a>
          </div>
        </article>
      </div>

      {linkError ? (
        <p className="app-settings-input-hint" role="alert">
          {linkError}
        </p>
      ) : null}
    </DangerSectionCard>
  );
}
