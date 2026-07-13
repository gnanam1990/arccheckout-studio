import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ArcCheckout Studio",
  description:
    "Open-source merchant checkout platform for products, prices, hosted checkout pages, and Arc USDC payment sessions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
