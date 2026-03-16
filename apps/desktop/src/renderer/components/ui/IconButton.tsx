import type { ButtonHTMLAttributes, ReactNode } from "react";

import { classNames } from "./classNames";

type IconButtonProps = {
  label: string;
  variant?: "default" | "primary";
  children: ReactNode;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label">;

export function IconButton({
  label,
  variant = "default",
  className,
  disabled,
  type = "button",
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={classNames(
        "ui-icon-button",
        variant === "primary" && "ui-icon-button-primary",
        className,
      )}
      aria-label={label}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
}
