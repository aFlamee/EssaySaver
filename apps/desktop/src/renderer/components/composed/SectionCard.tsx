import type { HTMLAttributes, ReactNode } from "react";

import { Card } from "../ui/Card";
import { SectionHeader } from "../ui/SectionHeader";

type SectionCardProps = {
  title: string;
  actions?: ReactNode | undefined;
  tone?: "default" | "glass";
  children: ReactNode;
} & HTMLAttributes<HTMLElement>;

export function SectionCard({
  title,
  actions,
  tone = "default",
  className,
  children,
  ...props
}: SectionCardProps) {
  return (
    <Card as="section" tone={tone} className={className} {...props}>
      <SectionHeader title={title} actions={actions} />
      {children}
    </Card>
  );
}
