import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MenuQR SaaS — Digital QR Menu',
    short_name: 'MenuQR',
    start_url: '/demo',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0F5C4D',
    icons: [
      {
        src: '/img/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
