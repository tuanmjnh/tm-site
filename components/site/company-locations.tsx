'use client';

import * as React from 'react';
import {
  Building2,
  ExternalLink,
  Mail,
  MapPin,
  Navigation,
  Phone,
} from 'lucide-react';
import type { CompanyLocationDTO } from '@/lib/api/schemas';
import {
  buildExternalGoogleMapsUrl,
  validateEmbedUrl,
} from '@/lib/maps/validate-embed-url';
import { useLocale } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CompanyLocationCardProps {
  location: CompanyLocationDTO;
  /**
   * When true, mounts the map iframe automatically once scrolled into view.
   * When false (e.g. secondary branch in a multi-branch list), waits for user click.
   */
  autoLoadMap?: boolean;
  compact?: boolean;
}

export function CompanyLocationCard({
  location,
  autoLoadMap = true,
  compact = false,
}: CompanyLocationCardProps) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const [inViewport, setInViewport] = React.useState(false);
  const [userRequestedMap, setUserRequestedMap] = React.useState(false);

  // Re-validate client-side as defense-in-depth (never accepts raw HTML or non-HTTPS)
  const safeEmbedUrl = React.useMemo(
    () =>
      validateEmbedUrl(location.mapEmbedUrl, {
        embedApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY,
      }),
    [location.mapEmbedUrl]
  );

  const externalMapUrl = React.useMemo(
    () =>
      location.externalMapUrl ||
      buildExternalGoogleMapsUrl(location.address, safeEmbedUrl, {
        coordinates: location.coordinates,
        placeName: location.placeName,
      }),
    [
      location.externalMapUrl,
      location.address,
      location.coordinates,
      location.placeName,
      safeEmbedUrl,
    ]
  );

  React.useEffect(() => {
    if (!autoLoadMap || !safeEmbedUrl || inViewport) return;
    const node = cardRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      const raf = window.requestAnimationFrame(() => setInViewport(true));
      return () => window.cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [autoLoadMap, safeEmbedUrl, inViewport]);

  const shouldRenderIframe = Boolean(
    safeEmbedUrl && (userRequestedMap || (autoLoadMap && inViewport))
  );

  return (
    <article
      ref={cardRef}
      className={cn(
        'tm-bento-surface flex flex-col overflow-hidden transition-colors hover:border-primary/45',
        compact ? 'p-4 sm:p-5 gap-4' : 'p-5 sm:p-6 gap-5'
      )}
    >
      {/* Header & Branch Metadata */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-elevated text-primary">
              <Building2 className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold tracking-tight text-foreground">
                  {location.label}
                </h3>
                {location.isDefault && (
                  <span className="inline-flex items-center rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                    {isEn ? 'Primary' : 'Trụ sở chính'}
                  </span>
                )}
              </div>
              <p className="mt-1 flex items-start gap-1.5 text-sm leading-relaxed text-text-secondary">
                <MapPin
                  className="mt-1 size-3.5 shrink-0 text-text-muted"
                  aria-hidden="true"
                />
                <span>{location.address}</span>
              </p>
              {location.placeName &&
                location.placeName.toLowerCase() !==
                  location.label.toLowerCase() && (
                  <p className="mt-1 text-xs text-text-muted">
                    Google Maps: {location.placeName}
                  </p>
                )}
            </div>
          </div>

          <Button
            asChild
            variant="outline"
            size="sm"
            className="shrink-0 gap-1.5"
          >
            <a
              href={externalMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={
                isEn
                  ? `Open ${location.label} in Google Maps`
                  : `Mở ${location.label} trên Google Maps`
              }
            >
              <Navigation className="size-3.5" aria-hidden="true" />
              <span>{isEn ? 'Open Google Maps' : 'Mở Google Maps'}</span>
              <ExternalLink className="size-3 opacity-70" aria-hidden="true" />
            </a>
          </Button>
        </div>

        {(location.phone || location.email) && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/70 pt-3 text-xs text-text-secondary">
            {location.phone && (
              <a
                href={`tel:${location.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 font-mono font-medium text-foreground hover:text-primary transition-colors"
              >
                <Phone className="size-3.5 text-text-muted" aria-hidden="true" />
                <span>{location.phone}</span>
              </a>
            )}
            {location.email && (
              <a
                href={`mailto:${location.email}`}
                className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary transition-colors"
              >
                <Mail className="size-3.5 text-text-muted" aria-hidden="true" />
                <span>{location.email}</span>
              </a>
            )}
          </div>
        )}
      </div>

      {/* Map Embed Area (fixed 16:9 ratio to prevent CLS) */}
      {safeEmbedUrl ? (
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-border bg-elevated">
          {shouldRenderIframe ? (
            <iframe
              src={safeEmbedUrl}
              title={
                isEn
                  ? `Google Maps location for ${location.label}`
                  : `Bản đồ Google Maps — ${location.label}`
              }
              loading="lazy"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="h-full w-full border-0"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center bg-surface">
              <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-elevated text-primary">
                <MapPin className="size-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-sm">
                <p className="text-sm font-medium text-foreground">
                  {location.label}
                </p>
                <p className="text-xs text-text-muted line-clamp-2">
                  {location.address}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setUserRequestedMap(true)}
                className="gap-1.5"
              >
                <MapPin className="size-3.5" aria-hidden="true" />
                <span>{isEn ? 'Load interactive map' : 'Hiển thị bản đồ'}</span>
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-elevated/60 px-4 py-3 text-xs text-text-secondary">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin
              className="size-4 shrink-0 text-text-muted"
              aria-hidden="true"
            />
            <span className="truncate">
              {isEn
                ? 'View exact directions and nearby parking on Google Maps.'
                : 'Xem chỉ đường chi tiết và vị trí showroom trực tiếp trên Google Maps.'}
            </span>
          </div>
          <a
            href={externalMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-medium text-primary hover:underline"
          >
            {isEn ? 'Directions' : 'Chỉ đường'}
          </a>
        </div>
      )}
    </article>
  );
}

export function CompanyLocations({
  locations,
  title,
  description,
  compact = false,
  className,
}: {
  locations: CompanyLocationDTO[];
  title?: string;
  description?: string;
  compact?: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';

  if (!locations || locations.length === 0) return null;

  const heading =
    title ??
    (locations.length > 1
      ? isEn
        ? 'Showrooms & Branch Locations'
        : 'Hệ thống Showroom & Chi nhánh'
      : isEn
        ? 'Showroom Location & Map'
        : 'Bản đồ & Địa chỉ Showroom');

  const subtitle =
    description ??
    (isEn
      ? 'Visit our showroom in person or open turn-by-turn directions on Google Maps.'
      : 'Ghé thăm trực tiếp showroom hoặc mở chỉ đường nhanh qua Google Maps.');

  return (
    <section
      id="locations"
      aria-label={heading}
      className={cn('scroll-mt-24 space-y-5', className)}
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            {heading}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">{subtitle}</p>
        </div>
        {locations.length > 1 && (
          <p className="text-xs font-mono text-text-muted">
            {locations.length}{' '}
            {isEn ? 'active locations' : 'địa điểm đang hoạt động'}
          </p>
        )}
      </div>

      <div
        className={cn(
          'grid grid-cols-1 gap-6',
          locations.length > 1 && 'lg:grid-cols-2'
        )}
      >
        {locations.map((loc, index) => (
          <CompanyLocationCard
            key={loc.id}
            location={loc}
            // Auto-load the default/first branch on viewport intersection;
            // secondary branches load on user click to keep initial payload light.
            autoLoadMap={index === 0 || Boolean(loc.isDefault)}
            compact={compact}
          />
        ))}
      </div>
    </section>
  );
}
