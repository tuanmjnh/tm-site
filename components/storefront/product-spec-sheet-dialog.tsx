'use client';

import * as React from 'react';
import Image from 'next/image';
import { Check, Copy, Download, FileText, Printer } from 'lucide-react';
import { toast } from 'sonner';
import type {
  AvailabilityStatus,
  PublicPriceDTO,
  PublicProductDetailDTO,
  PublicProductVariantAttrDTO,
} from '@/lib/api/schemas';
import { useLocale } from '@/components/i18n/locale-provider';
import {
  formatAttributeKeyLabel,
  formatVariantAttributesInline,
} from '@/lib/storefront/display-labels';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { copyTextToClipboard } from '@/lib/utils/clipboard';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatSpecPrice(
  price: PublicPriceDTO | undefined,
  isEn: boolean
): string {
  if (!price || typeof price.amount !== 'number' || price.amount <= 0) {
    return isEn ? 'Contact for quote' : 'Liên hệ báo giá';
  }
  const cur = (price.currency || 'VND').toUpperCase();
  if (cur === 'VND') {
    return `${price.amount.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ₫`;
  }
  return `${price.amount.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ${cur}`;
}

function formatAvailabilityLabel(
  status: AvailabilityStatus | undefined,
  isEn: boolean
): string {
  switch (status) {
    case 'in_stock':
      return isEn ? 'In stock' : 'Còn hàng';
    case 'low_stock':
      return isEn ? 'Low stock' : 'Sắp hết hàng';
    case 'out_of_stock':
      return isEn ? 'Out of stock' : 'Tạm hết hàng';
    case 'preorder':
      return isEn ? 'Pre-order' : 'Đặt trước';
    default:
      return isEn ? 'Request quote' : 'Liên hệ báo giá';
  }
}

export function buildSpecSheetPlainText(params: {
  product: PublicProductDetailDTO;
  brandName?: string;
  activeSku: string;
  activeBarcode?: string;
  activeVariantLabel?: string;
  activeStock?: number;
  activeAttributes?: PublicProductVariantAttrDTO[];
  activePrice?: PublicPriceDTO;
  activeAvailability?: AvailabilityStatus;
  pageUrl: string;
  locale: 'vi' | 'en';
}): string {
  const {
    product,
    brandName,
    activeSku,
    activeBarcode,
    activeVariantLabel,
    activeStock,
    activeAttributes,
    activePrice,
    activeAvailability,
    pageUrl,
    locale,
  } = params;
  const isEn = locale === 'en';
  const lines: string[] = [];
  if (brandName) lines.push(brandName.toUpperCase());
  lines.push(product.name);
  lines.push(
    `${isEn ? 'Category' : 'Danh mục'}: ${product.category.name} | SKU: ${activeSku}${activeBarcode ? ` | Barcode: ${activeBarcode}` : ''}`
  );
  if (activeVariantLabel) {
    lines.push(`${isEn ? 'Selected variant' : 'Phiên bản'}: ${activeVariantLabel}`);
  }
  if (activeAttributes && activeAttributes.length > 0) {
    lines.push(
      `${isEn ? 'Configuration options' : 'Thông số phiên bản'}: ${formatVariantAttributesInline(
        activeAttributes,
        locale
      )}`
    );
  }
  const stockNote =
    typeof activeStock === 'number'
      ? ` · ${activeStock} ${product.uom || (isEn ? 'units' : 'sp')}`
      : '';
  lines.push(
    `${isEn ? 'Price' : 'Giá niêm yết'}: ${formatSpecPrice(activePrice, isEn)} (${formatAvailabilityLabel(activeAvailability, isEn)}${stockNote})`
  );
  if (product.shortDescription) {
    lines.push('');
    lines.push(product.shortDescription);
  }
  if (product.attributes.length > 0) {
    lines.push('');
    lines.push(isEn ? 'TECHNICAL SPECIFICATIONS:' : 'THÔNG SỐ KỸ THUẬT:');
    for (const attr of product.attributes) {
      lines.push(
        `- ${formatAttributeKeyLabel(attr.label, locale)}: ${attr.value}`
      );
    }
  }
  if (product.variants.length > 1) {
    lines.push('');
    lines.push(
      isEn ? 'AVAILABLE CONFIGURATIONS:' : 'CÁC PHIÊN BẢN CẤU HÌNH:'
    );
    for (const v of product.variants) {
      lines.push(
        `- ${v.label} (SKU: ${v.sku ?? activeSku}) — ${formatSpecPrice(
          v.price ?? product.price,
          isEn
        )} [${formatAvailabilityLabel(v.availability ?? product.availability, isEn)}]`
      );
    }
  }
  lines.push('');
  lines.push(`${isEn ? 'Product link' : 'Đường dẫn'}: ${pageUrl}`);
  return lines.join('\n');
}

export function ProductSpecSheetDialog({
  product,
  brandName,
  activeSku,
  activeBarcode,
  activeVariantLabel,
  activeStock,
  activeAttributes,
  activeThumbnailUrl,
  activePrice,
  activeAvailability,
}: {
  product: PublicProductDetailDTO;
  brandName?: string;
  activeSku: string;
  activeBarcode?: string;
  activeVariantLabel?: string;
  activeStock?: number;
  activeAttributes?: PublicProductVariantAttrDTO[];
  activeThumbnailUrl?: string;
  activePrice?: PublicPriceDTO;
  activeAvailability?: AvailabilityStatus;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const [open, setOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const pageUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${product.canonicalPath}`
      : product.canonicalPath;

  const priceText = formatSpecPrice(activePrice, isEn);
  const availabilityText = formatAvailabilityLabel(activeAvailability, isEn);
  const previewImageUrl = activeThumbnailUrl || product.thumbnail.url;

  async function handleCopyText() {
    const plain = buildSpecSheetPlainText({
      product,
      brandName,
      activeSku,
      activeBarcode,
      activeVariantLabel,
      activeStock,
      activeAttributes,
      activePrice,
      activeAvailability,
      pageUrl,
      locale,
    });
    const ok = await copyTextToClipboard(plain);
    if (ok) {
      setCopied(true);
      toast.success(
        isEn
          ? 'Specification sheet copied to clipboard.'
          : 'Đã sao chép bảng thông số kỹ thuật.'
      );
      window.setTimeout(() => setCopied(false), 2000);
      return;
    }
    toast.error(
      isEn
        ? 'Could not copy to clipboard.'
        : 'Không thể sao chép vào bộ nhớ tạm.'
    );
  }

  function handlePrint() {
    if (typeof window === 'undefined') return;
    try {
      window.print();
    } catch {
      toast.error(
        isEn
          ? 'Printing is blocked in this preview window.'
          : 'Trình duyệt xem trước đang chặn chức năng in.'
      );
    }
  }

  function handleDownloadHtml() {
    if (typeof window === 'undefined') return;
    const rowsHtml = product.attributes
      .map(
        (attr) =>
          `<tr><th>${escapeHtml(formatAttributeKeyLabel(attr.label, locale))}</th><td>${escapeHtml(attr.value)}</td></tr>`
      )
      .join('');
    const variantsRowsHtml = product.variants
      .map(
        (v) =>
          `<tr>
            <td>${escapeHtml(v.label)}</td>
            <td style="font-family:monospace">${escapeHtml(v.sku || activeSku)}${v.barcode ? `<br/><span style="color:#64748b;font-size:11px">${escapeHtml(v.barcode)}</span>` : ''}</td>
            <td>${escapeHtml(formatSpecPrice(v.price ?? product.price, isEn))}</td>
            <td>${escapeHtml(formatAvailabilityLabel(v.availability ?? product.availability, isEn))}${typeof v.stock === 'number' ? ` (${v.stock} ${escapeHtml(product.uom || '')})` : ''}</td>
          </tr>`
      )
      .join('');
    const variantsHtml =
      product.variants.length > 0
        ? `<h3 style="font-size:13px;margin:20px 0 8px;color:#334155">${isEn ? 'Available configurations' : 'Các phiên bản cấu hình'}</h3>
           <table><thead><tr><th>${isEn ? 'Variant' : 'Phiên bản'}</th><th>SKU / Barcode</th><th>${isEn ? 'Price' : 'Đơn giá'}</th><th>${isEn ? 'Status' : 'Kho'}</th></tr></thead><tbody>${variantsRowsHtml}</tbody></table>`
        : '';

    const htmlDoc = `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(product.name)} — ${isEn ? 'Specification Sheet' : 'Phiếu thông số kỹ thuật'}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 820px; margin: 32px auto; padding: 0 24px; line-height: 1.55; }
  header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: baseline; gap: 16px; }
  h1 { font-size: 22px; margin: 0 0 8px; }
  .eyebrow { font-size: 12px; color: #475569; margin: 0 0 4px; }
  .price { font-size: 18px; font-weight: 700; margin: 12px 0; font-variant-numeric: tabular-nums; }
  .meta { font-size: 13px; color: #334155; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 9px 12px; text-align: left; vertical-align: top; }
  th { background: #f8fafc; font-weight: 600; color: #334155; }
  footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; }
</style>
</head>
<body>
  <header>
    <strong>${escapeHtml(brandName || 'TM-Site')}</strong>
    <span>${isEn ? 'Technical Specification Sheet' : 'Phiếu thông số kỹ thuật'}</span>
  </header>
  <p class="eyebrow">${escapeHtml(product.category.name)} · SKU: ${escapeHtml(activeSku)}${activeBarcode ? ` · Barcode: ${escapeHtml(activeBarcode)}` : ''}${activeVariantLabel ? ` · ${escapeHtml(activeVariantLabel)}` : ''}</p>
  <h1>${escapeHtml(product.name)}</h1>
  ${product.shortDescription ? `<p class="meta">${escapeHtml(product.shortDescription)}</p>` : ''}
  <p class="price">${escapeHtml(priceText)} — <span style="font-weight:500;font-size:13px">${escapeHtml(availabilityText)}${typeof activeStock === 'number' ? ` · ${activeStock} ${escapeHtml(product.uom || (isEn ? 'units' : 'sp'))}` : ''}</span></p>
  ${
    product.attributes.length > 0
      ? `<h3 style="font-size:13px;margin:20px 0 8px;color:#334155">${isEn ? 'Technical specifications' : 'Thông số kỹ thuật'}</h3><table><tbody>${rowsHtml}</tbody></table>`
      : `<p class="meta">${isEn ? 'Contact us for full technical drawings and engineering documentation.' : 'Liên hệ bộ phận kỹ thuật để nhận bản vẽ chi tiết và hồ sơ thông số.'}</p>`
  }
  ${variantsHtml}
  <footer>${isEn ? 'Source' : 'Đường dẫn sản phẩm'}: ${escapeHtml(pageUrl)}</footer>
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spec-${product.slug}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success(
      isEn
        ? 'Downloaded specification sheet.'
        : 'Đã tải xuống phiếu thông số kỹ thuật.'
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-1.5">
          <FileText className="size-3.5" aria-hidden="true" />
          <span>{isEn ? 'Spec sheet' : 'Phiếu thông số'}</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-3xl w-[95vw] max-h-[88vh] overflow-y-auto p-5 sm:p-6 tm-spec-sheet-dialog">
        <DialogHeader className="print:hidden space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <div>
              <DialogTitle className="text-base font-semibold">
                {isEn
                  ? 'Product specification sheet'
                  : 'Phiếu thông số kỹ thuật'}
              </DialogTitle>
              <DialogDescription className="text-xs text-text-muted">
                {isEn
                  ? 'Print to PDF, download, or copy specifications for project review.'
                  : 'In ra PDF, tải về máy hoặc sao chép nhanh thông số để gửi báo giá/duyệt dự án.'}
              </DialogDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyText()}
                className="h-8 gap-1.5 text-xs"
              >
                {copied ? (
                  <Check className="size-3.5 text-status-success" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
                <span>
                  {copied
                    ? isEn
                      ? 'Copied'
                      : 'Đã chép'
                    : isEn
                      ? 'Copy text'
                      : 'Sao chép'}
                </span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadHtml}
                className="h-8 gap-1.5 text-xs"
              >
                <Download className="size-3.5" aria-hidden="true" />
                <span>{isEn ? 'Download' : 'Tải phiếu'}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handlePrint}
                className="h-8 gap-1.5 text-xs"
              >
                <Printer className="size-3.5" aria-hidden="true" />
                <span>{isEn ? 'Print / PDF' : 'In / Lưu PDF'}</span>
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Clean Printable Spec Sheet Document */}
        <div className="tm-spec-sheet-printable rounded-xl border border-border bg-background p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
            <p className="text-sm font-semibold tracking-tight text-foreground">
              {brandName || 'TM-Site'}
            </p>
            <p className="font-mono text-xs text-text-muted tm-tabular">
              SKU: {activeSku}
              {activeBarcode ? ` · ${activeBarcode}` : ''}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 items-start">
            {previewImageUrl && (
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-subtle sm:col-span-4">
                <Image
                  src={previewImageUrl}
                  alt={activeVariantLabel || product.thumbnail.alt || product.name}
                  fill
                  sizes="220px"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              </div>
            )}

            <div
              className={
                previewImageUrl
                  ? 'sm:col-span-8 space-y-2'
                  : 'sm:col-span-12 space-y-2'
              }
            >
              <p className="text-xs text-text-muted">
                {product.category.name}
                {product.brand ? ` · ${product.brand.name}` : ''}
                {activeVariantLabel ? ` · ${activeVariantLabel}` : ''}
              </p>
              <h2 className="text-lg font-semibold leading-snug text-foreground">
                {product.name}
              </h2>
              {product.shortDescription && (
                <p className="text-xs leading-relaxed text-text-secondary">
                  {product.shortDescription}
                </p>
              )}
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pt-1">
                <span className="font-mono text-base font-semibold text-foreground tm-tabular">
                  {priceText}
                </span>
                <span className="text-xs text-text-muted tm-tabular">
                  · {availabilityText}
                  {typeof activeStock === 'number'
                    ? ` (${activeStock} ${product.uom || (isEn ? 'units' : 'sp')})`
                    : ''}
                </span>
              </div>
              {activeAttributes && activeAttributes.length > 0 && (
                <p className="text-xs text-text-secondary">
                  {formatVariantAttributesInline(activeAttributes, locale)}
                </p>
              )}
            </div>
          </div>

          {product.variants.length > 1 && (
            <div className="border-t border-border pt-4 space-y-2.5">
              <p className="text-xs font-semibold text-text-muted">
                {isEn
                  ? `Available configurations (${product.variants.length})`
                  : `Các phiên bản cấu hình (${product.variants.length})`}
              </p>
              <div className="overflow-hidden rounded-lg border border-border">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-subtle/40 text-text-secondary">
                      <th className="px-3 py-2 font-medium">
                        {isEn ? 'Variant' : 'Phiên bản'}
                      </th>
                      <th className="px-3 py-2 font-medium">SKU / Barcode</th>
                      <th className="px-3 py-2 font-medium text-right">
                        {isEn ? 'Price' : 'Đơn giá'}
                      </th>
                      <th className="px-3 py-2 font-medium text-right">
                        {isEn ? 'Availability' : 'Kho'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {product.variants.map((v) => (
                      <tr key={v.id}>
                        <td className="px-3 py-2 font-medium text-foreground">
                          {v.label}
                        </td>
                        <td className="px-3 py-2 font-mono text-text-secondary tm-tabular">
                          {v.sku || activeSku}
                          {v.barcode ? ` · ${v.barcode}` : ''}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-foreground tm-tabular">
                          {formatSpecPrice(v.price ?? product.price, isEn)}
                        </td>
                        <td className="px-3 py-2 text-right text-text-secondary tm-tabular">
                          {formatAvailabilityLabel(
                            v.availability ?? product.availability,
                            isEn
                          )}
                          {typeof v.stock === 'number'
                            ? ` (${v.stock})`
                            : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {product.attributes.length > 0 && (
            <div className="border-t border-border pt-4 space-y-2.5">
              <p className="text-xs font-semibold text-text-muted">
                {isEn ? 'Technical specifications' : 'Bảng thông số kỹ thuật'}
              </p>
              <div className="overflow-hidden rounded-lg border border-border">
                <table className="w-full border-collapse text-left text-xs">
                  <tbody className="divide-y divide-border">
                    {product.attributes.map((attr, idx) => (
                      <tr key={`${attr.label}-${idx}`}>
                        <th className="w-2/5 bg-subtle/40 px-3.5 py-2.5 font-medium text-text-secondary">
                          {formatAttributeKeyLabel(attr.label, locale)}
                        </th>
                        <td className="px-3.5 py-2.5 text-foreground tm-tabular">
                          {attr.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="border-t border-border pt-3 text-[11px] text-text-muted break-all">
            {isEn ? 'Reference URL' : 'Đường dẫn tham chiếu'}: {pageUrl}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
