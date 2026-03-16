import type { ButtonHTMLAttributes } from "react";

import { classNames } from "../ui/classNames";

type ChoiceCardButtonProps = {
  title: string;
  description?: string;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function ChoiceCardButton({
  title,
  description,
  className,
  disabled,
  type = "button",
  ...props
}: ChoiceCardButtonProps) {
  return (
    <button
      type={type}
      className={classNames("ui-choice-card", className)}
      disabled={disabled}
      {...props}
    >
      <strong className="ui-choice-card-title">{title}</strong>
      {description ? <span className="ui-choice-card-description">{description}</span> : null}
    </button>
  );
}
