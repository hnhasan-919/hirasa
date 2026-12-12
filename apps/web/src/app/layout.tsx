import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Hirasa',
  description: 'Keeping our masjid a place of safety.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr">
      <body>{children}</body>
    </html>
  );
}
