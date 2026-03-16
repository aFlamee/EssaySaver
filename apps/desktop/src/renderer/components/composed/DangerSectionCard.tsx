import "./danger-section.css";

import type { HTMLAttributes, ReactNode } from "react";

import { classNames } from "../ui/classNames";
import { SectionCard } from "./SectionCard";

type DangerSectionCardProps = {
  title: string;
  children: ReactNode;
} & HTMLAttributes<HTMLElement>;

export function DangerSectionCard({
  title,
  className,
  children,
  ...props
}: DangerSectionCardProps) {
  return (
    <SectionCard title={title} className={classNames("app-danger-section", className)} {...props}>
      {children}
    </SectionCard>
  );
}
