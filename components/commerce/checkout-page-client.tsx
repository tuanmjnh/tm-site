'use client';

import * as React from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Landmark,
  Loader2,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  OrderApiError,
  useCart,
  type CustomerOrder,
} from '@/components/commerce/cart-provider';
import { useFirebaseAuth } from '@/components/firebase/firebase-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { formatPrice } from '@/lib/i18n/formatters';
import { cn } from '@/lib/utils';

export function CheckoutPageClient() {
  const { locale, dict } = useLocale();
  const { user, profile, signInWithGoogle } = useFirebaseAuth();
  const {
    items,
    promoCode,
    subtotal,
    shippingFee,
    discountAmount,
    total,
    placeOrder,
    syncServerPreview,
    serverPreview,
    syncItemStock,
  } = useCart();

  const [draft, setDraft] = React.useState<{
    fullName?: string;
    phone?: string;
    email?: string;
    address?: string;
    city?: string;
  }>({});
  const [note, setNote] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState<
    'cod' | 'bank_transfer'
  >('cod');
  const [submitting, setSubmitting] = React.useState(false);
  const [confirmedOrder, setConfirmedOrder] =
    React.useState<CustomerOrder | null>(null);
  const [stockAlert, setStockAlert] = React.useState<string | null>(null);
  const [vietQrDataUrl, setVietQrDataUrl] = React.useState<string>('');

  const fullName =
    draft.fullName ?? profile?.displayName ?? user?.displayName ?? '';
  const phone = draft.phone ?? profile?.phone ?? '';
  const email = draft.email ?? profile?.email ?? user?.email ?? '';
  const address = draft.address ?? profile?.address ?? '';
  const city = draft.city ?? profile?.city ?? '';

  const setFullName = (v: string) =>
    setDraft((prev) => ({ ...prev, fullName: v }));
  const setPhone = (v: string) => setDraft((prev) => ({ ...prev, phone: v }));
  const setEmail = (v: string) => setDraft((prev) => ({ ...prev, email: v }));
  const setAddress = (v: string) =>
    setDraft((prev) => ({ ...prev, address: v }));
  const setCity = (v: string) => setDraft((prev) => ({ ...prev, city: v }));

  const cartSignature = React.useMemo(
    () =>
      `${promoCode}|${items
        .map((i) => `${i.productId}:${i.sku}:${i.quantity}`)
        .join(',')}`,
    [items, promoCode]
  );

  const idempotencyKeyRef = React.useRef<{ sig: string; key: string }>({
    sig: '',
    key: '',
  });

  // Refresh authoritative totals & promotions from server before placing order
  React.useEffect(() => {
    if (items.length === 0) return;
    void syncServerPreview();
  }, [cartSignature, items.length, syncServerPreview]);

  // Generate scannable VietQR preview when bank_transfer is selected
  React.useEffect(() => {
    if (paymentMethod !== 'bank_transfer') return;
    const payload = `TMSITE|BANK|AMOUNT:${total}|REF:${confirmedOrder?.orderCode ?? 'PENDING'}`;
    QRCode.toDataURL(payload, { width: 200, margin: 1 })
      .then((url) => setVietQrDataUrl(url))
      .catch(() => setVietQrDataUrl(''));
  }, [paymentMethod, total, confirmedOrder?.orderCode]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (
      fullName.trim().length < 2 ||
      phone.trim().length < 7 ||
      address.trim().length < 5 ||
      city.trim().length < 2
    ) {
      toast.error(
        locale === 'en'
          ? 'Please complete all required shipping fields.'
          : 'Vui lòng điền đầy đủ họ tên, số điện thoại, địa chỉ và thành phố.'
      );
      return;
    }

    if (idempotencyKeyRef.current.sig !== cartSignature || !idempotencyKeyRef.current.key) {
      const nextKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      idempotencyKeyRef.current = { sig: cartSignature, key: nextKey };
    }

    setSubmitting(true);
    setStockAlert(null);
    try {
      const order = await placeOrder({
        customerName: fullName,
        customerEmail: email || user?.email || '',
        customerPhone: phone,
        shippingAddress: address,
        shippingCity: city,
        note,
        paymentMethod,
        idempotencyKey: idempotencyKeyRef.current.key,
      });
      idempotencyKeyRef.current = { sig: '', key: '' };
      setConfirmedOrder(order);
      toast.success(dict.checkout.confirmedTitle);
    } catch (err) {
      if (err instanceof OrderApiError && err.status === 409) {
        idempotencyKeyRef.current = { sig: '', key: '' };
        setStockAlert(err.message);
        if (err.item) {
          syncItemStock(err.item.productId, err.item.sku, err.item.available);
        }
        toast.error(err.message);
        void syncServerPreview();
      } else {
        toast.error(
          locale === 'en'
            ? 'Unable to place order right now. Please try again.'
            : 'Chưa thể tạo đơn hàng lúc này. Vui lòng thử lại.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmedOrder) {
    return (
      <div className="tm-bento-surface mx-auto max-w-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[var(--status-success-surface)] text-status-success">
            <CheckCircle2 className="size-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {dict.checkout.confirmedTitle}
            </h1>
            <p className="text-sm text-text-secondary">
              {dict.checkout.confirmedDesc}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-subtle/60 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-text-muted">{dict.checkout.orderCode}</dt>
            <dd className="mt-0.5 font-mono font-semibold text-foreground">
              {confirmedOrder.orderCode}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">{dict.cart.total}</dt>
            <dd className="mt-0.5 font-mono font-semibold text-foreground tm-tabular">
              {formatPrice(confirmedOrder.total, 'VND', locale)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">{dict.checkout.fullName}</dt>
            <dd className="mt-0.5 text-foreground">
              {confirmedOrder.customerName} · {confirmedOrder.customerPhone}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">{dict.checkout.address}</dt>
            <dd className="mt-0.5 text-foreground">
              {confirmedOrder.shippingAddress}, {confirmedOrder.shippingCity}
            </dd>
          </div>
        </dl>

        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-foreground">
            {dict.checkout.orderSummary}
          </h2>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {confirmedOrder.itemsSummary.map((item, idx) => (
              <li
                key={`${item.productId}-${idx}`}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">
                    {item.name}
                  </p>
                  <p className="text-xs text-text-muted">
                    {item.variantLabel ? `${item.variantLabel} · ` : ''}×
                    {item.quantity}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-foreground tm-tabular">
                  {formatPrice(item.unitPrice * item.quantity, 'VND', locale)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Button asChild>
            <Link
              href={`/orders/lookup?code=${encodeURIComponent(confirmedOrder.orderCode)}`}
            >
              {dict.orderLookup.title}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/account">{dict.checkout.viewOrders}</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/products">{dict.checkout.continueShopping}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="tm-bento-surface mx-auto max-w-xl p-8 text-center space-y-4">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-subtle text-text-muted">
          <ShoppingBag className="size-5" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">
          {dict.cart.emptyTitle}
        </h2>
        <Button asChild>
          <Link href="/products">{dict.common.products}</Link>
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-8 lg:grid-cols-12"
    >
      {/* Left column: shipping + payment */}
      <div className="space-y-6 lg:col-span-7">
        {!user && (
          <div className="tm-bento-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed text-text-secondary">
              {dict.checkout.signInToSync}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void signInWithGoogle()}
              className="whitespace-nowrap shrink-0"
            >
              {dict.header.signInGoogle}
            </Button>
          </div>
        )}

        <div className="tm-bento-surface p-6 space-y-5">
          <h2 className="text-base font-semibold text-foreground">
            {dict.checkout.shippingInfo}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="checkout-name">{dict.checkout.fullName} *</Label>
              <Input
                id="checkout-name"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="checkout-phone">{dict.checkout.phone} *</Label>
              <Input
                id="checkout-phone"
                required
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="checkout-email">{dict.checkout.email}</Label>
              <Input
                id="checkout-email"
                type="email"
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="checkout-city">{dict.checkout.city} *</Label>
              <Input
                id="checkout-city"
                required
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="checkout-address">{dict.checkout.address} *</Label>
            <Input
              id="checkout-address"
              required
              maxLength={240}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="checkout-note">{dict.checkout.note}</Label>
            <Textarea
              id="checkout-note"
              rows={3}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        {/* Payment selection */}
        <div className="tm-bento-surface p-6 space-y-4">
          <h2 className="text-base font-semibold text-foreground">
            {dict.checkout.paymentMethod}
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('cod')}
              className={cn(
                'flex items-start gap-3 rounded-lg border p-4 text-left transition-colors cursor-pointer',
                paymentMethod === 'cod'
                  ? 'border-primary bg-[var(--accent-selected)]'
                  : 'border-border bg-elevated hover:border-[var(--border-strong)]'
              )}
            >
              <Banknote
                className="mt-0.5 size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {dict.checkout.codLabel}
                </p>
                <p className="text-xs leading-relaxed text-text-secondary">
                  {dict.checkout.codDesc}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('bank_transfer')}
              className={cn(
                'flex items-start gap-3 rounded-lg border p-4 text-left transition-colors cursor-pointer',
                paymentMethod === 'bank_transfer'
                  ? 'border-primary bg-[var(--accent-selected)]'
                  : 'border-border bg-elevated hover:border-[var(--border-strong)]'
              )}
            >
              <Landmark
                className="mt-0.5 size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {dict.checkout.bankLabel}
                </p>
                <p className="text-xs leading-relaxed text-text-secondary">
                  {dict.checkout.bankDesc}
                </p>
              </div>
            </button>
          </div>

          {paymentMethod === 'bank_transfer' && vietQrDataUrl && (
            <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-subtle/60 p-4 sm:flex-row">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={vietQrDataUrl}
                alt={dict.checkout.bankQrTitle}
                width={128}
                height={128}
                className="rounded-lg border border-border bg-white p-1.5"
              />
              <div className="space-y-1 text-center sm:text-left">
                <p className="text-sm font-semibold text-foreground">
                  {dict.checkout.bankQrTitle}
                </p>
                <p className="text-xs leading-relaxed text-text-secondary">
                  {dict.checkout.bankQrHint}
                </p>
                <p className="font-mono text-xs font-semibold text-foreground tm-tabular">
                  {formatPrice(total, 'VND', locale)}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right column: order summary */}
      <aside className="lg:col-span-5">
        <div className="tm-bento-surface space-y-5 p-6 lg:sticky lg:top-20">
          <h2 className="text-base font-semibold text-foreground">
            {dict.checkout.orderSummary}
          </h2>

          <ul className="max-h-72 divide-y divide-border overflow-y-auto pr-1">
            {items.map((item) => {
              const previewItem = serverPreview?.items?.find(
                (p) => p.productId === item.productId && (p.sku || '') === (item.sku || '')
              );
              const isShort =
                previewItem?.stockStatus === 'out_of_stock' ||
                previewItem?.stockStatus === 'insufficient';
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {item.name}
                    </p>
                    <p className="text-xs text-text-muted">
                      {item.variantLabel ? `${item.variantLabel} · ` : ''}×
                      {item.quantity}
                    </p>
                    {isShort && typeof previewItem?.availableStock === 'number' && (
                      <p className="mt-0.5 text-[11px] font-medium text-status-danger">
                        {previewItem.availableStock <= 0
                          ? locale === 'en'
                            ? 'Out of stock — remove to continue'
                            : 'Đã hết hàng — cần xóa để đặt đơn'
                          : locale === 'en'
                            ? `Only ${previewItem.availableStock} left`
                            : `Chỉ còn ${previewItem.availableStock} sp trong kho`}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-foreground tm-tabular">
                    {formatPrice(item.unitPrice * item.quantity, 'VND', locale)}
                  </span>
                </li>
              );
            })}
          </ul>

          {(stockAlert || serverPreview?.hasStockIssue) && (
            <div
              role="alert"
              className="space-y-2 rounded-lg border border-status-danger/40 bg-status-danger/10 p-3 text-xs text-foreground"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-status-danger"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">
                  {stockAlert ||
                    (locale === 'en'
                      ? 'Some items in your cart exceed current stock. Update quantities to continue.'
                      : 'Một số sản phẩm trong giỏ đã thay đổi tồn kho. Vui lòng điều chỉnh để tiếp tục.')}
                </p>
              </div>
              {serverPreview?.hasStockIssue && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    for (const pit of serverPreview.items ?? []) {
                      if (
                        (pit.stockStatus === 'out_of_stock' ||
                          pit.stockStatus === 'insufficient') &&
                        typeof pit.availableStock === 'number'
                      ) {
                        syncItemStock(pit.productId, pit.sku, pit.availableStock);
                      }
                    }
                    setStockAlert(null);
                  }}
                  className="h-7 text-xs"
                >
                  {locale === 'en'
                    ? 'Auto-adjust cart to available stock'
                    : 'Tự động cập nhật theo tồn kho'}
                </Button>
              )}
            </div>
          )}

          <Separator />

          <dl className="space-y-2 text-sm">
            <div className="flex justify-between text-text-secondary">
              <dt>{dict.cart.subtotal}</dt>
              <dd className="font-mono tm-tabular">
                {formatPrice(subtotal, 'VND', locale)}
              </dd>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-status-success">
                <dt>{dict.cart.discount}</dt>
                <dd className="font-mono tm-tabular">
                  -{formatPrice(discountAmount, 'VND', locale)}
                </dd>
              </div>
            )}
            <div className="flex justify-between text-text-secondary">
              <dt>{dict.cart.shipping}</dt>
              <dd className="font-mono tm-tabular">
                {shippingFee === 0
                  ? dict.cart.shippingFree
                  : formatPrice(shippingFee, 'VND', locale)}
              </dd>
            </div>
            <Separator className="my-2" />
            <div className="flex justify-between text-base font-semibold text-foreground">
              <dt>{dict.cart.total}</dt>
              <dd className="font-mono tm-tabular">
                {formatPrice(total, 'VND', locale)}
              </dd>
            </div>
          </dl>

          <Button
            type="submit"
            size="lg"
            disabled={submitting || Boolean(serverPreview?.hasStockIssue)}
            className="w-full"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>{dict.checkout.placingOrder}</span>
              </>
            ) : (
              <>
                <span>{dict.checkout.placeOrder}</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </>
            )}
          </Button>

          <p className="flex items-start gap-2 text-xs text-text-muted">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-text-secondary"
              aria-hidden="true"
            />
            <span>{dict.product.warrantyNote}</span>
          </p>
        </div>
      </aside>
    </form>
  );
}
