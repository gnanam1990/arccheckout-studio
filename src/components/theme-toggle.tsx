"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
      onClick={toggleTheme}
      className={[
        "inline-flex h-9 w-9 items-center justify-center rounded-lg",
        "border border-border bg-surface text-foreground",
        "transition-colors motion-safe:duration-150 hover:bg-surface-2",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
