import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import {
  ThemeProvider,
  themeInitScript,
} from "@/components/theme/theme-provider";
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} min-h-dvh antialiased`}
      >
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
