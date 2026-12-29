import Link from 'next/link';
import { ArrowRight, ExternalLink, MapPin, Phone } from 'lucide-react';
import type { CompanyLocationDTO } from '@/lib/api/schemas';
import type { AppLocale } from '@/lib/i18n/dictionaries';
import { buildExternalGoogleMapsUrl } from '@/lib/maps/validate-embed-url';
import { SectionContainer } from '@/components/site/site-container';
import { SectionHeading } from '@/components/site/page-heading';
import {
  Reveal,
  ScrollDirectional,
  type ScrollMotionDirection,
} from '@/components/motion/motion-primitives';

export function ShowroomsSection({
  locations,
  hours,
  locale = 'vi',
}: {
  locations: CompanyLocationDTO[];
  hours?: string;
  locale?: AppLocale;
}) {
  if (!locations || locations.length === 0) return null;
  const isEn = locale === 'en';
  const displayed = locations.slice(0, 3);

  return (
    <SectionContainer
      id="showrooms"
      className="overflow-x-clip border-t border-border"
    >
      <Reveal>
        <SectionHeading
          eyebrow={isEn ? 'Direct presence' : 'Hiện diện trực tiếp'}
          title={
            displayed.length > 1
              ? isEn
                ? 'Showrooms & branch network'
                : 'Hệ thống showroom & chi nhánh'
              : isEn
                ? 'Visit our showroom'
                : 'Địa chỉ showroom'
          }
          description={
            isEn
              ? 'Check opening hours and open Google Maps directions without slowing down your browsing.'
              : 'Xem nhanh địa chỉ, giờ mở cửa và mở chỉ đường Google Maps khi bạn cần ghé thăm trực tiếp.'
          }
          actions={
            <Link
              href="/contact#locations"
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              <span>
                {locations.length > 3
                  ? isEn
                    ? `All ${locations.length} locations`
                    : `Xem đủ ${locations.length} chi nhánh`
                  : isEn
                    ? 'Branch maps & details'
                    : 'Bản đồ & chi tiết liên hệ'}
              </span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          }
        />
      </Reveal>

      <div
        className={
          displayed.length === 1
            ? 'grid grid-cols-1 gap-6'
            : displayed.length === 2
              ? 'grid grid-cols-1 gap-6 md:grid-cols-2'
              : 'grid grid-cols-1 gap-6 md:grid-cols-3'
        }
      >
        {displayed.map((loc, idx) => {
          const dir: ScrollMotionDirection =
            idx % 3 === 0 ? 'left' : idx % 3 === 1 ? 'down' : 'right';
          const mapsUrl =
            loc.externalMapUrl ||
            buildExternalGoogleMapsUrl(loc.address, undefined, {
              coordinates: loc.coordinates,
              placeName: loc.placeName,
            });

          return (
            <ScrollDirectional key={loc.id} direction={dir} distance={32}>
              <article className="tm-bento-surface flex h-full flex-col justify-between gap-5 p-6">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold tracking-tight text-foreground">
                      {loc.label}
                    </h3>
                    {loc.isDefault && (
                      <span className="text-xs font-medium text-primary">
                        {isEn ? 'Primary' : 'Trụ sở chính'}
                      </span>
                    )}
                  </div>

                  <p className="text-sm leading-relaxed text-text-secondary">
                    {loc.address}
                  </p>

                  {hours && (
                    <p className="text-xs text-text-muted">{hours}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4 text-xs">
                  {loc.phone ? (
                    <a
                      href={`tel:${loc.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1.5 font-mono font-medium text-foreground transition-colors hover:text-primary"
                    >
                      <Phone
                        className="size-3.5 text-text-muted"
                        aria-hidden="true"
                      />
                      <span>{loc.phone}</span>
                    </a>
                  ) : (
                    <span className="text-text-muted">
                      {isEn ? 'Walk-in & pickup' : 'Hỗ trợ tư vấn trực tiếp'}
                    </span>
                  )}

                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-primary hover:underline"
                  >
                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Directions' : 'Chỉ đường'}</span>
                    <ExternalLink
                      className="size-3 opacity-75"
                      aria-hidden="true"
                    />
                  </a>
                </div>
              </article>
            </ScrollDirectional>
          );
        })}
      </div>
    </SectionContainer>
  );
}
