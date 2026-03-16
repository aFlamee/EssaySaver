import type { HTMLAttributes, ReactNode } from "react";

import { classNames } from "./classNames";

type CardProps = {
  tone?: "default" | "glass";
  as?: "div" | "section" | "article";
  children: ReactNode;
} & HTMLAttributes<HTMLElement>;

export function Card({ tone = "default", as = "div", className, children, ...props }: CardProps) {
  const Component = as;

  return (
    <Component
      className={classNames("ui-card", tone === "glass" && "ui-card-glass", className)}
      {...props}
    >
      {children}
    </Component>
  );
}
