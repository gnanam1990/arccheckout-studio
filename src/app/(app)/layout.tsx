import * as React from "react";
import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";

export const metadata: Metadata = {
  title: { default: "ArcCheckout Studio", template: "%s · ArcCheckout Studio" },
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <AppShell>{children}</AppShell>
    </ToastProvider>
  );
}
