import { Metadata } from 'next';
import { getServerStoreData } from '@/src/lib/serverDataLoader';
import ClientStoreApp from '../ClientStoreApp';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const { siteConfig } = await getServerStoreData();
  const origin = process.env.APP_URL || 'https://sohaibagencyhub.site';
  const brandOwner = siteConfig.banner?.mainTitle?.trim() || 'Sohaib';
  const fullBrand = `${brandOwner} ${siteConfig.banner?.highlightTitle?.trim() || 'Agency Hub'}`.trim();
  const brand = siteConfig.footer?.brandName || fullBrand;

  return {
    title: `Profile | ${brand}`,
    description: `Your ${brand} customer dashboard.`,
    alternates: {
      canonical: `${origin}/profile`,
    },
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function ProfilePage() {
  const { services, webTools, siteConfig, reviews } = await getServerStoreData();

  return (
    <main className="min-h-screen">
      <ClientStoreApp
        initialServices={services}
        initialTools={webTools}
        initialConfig={siteConfig}
        initialReviews={reviews}
        initialTab="profile"
      />
    </main>
  );
}
