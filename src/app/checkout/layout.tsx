import { ToastProvider } from "@/components/toast";

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ToastProvider>{children}</ToastProvider>;
}