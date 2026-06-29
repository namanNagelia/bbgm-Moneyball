import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { TopNav } from '@/components/nav';

export const runtime = 'nodejs';

const geist = Geist({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-geist',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BBGM Moneyball',
  description: 'Sim-aware analytics for your BBGM league.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${geistMono.variable}`}
    >
      <body className="min-h-screen text-text-primary antialiased">
        <div className="flex min-h-screen flex-col">
          <TopNav />
          <main className="flex-1 px-6 py-10 sm:px-10 lg:px-12">
            <div className="mx-auto w-full max-w-[1400px] fade-up">
              {children}
            </div>
          </main>
          <footer className="border-t border-border px-6 py-4 text-xs text-text-tertiary sm:px-10">
            <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between">
              <span>BBGM Moneyball</span>
              <span className="font-mono">v0.1.0</span>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
