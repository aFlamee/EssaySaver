import type { AppState } from "@essaysaver/contracts";

import { classNames } from "../../../../components/ui/classNames";
import { useI18n } from "../../../../shared/i18n/useI18n";

type BackupProjectTableProps = {
  allProjectsSelected: boolean;
  backupBusy: boolean;
  projects: AppState["projects"];
  selectedProjectIds: Set<string>;
  onToggleAllProjects: (selected: boolean) => Promise<void>;
  onToggleProject: (projectId: string, selected: boolean) => Promise<void>;
};

export function BackupProjectTable({
  allProjectsSelected,
  backupBusy,
  projects,
  selectedProjectIds,
  onToggleAllProjects,
  onToggleProject,
}: BackupProjectTableProps) {
  const { t } = useI18n();

  return (
    <table
      className="app-settings-project-table"
      role="group"
      aria-label={t("settings.backupsProjectsTable")}
      aria-busy={backupBusy}
    >
      <thead>
        <tr className="app-settings-project-table-head-row">
          <th className="app-settings-project-table-th">
            <label className="app-settings-table-toggle">
              <input
                className="app-settings-checkbox"
                type="checkbox"
                checked={allProjectsSelected}
                disabled={backupBusy}
                onChange={(event) => void onToggleAllProjects(event.target.checked)}
              />
              <span>{t("settings.backupsAllProjects")}</span>
            </label>
          </th>
        </tr>
      </thead>
      {projects.length > 0 ? (
        <tbody>
          {projects.map((project) => (
            <tr
              key={project.id}
              className={classNames(
                "app-settings-project-table-row",
                selectedProjectIds.has(project.id) && "app-settings-project-table-row--checked",
              )}
            >
              <td className="app-settings-project-table-td">
                <label className="app-settings-table-toggle">
                  <input
                    className="app-settings-checkbox"
                    type="checkbox"
                    checked={selectedProjectIds.has(project.id)}
                    disabled={backupBusy}
                    onChange={(event) => void onToggleProject(project.id, event.target.checked)}
                  />
                  <span>{project.name}</span>
                </label>
              </td>
            </tr>
          ))}
        </tbody>
      ) : null}
    </table>
  );
}
