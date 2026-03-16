import { SectionCard } from "../../../../components/composed/SectionCard";
import { Button } from "../../../../components/ui/Button";
import { Field } from "../../../../components/ui/Field";
import { useI18n } from "../../../../shared/i18n/useI18n";

type ManualBackupCardProps = {
  busyAction: string | null;
  manualMessage: string;
  projectActionsEnabled: boolean;
  projectId: string;
  onCreateSnapshot: (projectId: string) => Promise<void>;
  onManualMessageChange: (projectId: string, value: string) => void;
};

export function ManualBackupCard({
  busyAction,
  manualMessage,
  projectActionsEnabled,
  projectId,
  onCreateSnapshot,
  onManualMessageChange,
}: ManualBackupCardProps) {
  const { t } = useI18n();

  return (
    <SectionCard title={t("projects.manualBackupTitle")}>
      <Field label={t("projects.manualMessageLabel")}>
        <input
          value={manualMessage}
          onChange={(event) => onManualMessageChange(projectId, event.target.value)}
          placeholder={t("projects.manualMessagePlaceholder")}
        />
      </Field>

      <div className="app-inline-actions">
        <Button
          variant="primary"
          disabled={!projectActionsEnabled || busyAction !== null}
          onClick={() => void onCreateSnapshot(projectId)}
        >
          {t("common.save")}
        </Button>
      </div>
    </SectionCard>
  );
}
