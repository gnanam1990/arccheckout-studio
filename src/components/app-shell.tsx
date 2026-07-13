"use client";

import * as React from "react";
import { DashboardSidebar } from "@/components/dashboard-sidebar";
import { DashboardTopbar } from "@/components/dashboard-topbar";
import { Drawer } from "@/components/drawer";

export interface AppShellProps {
  title?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({ title, actions, children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  return (
    <div className="min-h-dvh bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-surface lg:block">
        <DashboardSidebar />
      </aside>

      {/* Mobile sidebar */}
      <Drawer
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        title="Navigation"
      >
        <DashboardSidebar onNavigate={() => setSidebarOpen(false)} />
      </Drawer>

      <div className="lg:pl-64">
        <DashboardTopbar
          onOpenSidebar={() => setSidebarOpen(true)}
          actions={actions}
          title={title}
        />
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
