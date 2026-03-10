import type { Metadata } from 'next';
import './globals.css';
import { LenisProvider } from '@/lib/lenis';

export const metadata: Metadata = {
  title: 'Fotryx Microsite',
  description: 'A cinematic luxury wedding microsite',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-[var(--background)] text-[var(--foreground)] font-inter">
        <LenisProvider>
          {children}
        </LenisProvider>
      </body>
    </html>
  );
}
