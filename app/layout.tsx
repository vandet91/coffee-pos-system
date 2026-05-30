import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BrewDesk — Coffee Shop POS",
  description: "Professional Coffee Shop Point of Sale & Business Intelligence System",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
