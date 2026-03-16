import type { ReactNode } from "react";

import { classNames } from "./classNames";

type SectionHeaderProps = {
  title: string;
  actions?: ReactNode | undefined;
  className?: string | undefined;
};

export function SectionHeader({ title, actions, className }: SectionHeaderProps) {
  return (
    <div className={classNames("ui-section-header", className)}>
      <div className="ui-section-header-copy">
        <h2 className="ui-section-header-title">{title}</h2>
      </div>
      {actions ? <div className="ui-section-header-actions">{actions}</div> : null}
    </div>
  );
}
