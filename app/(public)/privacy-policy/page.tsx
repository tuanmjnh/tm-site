import type { Metadata } from 'next';
import { buildLegalPageMetadata } from '@/server/loaders/legal-pages';
import { LegalPageView } from '@/components/content/legal-page-view';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  return buildLegalPageMetadata('privacy');
}

export default async function PrivacyPolicyAliasPage() {
  return <LegalPageView kind="privacy" currentPath="/privacy-policy" />;
}
