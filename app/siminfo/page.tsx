import { Metadata } from 'next';
import { getServerStoreData } from '@/src/lib/serverDataLoader';
import ClientStoreApp from '../ClientStoreApp';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const { siteConfig } = await getServerStoreData();
  const origin = process.env.APP_URL || 'https://sohaibagencyhub.vercel.app';
  const canonical = `${origin}/siminfo`;
  const portrait = siteConfig.banner?.portraitUrl || 'https://ik.imagekit.io/mrsaqib/mrsaqib242-img25_7oG52NZUY.png';
  const brandOwner = siteConfig.banner?.mainTitle?.trim() || 'Sohaib';
  const fullBrand = `${brandOwner} ${siteConfig.banner?.highlightTitle?.trim() || 'Agency Hub'}`.trim();
  const brand = siteConfig.footer?.brandName || fullBrand;

  return {
    title: `Web Tools & AI Launcher Hub | ${brand}`,
    description:
      `Instant online tools and AI studio launcher by ${fullBrand}: AI workspaces, design tools and creator utilities in one tap.`,
    alternates: {
      canonical,
    },
    openGraph: {
      title: `Web Tools & AI Launcher Hub — ${brand}`,
      description: `Launch official AI workspaces, design tools and creator utilities directly with one tap.`,
      url: canonical,
      siteName: brand,
      images: [
        {
          url: portrait,
          width: 1200,
          height: 630,
          alt: `Web Tools & AI Launcher Hub — ${brand}`,
        },
      ],
      type: 'website',
    },
  };
}

export default async function SimInfoPage() {
  const { services, webTools, siteConfig, reviews } = await getServerStoreData();

  return (
    <main className="min-h-screen">
      <ClientStoreApp
        initialServices={services}
        initialTools={webTools}
        initialConfig={siteConfig}
        initialReviews={reviews}
        initialTab="siminfo"
      />
    </main>
  );
}
