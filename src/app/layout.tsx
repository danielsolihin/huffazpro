import type { Metadata, Viewport } from 'next';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0f172a',
};
import type { Metadata } from "next";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "HuffazPro",
  description: "Sistem Pengurusan Tahfiz Al-Quran Komprehensif",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ms">
      <body>{children}</body>
    </html>
  );
}