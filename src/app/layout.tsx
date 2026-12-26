import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MenuQR SaaS — Digital QR Menu for Restaurants & Cafés',
  description:
    'Create a fast mobile-first QR menu for your restaurant or café in under 10 minutes. Manage items, table QR codes, WhatsApp orders, and scan analytics.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
