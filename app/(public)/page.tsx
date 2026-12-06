import type { Metadata } from 'next';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import {
  buildOrganizationJsonLd,
  buildPageMetadata,
  buildWebsiteJsonLd,
} from '@/lib/seo/metadata';
import { loadBootstrap, loadHome } from '@/server/loaders/storefront';
import { HeroSection } from '@/components/sections/hero-section';
import { CategoryBentoSection } from '@/components/sections/category-bento-section';
import { FeaturedProductsSection } from '@/components/sections/featured-products-section';
import { BrandStorySection } from '@/components/sections/brand-story-section';
import { JsonLd } from '@/components/site/json-ld';
import { SiteContainer } from '@/components/site/site-container';
import { ErrorState } from '@/components/site/states';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  try {
    const { data: bootstrap } = await loadBootstrap(locale);
    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootstrap.brand.name,
      title: `${bootstrap.brand.name} — ${bootstrap.brand.tagline}`,
      description: bootstrap.brand.description,
      canonicalPath: '/',
      ogImage: bootstrap.brand.ogImageUrl,
    });
  } catch {
    return {
      title: 'TM Studio',
      description:
        locale === 'en'
          ? 'Architectural workspace storefront connected to TM-Admin.'
          : 'Cửa hàng trực tuyến kết nối TM-Admin.',
    };
  }
}

export default async function HomePage() {
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();

  let bootstrap;
  let home;
  try {
    const [bootRes, homeRes] = await Promise.all([
      loadBootstrap(locale),
      loadHome(locale),
    ]);
    bootstrap = bootRes.data;
    home = homeRes.data;
  } catch (err) {
    return (
      <SiteContainer className="py-16">
        <ErrorState
          title={
            locale === 'en'
              ? 'Unable to load storefront'
              : 'Chưa thể tải trang chủ'
          }
          description={
            err instanceof Error
              ? err.message
              : locale === 'en'
                ? 'Please verify the TM-Admin API connection.'
                : 'Vui lòng kiểm tra cấu hình kết nối TM-Admin API.'
          }
        />
      </SiteContainer>
    );
  }

  return (
    <>
      <JsonLd data={buildOrganizationJsonLd(appUrl, bootstrap)} />
      <JsonLd data={buildWebsiteJsonLd(appUrl, bootstrap)} />

      <HeroSection hero={home.hero} />
      <CategoryBentoSection
        categories={home.featuredCategories}
        locale={locale}
      />
      <FeaturedProductsSection
        products={home.featuredProducts}
        locale={locale}
      />
      <BrandStorySection
        story={home.brandStory}
        articles={home.editorialArticles}
        locale={locale}
      />
    </>
  );
}
