import {
  CreditCard,
  LayoutDashboard,
  Package,
  Palette,
  Settings,
  ShoppingCart,
  Webhook,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const dashboardNav: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: Package },
  { href: "/checkouts", label: "Checkouts", icon: ShoppingCart },
  { href: "/payments", label: "Payments", icon: CreditCard },
  { href: "/webhooks", label: "Webhooks", icon: Webhook },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const toolsNav: NavItem[] = [
  { href: "/design-system", label: "Design system", icon: Palette },
];
