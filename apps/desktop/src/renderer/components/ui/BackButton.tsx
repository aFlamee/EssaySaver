import type { ButtonHTMLAttributes, ReactNode } from "react";

import { classNames } from "./classNames";

type BackButtonProps = {
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function BackButton({
  className,
  disabled,
  type = "button",
  children,
  ...props
}: BackButtonProps) {
  return (
    <button
      type={type}
      className={classNames("ui-back-button", className)}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
}
