import type { Metadata } from 'next';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import { extractFaqItemsFromHtml } from '@/lib/content/faq-parser';
import {
  buildOrganizationJsonLd,
  buildPageMetadata,
  buildWebsiteJsonLd,
} from '@/lib/seo/metadata';
import {
  loadArticles,
  loadBootstrap,
  loadContentBySlug,
  loadHome,
  loadProducts,
} from '@/server/loaders/storefront';
import { HeroSection } from '@/components/sections/hero-section';
import { TrustStripSection } from '@/components/sections/trust-strip-section';
import { CategoryBentoSection } from '@/components/sections/category-bento-section';
import { FeaturedProductsSection } from '@/components/sections/featured-products-section';
import { ProductShowcaseTabsSection } from '@/components/sections/product-showcase-tabs-section';
import { Model3DShowcaseSection } from '@/components/sections/model-3d-showcase-section';
import { BrandStorySection } from '@/components/sections/brand-story-section';
import { NewsJournalSection } from '@/components/sections/news-journal-section';
import { ShowroomsSection } from '@/components/sections/showrooms-section';
import { HomeFaqSection } from '@/components/sections/home-faq-section';
import { QuoteCtaSection } from '@/components/sections/quote-cta-section';
import { NewsletterSection } from '@/components/sections/newsletter-section';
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
      titleTemplate: bootstrap.seo?.titleTemplate,
      title:
        bootstrap.seo?.defaultTitle ||
        `${bootstrap.brand.name} — ${bootstrap.brand.tagline}`,
      description:
        bootstrap.seo?.defaultDescription || bootstrap.brand.description,
      canonicalPath: '/',
      ogImage: bootstrap.seo?.ogImage || bootstrap.brand.ogImageUrl,
    });
  } catch {
    return {
      title: 'TM-Site',
      description:
        locale === 'en'
          ? 'Official storefront connected to TM-Admin.'
          : 'Cửa hàng trực tuyến kết nối TM-Admin.',
    };
  }
}

export default async function HomePage() {
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();

  let bootstrap;
  let home;
  let catalogRes = null;
  let articlesRes = null;
  let faqRes = null;
  try {
    const [bootRes, homeRes, productsRes, journalRes, faqPageRes] =
      await Promise.all([
        loadBootstrap(locale),
        loadHome(locale),
        loadProducts({ limit: 24 }, locale).catch(() => null),
        loadArticles({ limit: 12 }, locale).catch(() => null),
        loadContentBySlug('cau-hoi-thuong-gap', locale).catch(() => null),
      ]);
    bootstrap = bootRes.data;
    home = homeRes.data;
    catalogRes = productsRes;
    articlesRes = journalRes;
    faqRes = faqPageRes;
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

  const featuredIds = new Set(home.featuredProducts.map((p) => p.id));
  const catalogItems = catalogRes?.data.items ?? [];

  const newArrivals = catalogItems
    .filter((p) => !featuredIds.has(p.id))
    .slice(0, 6);

  const saleProducts = catalogItems
    .filter(
      (p) =>
        typeof p.price?.compareAtAmount === 'number' &&
        typeof p.price?.amount === 'number' &&
        p.price.compareAtAmount > p.price.amount
    )
    .slice(0, 6);

  const model3dProducts = catalogItems
    .filter((p) => p.hasModel3d === true)
    .slice(0, 3);

  const faqItems = extractFaqItemsFromHtml(faqRes?.data?.bodyHtml, 5);
  const journalArticles =
    articlesRes && articlesRes.data.length > 0
      ? articlesRes.data
      : home.editorialArticles;

  return (
    <>
      <JsonLd data={buildOrganizationJsonLd(appUrl, bootstrap)} />
      <JsonLd data={buildWebsiteJsonLd(appUrl, bootstrap)} />

      <HeroSection hero={home.hero} />
      <TrustStripSection locale={locale} />
      <CategoryBentoSection
        categories={home.featuredCategories}
        locale={locale}
      />
      <FeaturedProductsSection
        products={home.featuredProducts}
        locale={locale}
      />
      <ProductShowcaseTabsSection
        newArrivals={newArrivals}
        saleProducts={saleProducts}
        locale={locale}
      />
      <Model3DShowcaseSection products={model3dProducts} locale={locale} />
      <BrandStorySection story={home.brandStory} locale={locale} />
      <NewsJournalSection articles={journalArticles} locale={locale} />
      <ShowroomsSection
        locations={bootstrap.contact.locations ?? []}
        hours={bootstrap.contact.hours}
        locale={locale}
      />
      <HomeFaqSection items={faqItems} locale={locale} />
      <QuoteCtaSection
        brandName={bootstrap.brand.name}
        phone={bootstrap.contact.phone}
        email={bootstrap.contact.email}
        locale={locale}
      />
      <NewsletterSection brandName={bootstrap.brand.name} locale={locale} />
    </>
  );
}
