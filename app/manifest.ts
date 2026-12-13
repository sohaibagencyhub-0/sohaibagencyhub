import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '𝙎𝙊𝙃𝘼𝙄𝘽 𝘼𝙂𝙀𝙉𝘾𝙔 𝙃𝙐𝘽',
    short_name: 'SOHAIB AGENCY HUB',
    description: 'Instant CapCut Pro, Lovable Pro, AI Accounts, SMM Services & SIM Info Hub by Muhammad Saqib.',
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
