'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ExternalLink, MapPin } from 'lucide-react';
import type { PublicBootstrapDTO, PublicNavigationDTO } from '@/lib/api/schemas';
import { buildExternalGoogleMapsUrl } from '@/lib/maps/validate-embed-url';
import { SiteContainer } from '@/components/site/site-container';
import { Separator } from '@/components/ui/separator';
import { PWAInstallButton } from '@/components/pwa/pwa-controls';
import { AppearanceCustomizerSheet } from '@/components/site/appearance-customizer-sheet';
import { useFirebaseAuth } from '@/components/firebase/firebase-provider';
import { useLocale } from '@/components/i18n/locale-provider';

export function SiteFooter({
  bootstrap,
  navigation,
}: {
  bootstrap: PublicBootstrapDTO;
  navigation: PublicNavigationDTO;
}) {
  const year = new Date().getFullYear();
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const { user, syncAppearancePreferences } = useFirebaseAuth();
  const logoSrc = bootstrap.brand.logoUrl || '/tenants/default/logo.svg';

  const locations = bootstrap.contact.locations ?? [];
  const primaryLocation =
    locations.find((loc) => loc.isDefault) ?? locations[0];
  const primaryMapsUrl =
    primaryLocation?.externalMapUrl ||
    buildExternalGoogleMapsUrl(bootstrap.contact.address);

  return (
    <footer className="mt-16 border-t border-border bg-elevated pb-16 md:pb-0">
      <SiteContainer className="py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Company column */}
          <div className="space-y-4 lg:col-span-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-foreground transition-opacity hover:opacity-90"
            >
              <Image
                src={logoSrc}
                alt={bootstrap.brand.name}
                width={28}
                height={28}
                referrerPolicy="no-referrer"
                className="size-7 rounded-[7px] object-contain shrink-0 ring-1 ring-border/80"
              />
              <span>{bootstrap.brand.name}</span>
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-text-secondary">
              {bootstrap.brand.description}
            </p>
            <dl className="space-y-2 text-xs text-text-muted">
              <div className="space-y-1">
                <dt className="sr-only">Address</dt>
                <dd>{bootstrap.contact.address}</dd>
                <dd className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
                  <a
                    href={primaryMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    <MapPin className="size-3 shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Open Google Maps' : 'Xem bản đồ Google Maps'}</span>
                    <ExternalLink className="size-2.5 opacity-75" aria-hidden="true" />
                  </a>
                  {locations.length > 1 && (
                    <Link
                      href="/contact#locations"
                      className="font-medium text-text-secondary hover:text-foreground transition-colors"
                    >
                      {isEn
                        ? `All ${locations.length} showrooms`
                        : `Xem ${locations.length} chi nhánh`}
                    </Link>
                  )}
                </dd>
              </div>
              <div>
                <dt className="sr-only">Contact</dt>
                <dd className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <a
                    href={`mailto:${bootstrap.contact.email}`}
                    className="hover:text-foreground transition-colors"
                  >
                    {bootstrap.contact.email}
                  </a>
                  <span aria-hidden="true">·</span>
                  <a
                    href={`tel:${bootstrap.contact.phone.replace(/\s+/g, '')}`}
                    className="font-mono hover:text-foreground transition-colors"
                  >
                    {bootstrap.contact.phone}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="sr-only">Hours</dt>
                <dd>{bootstrap.contact.hours}</dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <AppearanceCustomizerSheet
                triggerVariant="button"
                isSignedIn={Boolean(user)}
                onSyncPreferences={(prefs) =>
                  void syncAppearancePreferences(prefs)
                }
              />
              <PWAInstallButton compact showAlwaysInSettings />
            </div>
          </div>

          {/* Navigation columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
            {navigation.footerColumns.map((col) => (
              <div key={col.title} className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wide text-foreground">
                  {col.title}
                </h3>
                <ul className="space-y-2.5">
                  {col.links.map((link) => {
                    const isExternal =
                      link.linkType === 'external' || link.openInNewTab;
                    return (
                      <li
                        key={link.id ?? `${link.href}-${link.label}`}
                        className="space-y-1.5"
                      >
                        <Link
                          href={link.href}
                          target={isExternal ? '_blank' : undefined}
                          rel={isExternal ? 'noopener noreferrer' : undefined}
                          className="text-sm text-text-secondary transition-colors hover:text-foreground"
                        >
                          {link.label}
                        </Link>
                        {link.children && link.children.length > 0 && (
                          <ul className="space-y-1 border-l border-border pl-2.5">
                            {link.children.slice(0, 4).map((child) => {
                              const childExt =
                                child.linkType === 'external' ||
                                child.openInNewTab;
                              return (
                                <li
                                  key={child.id ?? `${child.href}-${child.label}`}
                                >
                                  <Link
                                    href={child.href}
                                    target={childExt ? '_blank' : undefined}
                                    rel={
                                      childExt
                                        ? 'noopener noreferrer'
                                        : undefined
                                    }
                                    className="text-xs text-text-muted transition-colors hover:text-foreground"
                                  >
                                    {child.label}
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col gap-3 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p>
              © {year} {bootstrap.brand.legalName ?? bootstrap.brand.name}.{' '}
              {locale === 'en'
                ? 'All rights reserved.'
                : `Bản quyền thuộc về ${bootstrap.brand.name || 'TM-Site'}.`}
            </p>
            {bootstrap.seo?.footerNote ? (
              <p className="text-[11px] leading-relaxed text-text-muted/85">
                {bootstrap.seo.footerNote}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {navigation.legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </SiteContainer>
    </footer>
  );
}
