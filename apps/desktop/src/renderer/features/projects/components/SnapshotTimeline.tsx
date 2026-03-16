import { useEffect, useMemo, useState } from "react";

import type { Project, Snapshot } from "@essaysaver/contracts";

import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { Pagination } from "../../../components/ui/Pagination";
import { useI18n } from "../../../shared/i18n/useI18n";
import "./projects.css";

const SNAPSHOTS_PER_PAGE = 7;

type SnapshotTimelineProps = {
  busyAction: string | null;
  project: Project;
  projectActionsEnabled: boolean;
  snapshots: Snapshot[];
  onRestore: (projectId: string, snapshotId: string) => Promise<void>;
};

export function SnapshotTimeline({
  busyAction,
  project,
  projectActionsEnabled,
  snapshots,
  onRestore,
}: SnapshotTimelineProps) {
  const { formatDateTime, formatSnapshotKind, t } = useI18n();
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(snapshots.length / SNAPSHOTS_PER_PAGE));

  useEffect(() => {
    setCurrentPage(1);
  }, [project.id]);

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  const visibleSnapshots = useMemo(() => {
    const startIndex = (currentPage - 1) * SNAPSHOTS_PER_PAGE;
    return snapshots.slice(startIndex, startIndex + SNAPSHOTS_PER_PAGE);
  }, [currentPage, snapshots]);

  if (snapshots.length === 0) {
    return <p className="app-empty-copy">{t("projects.noBackups")}</p>;
  }

  return (
    <div className="app-snapshot-list">
      {visibleSnapshots.map((snapshot) => (
        <Card key={snapshot.id} as="article" className="app-snapshot-row">
          <div className="app-snapshot-copy">
            <div className="app-snapshot-heading">
              <strong>{snapshot.message}</strong>
              <span className="app-kind-label">{formatSnapshotKind(snapshot.kind)}</span>
            </div>
            <p>{formatDateTime(snapshot.createdAt)}</p>
          </div>

          <Button
            className="app-snapshot-restore-button"
            variant="ghost"
            disabled={!projectActionsEnabled || busyAction !== null}
            onClick={() => void onRestore(project.id, snapshot.id)}
          >
            {t("projects.restore")}
          </Button>
        </Card>
      ))}

      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
    </div>
  );
}
