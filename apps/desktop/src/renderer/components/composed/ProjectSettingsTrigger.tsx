import { Settings2 } from "lucide-react";
import type { ComponentProps } from "react";

import { useI18n } from "../../shared/i18n/useI18n";
import { IconButton } from "../ui/IconButton";

type ProjectSettingsTriggerProps = Omit<ComponentProps<typeof IconButton>, "children" | "label">;

export function ProjectSettingsTrigger(props: ProjectSettingsTriggerProps) {
  const { t } = useI18n();

  return (
    <IconButton label={t("projects.settingsTrigger")} {...props}>
      <Settings2 aria-hidden="true" size={18} strokeWidth={1.8} />
    </IconButton>
  );
}
