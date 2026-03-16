import { SectionCard } from "../../../../components/composed/SectionCard";
import { LogList } from "../../../../shared/components/LogList";
import { useI18n } from "../../../../shared/i18n/useI18n";

type ProjectMessagesCardProps = {
  errors: string[];
};

export function ProjectMessagesCard({ errors }: ProjectMessagesCardProps) {
  const { t } = useI18n();

  if (errors.length === 0) {
    return null;
  }

  return (
    <SectionCard title={t("projects.systemMessagesTitle")}>
      <LogList entries={errors} />
    </SectionCard>
  );
}
