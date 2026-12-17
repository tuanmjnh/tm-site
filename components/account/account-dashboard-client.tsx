'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Bookmark,
  CheckCircle2,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFirebaseAuth } from '@/components/firebase/firebase-provider';
import { useCart, type CustomerOrder } from '@/components/commerce/cart-provider';
import { useLocale } from '@/components/i18n/locale-provider';
import { PWAInstallButton } from '@/components/pwa/pwa-controls';
import { formatDate, formatPrice } from '@/lib/i18n/formatters';

function OrderStatusText({
  status,
}: {
  status: CustomerOrder['status'];
}) {
  const { dict } = useLocale();
  const map: Record<
    CustomerOrder['status'],
    { label: string; colorClass: string }
  > = {
    pending: {
      label: dict.account.orderStatusPending,
      colorClass: 'text-status-warning',
    },
    confirmed: {
      label: dict.account.orderStatusConfirmed,
      colorClass: 'text-status-info',
    },
    shipping: {
      label: dict.account.orderStatusShipping,
      colorClass: 'text-primary',
    },
    delivered: {
      label: dict.account.orderStatusDelivered,
      colorClass: 'text-status-success',
    },
    cancelled: {
      label: dict.common.cancel,
      colorClass: 'text-status-danger',
    },
  };
  const info = map[status];
  return <span className={`text-xs font-medium ${info.colorClass}`}>{info.label}</span>;
}

export function AccountDashboardClient() {
  const { locale, dict } = useLocale();
  const {
    user,
    profile,
    authReady,
    signingIn,
    isRedirecting,
    platform,
    signInWithGoogle,
    signOut,
    updateShippingProfile,
  } = useFirebaseAuth();
  const { orders, ordersLoading, wishlist, toggleWishlist, addItem, cancelOrder } =
    useCart();

  const [draft, setDraft] = React.useState<{
    displayName?: string;
    phone?: string;
    address?: string;
    city?: string;
  }>({});
  const [saving, setSaving] = React.useState(false);

  const displayName = draft.displayName ?? profile?.displayName ?? '';
  const phone = draft.phone ?? profile?.phone ?? '';
  const address = draft.address ?? profile?.address ?? '';
  const city = draft.city ?? profile?.city ?? '';

  const setDisplayName = (v: string) =>
    setDraft((prev) => ({ ...prev, displayName: v }));
  const setPhone = (v: string) => setDraft((prev) => ({ ...prev, phone: v }));
  const setAddress = (v: string) =>
    setDraft((prev) => ({ ...prev, address: v }));
  const setCity = (v: string) => setDraft((prev) => ({ ...prev, city: v }));

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateShippingProfile({ displayName, phone, address, city });
      setDraft({});
      toast.success(dict.account.profileSaved);
    } catch {
      toast.error(
        locale === 'en'
          ? 'Could not update profile.'
          : 'Chưa thể cập nhật hồ sơ.'
      );
    } finally {
      setSaving(false);
    }
  }

  if (!authReady || isRedirecting) {
    return (
      <div className="tm-bento-surface flex items-center justify-center p-12 text-sm text-text-muted">
        <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
        <span>
          {isRedirecting ? dict.account.signingIn : dict.common.loading}
        </span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="tm-bento-surface mx-auto max-w-lg p-6 sm:p-8 space-y-6">
        <div className="flex size-12 items-center justify-center rounded-xl bg-subtle text-primary">
          <UserIcon className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            {dict.account.signInTitle}
          </h2>
          <p className="text-sm leading-relaxed text-text-secondary">
            {dict.account.signInDesc}
          </p>
        </div>

        <div className="space-y-3">
          <Button
            type="button"
            size="lg"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
            className="w-full"
          >
            {signingIn ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>{dict.account.signingIn}</span>
              </>
            ) : (
              <>
                <LogIn className="size-4" aria-hidden="true" />
                <span>{dict.account.signInGoogleBtn}</span>
              </>
            )}
          </Button>

          <Button asChild variant="outline" size="lg" className="w-full">
            <Link href="/orders/lookup">{dict.orderLookup.title}</Link>
          </Button>
        </div>

        {platform.shouldUseRedirectAuth && (
          <div className="flex items-start gap-2.5 rounded-lg border border-border bg-subtle/60 p-3 text-xs leading-relaxed text-text-secondary">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-status-success"
              aria-hidden="true"
            />
            <div className="space-y-2">
              <p>
                {locale === 'en'
                  ? platform.isStandalone
                    ? 'PWA Standalone mode detected: Google Sign-In uses first-party redirect so iOS/Android never block popups.'
                    : 'Mobile / iOS Safari mode: Google Sign-In uses secure full-page redirect without popup blocking.'
                  : platform.isStandalone
                    ? 'Đang mở dạng PWA: hệ thống tự động dùng đăng nhập chuyển hướng qua tên miền chính để iOS/Android không chặn popup.'
                    : 'Đang dùng trên di động / iOS: hệ thống tự động dùng đăng nhập chuyển hướng bảo mật để tránh bị trình duyệt chặn popup.'}
              </p>
              {!platform.isStandalone && <PWAInstallButton compact />}
            </div>
          </div>
        )}

        {orders.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-semibold text-foreground">
                {dict.account.ordersTab} ({orders.length})
              </p>
              <ul className="space-y-2">
                {orders.slice(0, 3).map((order) => (
                  <li
                    key={order.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-subtle/50 px-3 py-2 text-xs"
                  >
                    <span className="font-mono font-medium text-foreground">
                      {order.orderCode}
                    </span>
                    <span className="font-mono text-text-secondary tm-tabular">
                      {formatPrice(order.total, 'VND', locale)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* User identity card */}
      <div className="tm-bento-surface flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-4">
          {user.photoURL ? (
            <div className="relative size-14 shrink-0 overflow-hidden rounded-full border border-border">
              <Image
                src={user.photoURL}
                alt={user.displayName ?? 'User avatar'}
                fill
                sizes="56px"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-subtle text-foreground">
              <UserIcon className="size-6" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <h2 className="truncate text-lg font-semibold text-foreground">
              {profile?.displayName || user.displayName}
            </h2>
            <p className="truncate text-sm text-text-secondary">{user.email}</p>
            {user.emailVerified && (
              <p className="inline-flex items-center gap-1.5 text-xs text-status-success">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>{dict.account.verifiedAccount}</span>
              </p>
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void signOut()}
          className="self-start sm:self-center whitespace-nowrap"
        >
          <LogOut className="size-4" aria-hidden="true" />
          <span>{dict.header.signOut}</span>
        </Button>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="orders" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-grid">
          <TabsTrigger value="orders" className="gap-1.5">
            <Package className="size-3.5" aria-hidden="true" />
            <span>
              {dict.account.ordersTab} ({orders.length})
            </span>
          </TabsTrigger>
          <TabsTrigger value="profile" className="gap-1.5">
            <MapPin className="size-3.5" aria-hidden="true" />
            <span>{dict.account.profileTab}</span>
          </TabsTrigger>
          <TabsTrigger value="wishlist" className="gap-1.5">
            <Bookmark className="size-3.5" aria-hidden="true" />
            <span>
              {dict.account.wishlistTab} ({wishlist.length})
            </span>
          </TabsTrigger>
        </TabsList>

        {/* Orders Tab */}
        <TabsContent value="orders" className="space-y-4">
          {ordersLoading ? (
            <div className="tm-bento-surface flex items-center justify-center p-10 text-sm text-text-muted">
              <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
              <span>{dict.common.loading}</span>
            </div>
          ) : orders.length === 0 ? (
            <div className="tm-bento-surface p-8 text-center space-y-3">
              <h3 className="text-base font-semibold text-foreground">
                {dict.account.noOrdersTitle}
              </h3>
              <p className="text-sm text-text-secondary">
                {dict.account.noOrdersDesc}
              </p>
              <Button asChild size="sm">
                <Link href="/products">{dict.common.products}</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <article
                  key={order.id}
                  className="tm-bento-surface p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-text-muted">
                      <span className="font-mono text-sm font-semibold text-foreground">
                        {order.orderCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDate(order.createdAtIso, locale)}</span>
                      <span aria-hidden="true">·</span>
                      <OrderStatusText status={order.status} />
                    </div>
                    <span className="font-mono text-base font-semibold text-foreground tm-tabular">
                      {formatPrice(order.total, 'VND', locale)}
                    </span>
                  </div>

                  <ul className="space-y-2 text-sm">
                    {order.itemsSummary.map((item, idx) => (
                      <li
                        key={`${order.id}-${idx}`}
                        className="flex items-center justify-between gap-3"
                      >
                        <span className="truncate text-text-secondary">
                          {item.name}{' '}
                          <span className="font-mono text-xs text-text-muted">
                            ×{item.quantity}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs text-foreground tm-tabular">
                          {formatPrice(item.unitPrice * item.quantity, 'VND', locale)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs text-text-muted">
                    <span>
                      {order.shippingAddress}, {order.shippingCity}
                    </span>
                    {order.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void cancelOrder(order.id)}
                        className="font-medium text-status-danger hover:underline cursor-pointer"
                      >
                        {dict.common.cancel}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Profile Tab */}
        <TabsContent value="profile">
          <form
            onSubmit={handleSaveProfile}
            className="tm-bento-surface max-w-2xl p-6 space-y-5"
          >
            <h3 className="text-base font-semibold text-foreground">
              {dict.account.savedAddressTitle}
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-name">{dict.checkout.fullName}</Label>
                <Input
                  id="prof-name"
                  maxLength={120}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-phone">{dict.checkout.phone}</Label>
                <Input
                  id="prof-phone"
                  type="tel"
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prof-address">{dict.checkout.address}</Label>
              <Input
                id="prof-address"
                maxLength={240}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prof-city">{dict.checkout.city}</Label>
              <Input
                id="prof-city"
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>{dict.common.loading}</span>
                </>
              ) : (
                dict.account.saveProfile
              )}
            </Button>
          </form>
        </TabsContent>

        {/* Wishlist Tab */}
        <TabsContent value="wishlist">
          {wishlist.length === 0 ? (
            <div className="tm-bento-surface p-8 text-center space-y-3">
              <h3 className="text-base font-semibold text-foreground">
                {dict.account.noWishlistTitle}
              </h3>
              <p className="text-sm text-text-secondary">
                {dict.account.noWishlistDesc}
              </p>
              <Button asChild size="sm">
                <Link href="/products">{dict.common.products}</Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {wishlist.map((item) => (
                <article
                  key={item.productId}
                  className="tm-bento-surface flex flex-col justify-between gap-4 p-4"
                >
                  <Link
                    href={`/products/${item.slug}`}
                    className="space-y-3 group"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-subtle">
                      {item.thumbnailUrl ? (
                        <Image
                          src={item.thumbnailUrl}
                          alt={item.name}
                          fill
                          sizes="(max-width: 768px) 100vw, 33vw"
                          referrerPolicy="no-referrer"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-text-muted">
                          <ShoppingBag className="size-5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-xs text-text-muted">
                        {item.categoryName}
                      </p>
                      <h4 className="font-semibold text-foreground group-hover:text-primary line-clamp-2">
                        {item.name}
                      </h4>
                      <p className="mt-1 font-mono text-sm font-semibold text-foreground tm-tabular">
                        {item.price > 0
                          ? formatPrice(item.price, 'VND', locale)
                          : dict.common.contactForPrice}
                      </p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2">
                    {item.price > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1"
                        onClick={() =>
                          void addItem(
                            {
                              productId: item.productId,
                              slug: item.slug,
                              sku: '',
                              name: item.name,
                              variantLabel: '',
                              unitPrice: item.price,
                              thumbnailUrl: item.thumbnailUrl,
                              categoryName: item.categoryName,
                            },
                            1,
                            { openDrawer: true }
                          )
                        }
                      >
                        {dict.product.addToCart}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => void toggleWishlist(item)}
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
