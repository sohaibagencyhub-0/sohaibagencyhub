import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://sohaibagencyhub.site';
  const paths = ['', '/about', '/contact', '/faqs', '/siminfo', '/login', '/terms', '/refund-policy'];
  return paths.map((p) => ({
    url: base + (p || '/'),
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: p === '' ? 1 : 0.7,
  }));
}
