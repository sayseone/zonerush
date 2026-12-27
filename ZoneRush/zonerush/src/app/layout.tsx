import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'ZoneRush · Free Fire tournaments', template: '%s · ZoneRush' },
  description:
    'Run and join Free Fire tournaments. Battle Royale and Clash Squad brackets, guilds, verified rosters and instant room drops.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'ZoneRush', statusBarStyle: 'black-translucent' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#0B0E14',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
