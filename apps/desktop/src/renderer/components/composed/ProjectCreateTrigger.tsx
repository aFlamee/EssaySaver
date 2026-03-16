import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef } from "react";

import { useI18n } from "../../shared/i18n/useI18n";
import { IconButton } from "../ui/IconButton";

type ProjectCreateTriggerProps = {
  children?: ReactNode;
  disabled?: boolean;
  expanded: boolean;
  onRequestClose: () => void;
  onToggle: () => void;
};

export function ProjectCreateTrigger({
  children,
  disabled = false,
  expanded,
  onRequestClose,
  onToggle,
}: ProjectCreateTriggerProps) {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!expanded) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) {
        return;
      }

      if (!rootRef.current?.contains(event.target)) {
        onRequestClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onRequestClose();
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [expanded, onRequestClose]);

  return (
    <div className="app-header-action-anchor app-header-action-anchor--create" ref={rootRef}>
      <IconButton
        aria-controls={expanded ? "project-create-surface" : undefined}
        aria-expanded={expanded}
        aria-haspopup="dialog"
        label={expanded ? t("projects.createTriggerClose") : t("projects.createTrigger")}
        variant="primary"
        disabled={disabled}
        onClick={onToggle}
      >
        <Plus aria-hidden="true" size={18} strokeWidth={2.2} />
      </IconButton>
      {children}
    </div>
  );
}
