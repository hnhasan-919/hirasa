import type { Metadata } from 'next';
import { Questrial, Space_Mono } from 'next/font/google';
import './globals.css';

const questrial = Questrial({ subsets: ['latin'], weight: '400', variable: '--font-body' });
const spaceMono = Space_Mono({ subsets: ['latin'], weight: '400', variable: '--font-label' });

export const metadata: Metadata = {
  title: 'Hirasa',
  description: 'Keeping our masjid a place of safety.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr" className={`${questrial.variable} ${spaceMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
