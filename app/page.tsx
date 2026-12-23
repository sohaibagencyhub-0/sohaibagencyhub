import { Metadata } from 'next';
import { getServerStoreData } from '@/src/lib/serverDataLoader';
import { DEFAULT_SITE_SEO } from '@/src/types/siteConfig';
import { resolveProductImageUrl } from '@/src/data/defaultCatalog';
import ClientStoreApp from './ClientStoreApp';

export const revalidate = 60;

// Dynamic Server-Side Generated SEO Metadata
export async function generateMetadata(): Promise<Metadata> {
  const { siteConfig } = await getServerStoreData();
  const seo = { ...DEFAULT_SITE_SEO, ...(siteConfig.seo || {}) };
  const origin = process.env.APP_URL || 'https://sohaibagencyhub.vercel.app';
  const effectiveCanonical = seo.canonicalUrl?.trim() || origin;
  const portrait = siteConfig.banner?.portraitUrl || 'https://ik.imagekit.io/mrsaqib/mrsaqib242-img25_7oG52NZUY.png';

  return {
    title: seo.metaTitle || 'Sohaib Digital Store — Digital & AI Services, SMM Store & Web Tools',
    description:
      seo.metaDescription ||
      'Instant CapCut Pro, Lovable Pro, Gemini 18M, ChatGPT Plus, TikTok UK/USA Agency Accounts, Franchise SIM Records & SMM Services by Sohaib Digital Store.',
    keywords:
      seo.keywords ||
      'Sohaib Digital Store, CapCut Pro Pakistan, SMM Panel Pakistan, Lovable Pro Account, Gemini 18M Pro, ChatGPT Plus, SIM Database Live, NADRA Verification, TikTok Agency Accounts',
    authors: [{ name: seo.author || 'Sohaib Digital Store' }],
    alternates: {
      canonical: effectiveCanonical,
    },
    robots: {
      index: seo.robotsIndex !== false,
      follow: seo.robotsFollow !== false,
    },
    openGraph: {
      title: seo.ogTitle || seo.metaTitle || 'Sohaib Digital Store',
      description: seo.ogDescription || seo.metaDescription,
      url: effectiveCanonical,
      siteName: 'Sohaib Digital Store',
      images: [
        {
          url: seo.ogImageUrl || portrait,
          width: 1200,
          height: 630,
          alt: seo.ogTitle || 'Sohaib Digital Store',
        },
      ],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: seo.ogTitle || seo.metaTitle,
      description: seo.ogDescription || seo.metaDescription,
      creator: seo.twitterCreator || '@sohaibagencyhub',
      images: [seo.ogImageUrl || portrait],
    },
  };
}

// Next.js Server Component (Full Server-Side Rendering - SSR)
export default async function HomePage() {
  const { services, webTools, siteConfig, reviews } = await getServerStoreData();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': 'https://sohaibagencyhub.site/#organization',
        name: 'Sohaib Digital Store',
        url: 'https://sohaibagencyhub.site',
        logo: 'https://syypdpsntuxxrisbxgvi.supabase.co/storage/v1/object/public/site-assets/sohaib-dp.png',
        contactPoint: { '@type': 'ContactPoint', telephone: '+92-306-9120355', contactType: 'customer support', availableLanguage: ['Urdu', 'English'] },
      },
      {
        '@type': 'WebSite',
        '@id': 'https://sohaibagencyhub.site/#website',
        name: 'Sohaib Digital Store',
        url: 'https://sohaibagencyhub.site',
        publisher: { '@id': 'https://sohaibagencyhub.site/#organization' },
        inLanguage: 'en',
      },
      {
        '@type': 'ItemList',
        name: 'Digital & AI Services',
        itemListElement: services
          .slice(0, 32)
          .map((sv: any) => {
            const prices = (sv.tiers || [])
              .map((t: string) => {
                const m = String(t).match(/Rs\.?\s*([\d,]+)/i);
                return m ? parseInt(m[1].replace(/,/g, ''), 10) : NaN;
              })
              .filter((n: number) => Number.isFinite(n) && n > 0);
            if (!prices.length) return null;
            const productImage = resolveProductImageUrl(sv);
            return {
              '@type': 'Product',
              name: sv.title,
              description: sv.desc,
              ...(productImage
                ? {
                    image: productImage.startsWith('http')
                      ? productImage
                      : `https://sohaibagencyhub.site${productImage}`,
                  }
                : {}),
              brand: { '@type': 'Brand', name: 'Sohaib Digital Store' },
              offers: {
                '@type': 'Offer',
                url: 'https://sohaibagencyhub.site',
                priceCurrency: 'PKR',
                price: Math.min(...prices),
                availability: 'https://schema.org/InStock',
              },
            };
          })
          .filter(Boolean)
          .map((item: any, i: number) => ({ '@type': 'ListItem', position: i + 1, item })),
      },
    ],
  };
  return (
    <main className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ClientStoreApp
        initialServices={services}
        initialTools={webTools}
        initialConfig={siteConfig}
        initialReviews={reviews}
      />
    </main>
  );
}
