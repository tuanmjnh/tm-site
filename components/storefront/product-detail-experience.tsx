'use client';

import * as React from 'react';
import type { PublicMediaDTO, PublicProductDetailDTO } from '@/lib/api/schemas';
import { ProductGallery } from '@/components/storefront/product-gallery';
import { ProductDetailPurchase } from '@/components/storefront/product-detail-purchase';
import { ProductAttributeList } from '@/components/storefront/product-attribute-list';
import { ProductVariantMatrix } from '@/components/storefront/product-variant-matrix';
import { RichContentRenderer } from '@/components/content/rich-content-renderer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLocale } from '@/components/i18n/locale-provider';

export function ProductDetailExperience({
  product,
  gallery,
  brandName,
  commerceEnabled,
}: {
  product: PublicProductDetailDTO;
  gallery: PublicMediaDTO[];
  brandName?: string;
  commerceEnabled?: boolean;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const [selectedVariantId, setSelectedVariantId] = React.useState<
    string | null
  >(product.variants[0]?.id ?? null);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0] ??
    null;

  const hasVariantsMatrix = product.variants.length > 1;
  const hasTabs =
    Boolean(product.descriptionHtml) ||
    product.attributes.length > 0 ||
    hasVariantsMatrix;

  const defaultTab = product.descriptionHtml
    ? 'description'
    : product.attributes.length > 0
      ? 'specs'
      : 'variants';
  const [activeTab, setActiveTab] = React.useState<string>(defaultTab);

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <ProductGallery
            images={gallery}
            sku={selectedVariant?.sku ?? product.sku}
            model3d={product.model3d}
            productName={product.name}
            focusedMediaUrl={selectedVariant?.thumbnail?.url}
            activeVariantLabel={selectedVariant?.label}
          />
        </div>
        <div className="lg:col-span-5">
          <ProductDetailPurchase
            product={product}
            brandName={brandName}
            commerceEnabled={commerceEnabled}
            selectedVariantId={selectedVariantId}
            onSelectVariantId={setSelectedVariantId}
          />
        </div>
      </div>

      {/* Detailed Description, Technical Specifications, and Variant Matrix */}
      {hasTabs && (
        <section className="border-t border-border pt-10 space-y-10">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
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
              {hasVariantsMatrix && (
                <TabsTrigger value="variants">
                  {isEn
                    ? `Configurations (${product.variants.length})`
                    : `Các phiên bản (${product.variants.length})`}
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
                <ProductAttributeList
                  attributes={product.attributes}
                  locale={locale}
                />
              </TabsContent>
            )}

            {hasVariantsMatrix && (
              <TabsContent value="variants" className="pt-4">
                <ProductVariantMatrix
                  product={product}
                  selectedVariantId={selectedVariant?.id ?? null}
                  onSelectVariantId={setSelectedVariantId}
                />
              </TabsContent>
            )}
          </Tabs>

          {/* Keep Variant Comparison Matrix scannable only when viewing specs/description */}
          {hasVariantsMatrix && activeTab !== 'variants' && (
            <div className="border-t border-border pt-8">
              <ProductVariantMatrix
                product={product}
                selectedVariantId={selectedVariant?.id ?? null}
                onSelectVariantId={setSelectedVariantId}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
