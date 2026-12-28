import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MenuQR SaaS — Warm Digital QR Menus, Table Ordering & Kitchen Board',
  description:
    'Turn every table into a mouth-watering digital menu. Manage dishes, coupons, live orders, waiter alerts, styled QR standees, and scan analytics.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
