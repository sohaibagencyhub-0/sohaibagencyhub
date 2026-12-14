import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '𝙎𝙊𝙃𝘼𝙄𝘽 𝘿𝙄𝙂𝙄𝙏𝘼𝙇 𝙎𝙏𝙊𝙍𝙀',
    short_name: 'SOHAIB DIGITAL STORE',
    description: 'Instant CapCut Pro, Lovable Pro, AI Accounts, SMM Services & SIM Info Hub by Sohaib Digital Store.',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    background_color: '#0a0d18',
    theme_color: '#0e1220',
    orientation: 'portrait-primary',
    categories: ['shopping', 'business', 'productivity', 'utilities'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
