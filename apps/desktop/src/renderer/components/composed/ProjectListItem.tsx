import type { ButtonHTMLAttributes } from "react";

import { classNames } from "../ui/classNames";

type ProjectListItemProps = {
  title: string;
  description: string;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function ProjectListItem({
  title,
  description,
  className,
  disabled,
  type = "button",
  ...props
}: ProjectListItemProps) {
  return (
    <button
      type={type}
      className={classNames("ui-project-list-item", className)}
      disabled={disabled}
      {...props}
    >
      <strong className="ui-project-list-item-title">{title}</strong>
      <span className="ui-project-list-item-description">{description}</span>
    </button>
  );
}
