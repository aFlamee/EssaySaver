import type { ReactNode } from "react";

import { BackButton } from "../ui/BackButton";

export type ViewChromeConfig = {
  brandAction?: ReactNode | undefined;
  backAction?:
    | {
        label: string;
        onClick: () => void;
        disabled?: boolean | undefined;
      }
    | undefined;
  title: string;
  headerActions?: ReactNode | undefined;
  floatingAction?: ReactNode | undefined;
};

type AppHeaderProps = {
  config: ViewChromeConfig;
};

export function AppHeader({ config }: AppHeaderProps) {
  return (
    <header className="app-shell-header">
      {config.floatingAction ? (
        <div className="app-shell-header-floating-action">{config.floatingAction}</div>
      ) : null}

      <div className="app-shell-header-row app-shell-header-row--brand">
        <div className="app-shell-header-slot app-shell-header-slot--brand">
          <p className="app-brand-mark">EssaySaver</p>
        </div>
        <div className="app-shell-header-slot app-shell-header-slot--brand-action">
          {config.brandAction}
        </div>
      </div>

      <div className="app-shell-header-row app-shell-header-row--back">
        <div className="app-shell-header-slot app-shell-header-slot--back">
          {config.backAction ? (
            <BackButton disabled={config.backAction.disabled} onClick={config.backAction.onClick}>
              {config.backAction.label}
            </BackButton>
          ) : null}
        </div>
        <div
          aria-hidden="true"
          className="app-shell-header-slot app-shell-header-slot--back-spacer"
        />
      </div>

      <div className="app-shell-header-row app-shell-header-row--title">
        <div className="app-shell-header-slot app-shell-header-slot--title">
          <h1 className="app-view-title">{config.title}</h1>
        </div>
        <div className="app-shell-header-slot app-shell-header-slot--header-actions">
          {config.headerActions}
        </div>
      </div>
    </header>
  );
}
