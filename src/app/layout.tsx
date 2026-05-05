import type { Metadata } from 'next';
import './globals.css';
import { LenisProvider } from '@/lib/lenis';

export const metadata: Metadata = {
  metadataBase: new URL('https://fotryx.com'),
  title: {
    default: 'Fotryx | Luxury Wedding Microsites',
    template: '%s | Fotryx',
  },
  description: 'Production-grade wedding microsites, private guest experiences, and premium photographer portals.',
  applicationName: 'Fotryx',
  category: 'Photography',
  keywords: ['wedding microsite', 'photographer platform', 'luxury wedding website', 'guest gallery'],
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'Fotryx | Luxury Wedding Microsites',
    description: 'A premium platform for photographers to deliver polished, private wedding experiences.',
    url: 'https://fotryx.com',
    siteName: 'Fotryx',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-[var(--background)] text-[var(--foreground)]">
        <LenisProvider>
          {children}
        </LenisProvider>
      </body>
    </html>
  );
}
