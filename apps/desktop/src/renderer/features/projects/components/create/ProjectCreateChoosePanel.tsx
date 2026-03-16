import { ChoiceCardButton } from "../../../../components/composed/ChoiceCardButton";
import { Button } from "../../../../components/ui/Button";
import { useI18n } from "../../../../shared/i18n/useI18n";
import type { CreateMode } from "../../types";

type ProjectCreateChoosePanelProps = {
  busyAction: string | null;
  projectActionsEnabled: boolean;
  onClose: () => void;
  onSelectMode: (nextMode: CreateMode) => void;
};

export function ProjectCreateChoosePanel({
  busyAction,
  projectActionsEnabled,
  onClose,
  onSelectMode,
}: ProjectCreateChoosePanelProps) {
  const { t } = useI18n();

  return (
    <>
      <div className="app-create-surface-header">
        <div className="app-create-surface-copy">
          <h2 className="app-create-surface-title">{t("projects.createChooseTitle")}</h2>
          <p className="app-create-surface-description">{t("projects.createChooseDescription")}</p>
        </div>
        <Button variant="ghost" disabled={busyAction !== null} onClick={onClose}>
          {t("common.close")}
        </Button>
      </div>

      <div className="app-choice-list app-create-surface-choice-list">
        <ChoiceCardButton
          title={t("projects.createNewCardTitle")}
          description={t("projects.createNewCardDescription")}
          disabled={!projectActionsEnabled || busyAction !== null}
          onClick={() => onSelectMode("new")}
        />
        <ChoiceCardButton
          title={t("projects.createImportCardTitle")}
          description={t("projects.createImportCardDescription")}
          disabled={!projectActionsEnabled || busyAction !== null}
          onClick={() => onSelectMode("import")}
        />
      </div>
    </>
  );
}
