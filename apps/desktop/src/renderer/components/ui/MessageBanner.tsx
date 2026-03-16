import type { HTMLAttributes, ReactNode } from "react";

import { classNames } from "./classNames";

type MessageBannerProps = {
  tone?: "default" | "warning" | "error";
  title?: string;
  children: ReactNode;
} & HTMLAttributes<HTMLDivElement>;

export function MessageBanner({
  tone = "default",
  title,
  className,
  children,
  ...props
}: MessageBannerProps) {
  return (
    <div
      className={classNames(
        "ui-message-banner",
        tone !== "default" && `ui-message-banner-${tone}`,
        className,
      )}
      {...props}
    >
      {title ? <strong className="ui-message-banner-title">{title}</strong> : null}
      <div className="ui-message-banner-content">{children}</div>
    </div>
  );
}
