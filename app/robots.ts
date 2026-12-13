import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/sohaibadmin', '/api/'] },
    sitemap: 'https://sohaibagencyhub.site/sitemap.xml',
  };
}
