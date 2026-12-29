'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Box,
  Check,
  Loader2,
  Share2,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  AvailabilityStatus,
  PublicMediaDTO,
  PublicPriceDTO,
  PublicProductAttributeDTO,
  PublicProductVariantDTO,
} from '@/lib/api/schemas';
import { useCompare } from '@/components/storefront/compare-provider';
import { useCart } from '@/components/commerce/cart-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { PriceDisplay } from '@/components/site/price-display';
import { AvailabilityBadge } from '@/components/site/availability-badge';
import { formatAttributeKeyLabel } from '@/lib/storefront/display-labels';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { copyTextToClipboard } from '@/lib/utils/clipboard';
import { cn } from '@/lib/utils';

interface ComparedProductDetail {
  id: string;
  slug: string;
  sku?: string;
  name: string;
  shortDescription?: string;
  thumbnail: PublicMediaDTO;
  price?: PublicPriceDTO;
  brand?: { id: string; slug: string; name: string };
  category: { id: string; slug: string; name: string };
  availability?: AvailabilityStatus;
  stock?: number;
  hasModel3d?: boolean;
  canonicalPath: string;
  variants: PublicProductVariantDTO[];
  attributes: PublicProductAttributeDTO[];
}

function CompareShareUrlLoader() {
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const { replaceCompareItems, setModalOpen } = useCompare();
  const handledRef = React.useRef<string | null>(null);

  const rawCompare = searchParams.get('compare')?.trim() ?? '';

  React.useEffect(() => {
    if (!rawCompare || handledRef.current === rawCompare) return;
    const slugs = Array.from(
      new Set(
        rawCompare
          .split(',')
          .map((s) => s.trim())
          .filter((s) => /^[a-z0-9][a-z0-9-_]{0,140}$/i.test(s))
      )
    ).slice(0, 3);
    if (slugs.length < 2) return;

    handledRef.current = rawCompare;
    let cancelled = false;

    fetch(
      `/api/v1/public/products/compare?slugs=${encodeURIComponent(slugs.join(','))}&locale=${locale}`
    )
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((json: { items?: ComparedProductDetail[] }) => {
        if (cancelled || !Array.isArray(json.items) || json.items.length < 2) {
          return;
        }
        replaceCompareItems(
          json.items.map((item) => ({
            id: item.id,
            slug: item.slug,
            name: item.name,
            sku: item.sku,
            thumbnailUrl: item.thumbnail.url,
            priceAmount: item.price?.amount,
            currency: item.price?.currency,
            categoryName: item.category.name,
            canonicalPath: item.canonicalPath,
          }))
        );
        setModalOpen(true);
      })
      .catch(() => {
        // Ignore transient fetch errors on shared URL hydration
      });

    return () => {
      cancelled = true;
    };
  }, [rawCompare, locale, replaceCompareItems, setModalOpen]);

  return null;
}

export function CompareTray() {
  const {
    items,
    maxItems,
    modalOpen,
    setModalOpen,
    removeCompare,
    clearCompare,
  } = useCompare();
  const { addItem } = useCart();
  const { locale, dict } = useLocale();
  const isEn = locale === 'en';

  const [details, setDetails] = React.useState<ComparedProductDetail[]>([]);
  const [fetchedKey, setFetchedKey] = React.useState<string | null>(null);
  const [onlyDifferences, setOnlyDifferences] = React.useState(false);
  const [copiedShare, setCopiedShare] = React.useState(false);

  const slugsKey = items.map((item) => item.slug).join(',');
  const requestKey = `${locale}:${slugsKey}`;
  const loading = modalOpen && Boolean(slugsKey) && fetchedKey !== requestKey;

  async function handleCopyCompareLink() {
    if (typeof window === 'undefined' || items.length < 2) return;
    const shareUrl = `${window.location.origin}/products?compare=${encodeURIComponent(slugsKey)}`;
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedShare(true);
      toast.success(
        isEn
          ? 'Comparison link copied to clipboard.'
          : 'Đã sao chép đường dẫn so sánh sản phẩm.'
      );
      window.setTimeout(() => setCopiedShare(false), 2000);
      return;
    }
    toast.error(
      isEn
        ? 'Unable to copy link.'
        : 'Không thể sao chép đường dẫn vào bộ nhớ tạm.'
    );
  }

  React.useEffect(() => {
    if (!modalOpen || !slugsKey) return;
    let cancelled = false;

    fetch(
      `/api/v1/public/products/compare?slugs=${encodeURIComponent(slugsKey)}&locale=${locale}`
    )
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((json: { items?: ComparedProductDetail[] }) => {
        if (!cancelled) {
          setDetails(Array.isArray(json.items) ? json.items : []);
          setFetchedKey(requestKey);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDetails([]);
          setFetchedKey(requestKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [modalOpen, slugsKey, locale, requestKey]);

  // Compute unified attribute rows across all compared products
  const attributeRows = React.useMemo(() => {
    const labelMap = new Map<string, string>();
    for (const prod of details) {
      for (const attr of prod.attributes) {
        const norm = attr.label.trim().toLowerCase();
        if (norm && !labelMap.has(norm)) {
          labelMap.set(norm, attr.label.trim());
        }
      }
    }

    const rows = Array.from(labelMap.entries()).map(([normKey, label]) => {
      const values = details.map((prod) => {
        const matched = prod.attributes.find(
          (a) => a.label.trim().toLowerCase() === normKey
        );
        return matched?.value?.trim() || '—';
      });
      const distinct = new Set(values.map((v) => v.toLowerCase()));
      return {
        key: normKey,
        label,
        values,
        differs: distinct.size > 1,
      };
    });

    return onlyDifferences ? rows.filter((r) => r.differs) : rows;
  }, [details, onlyDifferences]);

  // Identify lowest positive price for clear textual callout
  const lowestPriceAmount = React.useMemo(() => {
    const priced = details
      .map((d) => d.price?.amount ?? 0)
      .filter((amount) => amount > 0);
    if (priced.length < 2) return null;
    const min = Math.min(...priced);
    const max = Math.max(...priced);
    return min < max ? min : null;
  }, [details]);

  if (items.length === 0) {
    return (
      <React.Suspense fallback={null}>
        <CompareShareUrlLoader />
      </React.Suspense>
    );
  }

  return (
    <>
      <React.Suspense fallback={null}>
        <CompareShareUrlLoader />
      </React.Suspense>
      {/* Compact Floating Comparison Dock */}
      <div
        role="region"
        aria-label={isEn ? 'Product comparison dock' : 'Thanh so sánh sản phẩm'}
        className="fixed bottom-16 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 md:bottom-5 animate-in fade-in-0 slide-in-from-bottom-4 duration-200"
      >
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-elevated/95 px-3 py-2 shadow-lg backdrop-blur-md">
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
              <span className="hidden items-center gap-1.5 text-xs font-medium text-text-secondary sm:inline-flex shrink-0">
                <ArrowLeftRight className="size-3.5 text-primary" aria-hidden="true" />
                <span className="font-mono tm-tabular">
                  {items.length}/{maxItems}
                </span>
              </span>

              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-1.5 rounded-lg border border-border bg-subtle/80 py-1 pl-2 pr-1 text-xs shrink-0 max-w-[160px]"
                >
                  <span className="truncate font-medium text-foreground">
                    {item.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeCompare(item.id)}
                    aria-label={`${isEn ? 'Remove' : 'Bỏ'} ${item.name}`}
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded text-text-muted hover:bg-background hover:text-foreground cursor-pointer"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={clearCompare}
                aria-label={isEn ? 'Clear comparison' : 'Xóa danh sách so sánh'}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-text-muted transition-colors hover:border-status-danger/50 hover:text-status-danger cursor-pointer"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </button>
              <Button
                type="button"
                size="sm"
                onClick={() => setModalOpen(true)}
                disabled={items.length < 2}
                className="h-8 gap-1.5 px-3 text-xs whitespace-nowrap"
              >
                <ArrowLeftRight className="size-3.5" aria-hidden="true" />
                <span>
                  {items.length < 2
                    ? isEn
                      ? 'Add 1 more'
                      : 'Chọn thêm 1 SP'
                    : isEn
                      ? `Compare (${items.length})`
                      : `So sánh (${items.length})`}
                </span>
              </Button>
            </div>
          </div>
      </div>

      {/* Side-by-side Spec Comparison Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-5xl w-[95vw] max-h-[88vh] overflow-y-auto p-5 sm:p-6">
          <DialogHeader className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
              <div>
                <DialogTitle className="text-lg font-semibold">
                  {isEn
                    ? 'Side-by-side product comparison'
                    : 'So sánh thông số sản phẩm'}
                </DialogTitle>
                <DialogDescription className="text-xs text-text-muted">
                  {isEn
                    ? 'Compare pricing, availability, variants, 3D support, and technical specifications.'
                    : 'Đối chiếu trực quan giá bán, tình trạng hàng, phiên bản, mô hình 3D và thông số kỹ thuật.'}
                </DialogDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {items.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => void handleCopyCompareLink()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-elevated px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:border-border-strong hover:text-foreground cursor-pointer whitespace-nowrap"
                  >
                    {copiedShare ? (
                      <Check
                        className="size-3.5 text-status-success"
                        aria-hidden="true"
                      />
                    ) : (
                      <Share2 className="size-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {copiedShare
                        ? isEn
                          ? 'Link copied'
                          : 'Đã chép link'
                        : isEn
                          ? 'Share comparison'
                          : 'Sao chép link so sánh'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  role="switch"
                  aria-checked={onlyDifferences}
                  onClick={() => setOnlyDifferences((prev) => !prev)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                    onlyDifferences
                      ? 'border-primary bg-[var(--accent-selected)] text-primary'
                      : 'border-border bg-elevated text-text-secondary hover:text-foreground'
                  )}
                >
                  <span>
                    {isEn
                      ? 'Differences only'
                      : 'Chỉ hiện điểm khác biệt'}
                  </span>
                </button>
              </div>
            </div>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center justify-center gap-2.5 py-16 text-sm text-text-muted">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Loading technical specifications...'
                  : 'Đang tải thông số kỹ thuật...'}
              </span>
            </div>
          ) : details.length === 0 ? (
            <p className="py-12 text-center text-sm text-text-muted">
              {isEn
                ? 'Select at least 2 products to compare.'
                : 'Vui lòng chọn tối thiểu 2 sản phẩm để so sánh.'}
            </p>
          ) : (
            <div className="overflow-x-auto border border-border rounded-xl">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-subtle/50 align-top">
                    <th className="w-40 p-3.5 text-xs font-semibold text-text-muted">
                      {isEn ? 'Product' : 'Sản phẩm'}
                    </th>
                    {details.map((prod) => (
                      <th key={prod.id} className="p-3.5 font-normal">
                        <div className="space-y-2.5">
                          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-subtle">
                            {prod.thumbnail.url ? (
                              <Image
                                src={prod.thumbnail.url}
                                alt={prod.thumbnail.alt || prod.name}
                                fill
                                sizes="240px"
                                referrerPolicy="no-referrer"
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-xs text-text-muted">
                                {prod.category.name}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => removeCompare(prod.id)}
                              aria-label={`${isEn ? 'Remove' : 'Bỏ'} ${prod.name}`}
                              className="absolute right-2 top-2 inline-flex size-6 items-center justify-center rounded-md border border-border bg-elevated/90 text-text-muted hover:text-foreground cursor-pointer"
                            >
                              <X className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="space-y-1">
                            <p className="text-[11px] text-text-muted">
                              {prod.category.name}
                              {prod.sku ? ` · ${prod.sku}` : ''}
                            </p>
                            <Link
                              href={prod.canonicalPath}
                              onClick={() => setModalOpen(false)}
                              className="block text-sm font-semibold leading-snug text-foreground hover:text-primary transition-colors line-clamp-2"
                            >
                              {prod.name}
                            </Link>
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-border">
                  {/* Price row */}
                  <tr>
                    <td className="p-3.5 text-xs font-medium text-text-muted bg-subtle/25">
                      {isEn ? 'Price' : 'Giá niêm yết'}
                    </td>
                    {details.map((prod) => {
                      const isBestPrice =
                        lowestPriceAmount !== null &&
                        prod.price?.amount === lowestPriceAmount;
                      return (
                        <td key={prod.id} className="p-3.5 align-middle">
                          <div className="space-y-0.5">
                            <PriceDisplay price={prod.price} size="sm" />
                            {isBestPrice && (
                              <p className="text-[11px] font-medium text-primary">
                                {isEn ? 'Lowest price' : 'Mức giá tốt nhất'}
                              </p>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Availability row */}
                  <tr>
                    <td className="p-3.5 text-xs font-medium text-text-muted bg-subtle/25">
                      {isEn ? 'Availability' : 'Tình trạng'}
                    </td>
                    {details.map((prod) => (
                      <td key={prod.id} className="p-3.5 align-middle">
                        <AvailabilityBadge status={prod.availability} />
                      </td>
                    ))}
                  </tr>

                  {/* Variants row */}
                  <tr>
                    <td className="p-3.5 text-xs font-medium text-text-muted bg-subtle/25">
                      {isEn ? 'Variants' : 'Phiên bản'}
                    </td>
                    {details.map((prod) => (
                      <td
                        key={prod.id}
                        className="p-3.5 text-xs text-text-secondary align-top"
                      >
                        {prod.variants.length > 0
                          ? prod.variants.map((v) => v.label).join(' · ')
                          : isEn
                            ? 'Standard version'
                            : 'Phiên bản tiêu chuẩn'}
                      </td>
                    ))}
                  </tr>

                  {/* 3D Preview support */}
                  <tr>
                    <td className="p-3.5 text-xs font-medium text-text-muted bg-subtle/25">
                      {isEn ? '3D View' : 'Xem 3D 360°'}
                    </td>
                    {details.map((prod) => (
                      <td key={prod.id} className="p-3.5 text-xs align-middle">
                        {prod.hasModel3d ? (
                          <span className="inline-flex items-center gap-1 font-medium text-primary">
                            <Box className="size-3.5" aria-hidden="true" />
                            <span>
                              {isEn ? 'Interactive 3D' : 'Hỗ trợ 3D 360°'}
                            </span>
                          </span>
                        ) : (
                          <span className="text-text-muted">
                            {isEn ? '2D gallery' : 'Thư viện ảnh 2D'}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Unified technical attributes */}
                  {attributeRows.map((row) => (
                    <tr
                      key={row.key}
                      className={cn(row.differs && 'bg-[var(--accent-selected)]/35')}
                    >
                      <td className="p-3.5 text-xs font-medium text-text-muted bg-subtle/25">
                        {formatAttributeKeyLabel(row.label, locale)}
                      </td>
                      {row.values.map((val, idx) => (
                        <td
                          key={`${row.key}-${details[idx]?.id ?? idx}`}
                          className="p-3.5 text-xs text-foreground tm-tabular align-top"
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}

                  {/* Action row */}
                  <tr>
                    <td className="p-3.5 text-xs font-medium text-text-muted bg-subtle/25">
                      {isEn ? 'Actions' : 'Thao tác'}
                    </td>
                    {details.map((prod) => {
                      const compareStock =
                        typeof prod.variants[0]?.stock === 'number'
                          ? prod.variants[0].stock
                          : prod.stock;
                      const canBuy =
                        typeof prod.price?.amount === 'number' &&
                        prod.price.amount > 0 &&
                        prod.availability !== 'out_of_stock' &&
                        (typeof compareStock !== 'number' || compareStock > 0);
                      const quoteHref = `/contact?product=${encodeURIComponent(
                        prod.sku ? `${prod.name} (${prod.sku})` : prod.name
                      )}&slug=${encodeURIComponent(prod.slug)}`;

                      return (
                        <td key={prod.id} className="p-3.5 align-top">
                          <div className="flex flex-col gap-2">
                            {canBuy ? (
                              <Button
                                type="button"
                                size="sm"
                                className="w-full h-8 text-xs gap-1.5"
                                onClick={() => {
                                  void addItem(
                                    {
                                      productId: prod.id,
                                      slug: prod.slug,
                                      sku: prod.sku ?? prod.slug,
                                      name: prod.name,
                                      variantLabel:
                                        prod.variants[0]?.label ??
                                        prod.category.name,
                                      unitPrice: prod.price?.amount ?? 0,
                                      thumbnailUrl: prod.thumbnail.url ?? '',
                                      categoryName: prod.category.name,
                                      ...(typeof compareStock === 'number'
                                        ? { maxStock: compareStock }
                                        : {}),
                                    },
                                    1,
                                    { openDrawer: true }
                                  );
                                  setModalOpen(false);
                                }}
                              >
                                <ShoppingBag className="size-3.5" aria-hidden="true" />
                                <span>{dict.product.addToCart}</span>
                              </Button>
                            ) : (
                              <Button
                                asChild
                                size="sm"
                                className="w-full h-8 text-xs gap-1.5"
                              >
                                <Link
                                  href={quoteHref}
                                  onClick={() => setModalOpen(false)}
                                >
                                  <span>{dict.product.requestQuote}</span>
                                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                                </Link>
                              </Button>
                            )}
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              className="w-full h-8 text-xs"
                            >
                              <Link
                                href={prod.canonicalPath}
                                onClick={() => setModalOpen(false)}
                              >
                                {isEn ? 'View details' : 'Xem chi tiết'}
                              </Link>
                            </Button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
