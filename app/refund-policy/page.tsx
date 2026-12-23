import { Metadata } from 'next';
import { getServerStoreData } from '@/src/lib/serverDataLoader';
import { DEFAULT_SITE_POLICIES } from '@/src/types/siteConfig';
import PolicyPage from '@/src/components/PolicyPage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Refund Policy — Sohaib Digital Store',
  description: 'Refund Policy for orders on sohaibagencyhub.site by SOHAIB AGENCY HUB, Lahore, Pakistan.',
  alternates: { canonical: 'https://sohaibagencyhub.site/refund-policy' },
};

export default async function RefundPolicyPage() {
  const { siteConfig } = await getServerStoreData();
  const policies = { ...DEFAULT_SITE_POLICIES, ...(siteConfig.policies || {}) };
  return (
    <PolicyPage
      title={policies.refundTitle}
      body={policies.refundBody}
      lastUpdated={policies.lastUpdated}
      brandName={siteConfig.footer?.brandName || 'SOHAIB AGENCY HUB'}
    />
  );
}
