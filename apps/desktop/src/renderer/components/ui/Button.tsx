import type { ButtonHTMLAttributes, ReactNode } from "react";

import { classNames } from "./classNames";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type ButtonProps = {
  variant: ButtonVariant;
  busy?: boolean;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({
  variant,
  busy = false,
  className,
  disabled,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={classNames("ui-button", `ui-button-${variant}`, className)}
      disabled={disabled || busy}
      {...props}
    >
      {children}
    </button>
  );
}
