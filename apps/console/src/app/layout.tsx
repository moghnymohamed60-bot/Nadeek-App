import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';
import { Providers } from './providers';

const cairo = localFont({
  display: 'swap',
  src: [
    { path: './fonts/Cairo_400Regular.ttf', weight: '400' },
    { path: './fonts/Cairo_500Medium.ttf', weight: '500' },
    { path: './fonts/Cairo_600SemiBold.ttf', weight: '600' },
    { path: './fonts/Cairo_700Bold.ttf', weight: '700' },
  ],
});

export const metadata: Metadata = { title: 'Sportex Console', description: 'Your club. One loop.', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={cairo.className}><body><Providers>{children}</Providers></body></html>;
}
