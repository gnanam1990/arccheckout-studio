import * as React from "react";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-fg hover:bg-accent-hover shadow-sm shadow-accent/20",
  secondary:
    "bg-surface-2 text-foreground border border-border hover:bg-surface-3",
  outline:
    "bg-transparent text-foreground border border-border hover:bg-surface-2",
  ghost: "bg-transparent text-foreground hover:bg-surface-2",
  danger:
    "bg-danger text-white hover:opacity-90 border border-transparent shadow-sm",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-11 px-6 text-sm gap-2",
};

/** Shared class builder so links and buttons share button styling. */
export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
) {
  return [
    "inline-flex items-center justify-center rounded-xl font-medium",
    "transition-colors motion-safe:duration-150 motion-safe:ease-out",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
    "disabled:cursor-not-allowed disabled:opacity-50",
    variantClasses[variant],
    sizeClasses[size],
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { variant = "primary", size = "md", className, type, ...props },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type ?? "button"}
        className={buttonClasses(variant, size, className)}
        {...props}
      />
    );
  },
);
