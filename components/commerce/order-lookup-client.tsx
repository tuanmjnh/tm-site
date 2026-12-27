'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Package,
  PackageSearch,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useCart } from '@/components/commerce/cart-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { formatDate, formatPrice } from '@/lib/i18n/formatters';
import type { PublicOrderLookupResult } from '@/app/api/v1/public/orders/lookup/route';
import { cn } from '@/lib/utils';

function digitsOnly(v: string): string {
  return v.replace(/\D/g, '');
}

const PROGRESS_STEPS: PublicOrderLookupResult['status'][] = [
  'pending',
  'confirmed',
  'shipping',
  'delivered',
];

export function OrderLookupClient({
  initialCode = '',
}: {
  initialCode?: string;
}) {
  const { locale, dict } = useLocale();
  const { orders } = useCart();

  const [code, setCode] = React.useState(initialCode);
  const [phone, setPhone] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [searched, setSearched] = React.useState(false);
  const [lookupError, setLookupError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<PublicOrderLookupResult | null>(
    null
  );

  async function runLookup(targetCode: string, targetPhone: string) {
    const cleanCode = targetCode.trim().toUpperCase();
    const cleanPhone = targetPhone.trim();
    if (!cleanCode || !cleanPhone) return;

    setLoading(true);
    setSearched(true);
    setLookupError(null);
    setResult(null);

    try {
      const params = new URLSearchParams({
        code: cleanCode,
        phone: cleanPhone,
      });
      const res = await fetch(`/api/v1/public/orders/lookup?${params}`, {
        cache: 'no-store',
      });
      if (res.status === 429) {
        setLookupError(
          locale === 'en'
            ? 'Too many lookup attempts. Please wait a few minutes and try again.'
            : 'Bạn đã tra cứu quá nhiều lần. Vui lòng chờ vài phút rồi thử lại.'
        );
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          found?: boolean;
          order?: PublicOrderLookupResult;
        };
        if (data.found && data.order) {
          setResult(data.order);
          return;
        }
      }

      const targetDigits = digitsOnly(cleanPhone);
      const localMatch = orders.find(
        (o) =>
          o.orderCode.toUpperCase() === cleanCode &&
          digitsOnly(o.customerPhone) === targetDigits
      );
      if (localMatch) {
        setResult({
          orderCode: localMatch.orderCode,
          status: localMatch.status,
          paymentStatus:
            localMatch.paymentMethod === 'bank_transfer' ? 'paid' : 'unpaid',
          paymentMethod: localMatch.paymentMethod,
          customerName: localMatch.customerName,
          shippingCity: localMatch.shippingCity,
          subtotal: localMatch.subtotal,
          shippingFee: localMatch.shippingFee,
          discountAmount: localMatch.discountAmount,
          total: localMatch.total,
          currency: 'VND',
          createdAtIso: localMatch.createdAtIso,
          items: localMatch.itemsSummary.map((i) => ({
            name: i.name,
            sku: i.sku,
            variantLabel: i.variantLabel,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
          })),
        });
      }
    } catch {
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runLookup(code, phone);
  }

  function statusLabel(status: PublicOrderLookupResult['status']): string {
    switch (status) {
      case 'confirmed':
        return dict.account.orderStatusConfirmed;
      case 'shipping':
        return dict.account.orderStatusShipping;
      case 'delivered':
        return dict.account.orderStatusDelivered;
      case 'cancelled':
        return dict.common.cancel;
      default:
        return dict.account.orderStatusPending;
    }
  }

  const activeStepIndex = result ? PROGRESS_STEPS.indexOf(result.status) : -1;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <form
        onSubmit={handleSubmit}
        className="tm-bento-surface p-6 sm:p-8 space-y-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="lookup-code">{dict.orderLookup.codeLabel}</Label>
            <Input
              id="lookup-code"
              required
              maxLength={32}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={dict.orderLookup.codePlaceholder}
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lookup-phone">{dict.orderLookup.phoneLabel}</Label>
            <Input
              id="lookup-phone"
              type="tel"
              required
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={dict.orderLookup.phonePlaceholder}
              className="font-mono"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-text-muted">
            {dict.orderLookup.sampleHint}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>{dict.orderLookup.searching}</span>
                </>
              ) : (
                <>
                  <Search className="size-4" aria-hidden="true" />
                  <span>{dict.orderLookup.submitBtn}</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </form>

      {searched && !loading && !result && (
        <div className="tm-bento-surface flex flex-col items-center gap-3 p-8 text-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-subtle text-text-muted">
            <PackageSearch className="size-5" aria-hidden="true" />
          </div>
          <p className="max-w-md text-sm text-text-secondary">
            {lookupError ?? dict.orderLookup.notFound}
          </p>
        </div>
      )}

      {result && (
        <article className="tm-bento-surface p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
            <div className="space-y-1">
              <p className="text-xs text-text-muted">
                {dict.checkout.orderCode}
              </p>
              <h2 className="font-mono text-xl font-semibold text-foreground">
                {result.orderCode}
              </h2>
              <p className="text-xs text-text-secondary">
                {dict.orderLookup.orderDate}:{' '}
                {formatDate(result.createdAtIso, locale)}
              </p>
            </div>
            <div className="text-left sm:text-right space-y-1">
              <p className="text-sm font-semibold text-primary">
                {statusLabel(result.status)}
              </p>
              <p className="font-mono text-lg font-semibold text-foreground tm-tabular">
                {formatPrice(result.total, result.currency, locale)}
              </p>
            </div>
          </div>

          {result.status === 'cancelled' ? (
            <div className="flex items-center gap-2 rounded-lg border border-border bg-subtle/50 p-4 text-sm text-status-danger">
              <XCircle className="size-4 shrink-0" aria-hidden="true" />
              <span>{dict.common.cancel}</span>
            </div>
          ) : (
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PROGRESS_STEPS.map((step, idx) => {
                const reached = activeStepIndex >= idx;
                const Icon =
                  step === 'pending'
                    ? Clock
                    : step === 'confirmed'
                      ? Package
                      : step === 'shipping'
                        ? Truck
                        : CheckCircle2;
                return (
                  <li
                    key={step}
                    className={cn(
                      'rounded-lg border p-3 space-y-1.5 transition-colors',
                      reached
                        ? 'border-primary/50 bg-[var(--accent-selected)]'
                        : 'border-border bg-subtle/40 opacity-60'
                    )}
                  >
                    <Icon
                      className={cn(
                        'size-4',
                        reached ? 'text-primary' : 'text-text-muted'
                      )}
                      aria-hidden="true"
                    />
                    <p className="text-xs font-medium text-foreground">
                      {statusLabel(step)}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}

          <dl className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-subtle/40 p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-text-muted">
                {dict.checkout.fullName}
              </dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {result.customerName || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">
                {dict.orderLookup.shippingTo}
              </dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {result.shippingCity || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">
                {dict.orderLookup.paymentStatus}
              </dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {result.paymentMethod === 'bank_transfer'
                  ? 'VietQR'
                  : 'COD'}{' '}
                ·{' '}
                {result.paymentStatus === 'paid'
                  ? locale === 'en'
                    ? 'Paid'
                    : 'Đã thanh toán'
                  : locale === 'en'
                    ? 'Pending payment'
                    : 'Chờ thanh toán'}
              </dd>
            </div>
          </dl>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">
              {dict.orderLookup.itemsTitle}
            </h3>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {result.items.map((item, idx) => (
                <li
                  key={`${item.sku || item.name}-${idx}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {item.name}
                    </p>
                    <p className="text-xs text-text-muted">
                      {item.variantLabel ? `${item.variantLabel} · ` : ''}
                      {item.sku ? `${item.sku} · ` : ''}×{item.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-foreground tm-tabular">
                    {formatPrice(
                      item.unitPrice * item.quantity,
                      result.currency,
                      locale
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <Separator />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setResult(null);
                setSearched(false);
                setCode('');
                setPhone('');
              }}
            >
              {dict.orderLookup.trackAnother}
            </Button>
            <Button asChild size="sm">
              <Link href="/products">{dict.checkout.continueShopping}</Link>
            </Button>
          </div>
        </article>
      )}
    </div>
  );
}
