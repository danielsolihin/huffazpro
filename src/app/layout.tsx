import type { Metadata, Viewport } from 'next';
import '@/styles/globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0f172a',
};

export const metadata: Metadata = {
  title: 'Smart Huffaz | Sistem Pengurusan & Tasmik Pintar',
  description: 'Platform pengurusan hafazan, penilaian tasmik bersemuka dan secara langsung (Live) yang sistematik serta bersepadu.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Smart Huffaz',
  },
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ms">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body style={{ margin: 0, fontFamily: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif' }}>
        {children}
      </body>
    </html>
  );
}