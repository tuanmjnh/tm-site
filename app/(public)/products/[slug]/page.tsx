import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getServerEnv } from '@/lib/config/env';
import { getServerLocale } from '@/lib/i18n/server-locale';
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildProductJsonLd,
} from '@/lib/seo/metadata';
import { loadBootstrap, loadProductBySlug } from '@/server/loaders/storefront';
import { SiteContainer } from '@/components/site/site-container';
import { Breadcrumbs } from '@/components/site/breadcrumbs';
import { JsonLd } from '@/components/site/json-ld';
import { ProductGallery } from '@/components/storefront/product-gallery';
import { ProductDetailPurchase } from '@/components/storefront/product-detail-purchase';
import { ProductAttributeList } from '@/components/storefront/product-attribute-list';
import { ProductGrid } from '@/components/storefront/product-grid';
import { RichContentRenderer } from '@/components/content/rich-content-renderer';
import { SectionHeading } from '@/components/site/page-heading';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  try {
    const [bootRes, prodRes] = await Promise.all([
      loadBootstrap(locale),
      loadProductBySlug(slug, locale),
    ]);
    if (!prodRes.data) {
      return {
        title: locale === 'en' ? 'Product Not Found' : 'Không tìm thấy sản phẩm',
        robots: { index: false },
      };
    }
    const product = prodRes.data;
    return buildPageMetadata({
      baseUrl: appUrl,
      brandName: bootRes.data.brand.name,
      title: product.seo?.title ?? product.name,
      description:
        product.seo?.description ??
        product.shortDescription ??
        product.name,
      canonicalPath: product.seo?.canonicalPath ?? product.canonicalPath,
      ogImage: product.thumbnail.url,
    });
  } catch {
    return { title: locale === 'en' ? 'Product Details' : 'Chi tiết sản phẩm' };
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { appUrl } = getServerEnv();
  const locale = await getServerLocale();
  const isEn = locale === 'en';

  const [bootRes, prodRes] = await Promise.all([
    loadBootstrap(locale),
    loadProductBySlug(slug, locale),
  ]);

  const product = prodRes.data;
  if (!product) {
    notFound();
  }

  const breadcrumbs =
    product.breadcrumbs.length > 0
      ? product.breadcrumbs
      : [
          { label: isEn ? 'Home' : 'Trang chủ', href: '/' },
          { label: isEn ? 'Products' : 'Sản phẩm', href: '/products' },
          {
            label: product.category.name,
            href: `/categories/${product.category.slug}`,
          },
          { label: product.name, href: product.canonicalPath },
        ];

  const gallery =
    product.gallery.length > 0 ? product.gallery : [product.thumbnail];

  return (
    <SiteContainer className="py-10 sm:py-12 space-y-14">
      <JsonLd data={buildProductJsonLd(appUrl, product)} />
      <JsonLd data={buildBreadcrumbJsonLd(appUrl, breadcrumbs)} />

      <div>
        <Breadcrumbs items={breadcrumbs} />

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <ProductGallery
              images={gallery}
              sku={product.sku}
              model3d={product.model3d}
              productName={product.name}
            />
          </div>
          <div className="lg:col-span-5">
            <ProductDetailPurchase
              product={product}
              commerceEnabled={bootRes.data.features.commerceEnabled}
            />
          </div>
        </div>
      </div>

      {/* Detailed Description & Technical Specifications */}
      {(product.descriptionHtml || product.attributes.length > 0) && (
        <section className="border-t border-border pt-10">
          <Tabs
            defaultValue={product.descriptionHtml ? 'description' : 'specs'}
            className="w-full"
          >
            <TabsList>
              {product.descriptionHtml && (
                <TabsTrigger value="description">
                  {isEn ? 'Detailed overview' : 'Mô tả chi tiết'}
                </TabsTrigger>
              )}
              {product.attributes.length > 0 && (
                <TabsTrigger value="specs">
                  {isEn ? 'Technical specifications' : 'Thông số kỹ thuật'}
                </TabsTrigger>
              )}
            </TabsList>

            {product.descriptionHtml && (
              <TabsContent value="description" className="pt-4 max-w-3xl">
                <RichContentRenderer html={product.descriptionHtml} />
              </TabsContent>
            )}

            {product.attributes.length > 0 && (
              <TabsContent value="specs" className="pt-4 max-w-3xl">
                <ProductAttributeList attributes={product.attributes} />
              </TabsContent>
            )}
          </Tabs>
        </section>
      )}

      {/* Related Products */}
      {product.relatedProducts.length > 0 && (
        <section className="border-t border-border pt-10">
          <SectionHeading
            eyebrow={isEn ? 'System companions' : 'Gợi ý cùng hệ sinh thái'}
            title={isEn ? 'Related products' : 'Sản phẩm liên quan'}
          />
          <ProductGrid products={product.relatedProducts} columns={3} />
        </section>
      )}
    </SiteContainer>
  );
}
