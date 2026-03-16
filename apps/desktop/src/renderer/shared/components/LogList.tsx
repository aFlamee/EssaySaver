import { Card } from "../../components/ui/Card";
import { useI18n } from "../i18n/useI18n";

type LogListProps = {
  entries: string[];
};

export function LogList({ entries }: LogListProps) {
  const { t } = useI18n();
  const items = entries.length > 0 ? entries : [t("logs.empty")];

  return (
    <div className="app-log-list">
      {items.map((entry) => (
        <Card key={entry} className="app-log-row">
          {entry}
        </Card>
      ))}
    </div>
  );
}
