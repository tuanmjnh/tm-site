'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, QrCode, ShoppingBag, User } from 'lucide-react';
import type { NavLinkDTO } from '@/lib/api/schemas';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { PWAInstallButton } from '@/components/pwa/pwa-controls';
import { useLocale } from '@/components/i18n/locale-provider';
import { cn } from '@/lib/utils';

export function MobileNavSheet({
  brandName,
  links,
}: {
  brandName: string;
  links: NavLinkDTO[];
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const { locale, dict, setLocale } = useLocale();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={dict.header.menu}
          className="lg:hidden text-text-secondary hover:text-foreground"
        >
          <Menu className="size-4" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-[300px] sm:w-[360px] p-6 overflow-y-auto"
      >
        <SheetHeader className="p-0 pb-4 text-left">
          <SheetTitle className="text-base">{brandName}</SheetTitle>
          <SheetDescription className="sr-only">
            {dict.header.menu}
          </SheetDescription>
        </SheetHeader>

        <nav aria-label="Mobile menu" className="flex flex-col gap-1 pt-2">
          {links.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== '/' && pathname?.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  'rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-subtle text-foreground'
                    : 'text-text-secondary hover:bg-subtle hover:text-foreground'
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <Separator className="my-5" />

        <div className="space-y-2.5">
          <Link
            href="/cart"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-text-secondary hover:bg-subtle hover:text-foreground"
          >
            <ShoppingBag className="size-4" aria-hidden="true" />
            <span>{dict.common.cart}</span>
          </Link>
          <Link
            href="/scan"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-text-secondary hover:bg-subtle hover:text-foreground"
          >
            <QrCode className="size-4" aria-hidden="true" />
            <span>{dict.common.scanQr}</span>
          </Link>
          <Link
            href="/account"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-text-secondary hover:bg-subtle hover:text-foreground"
          >
            <User className="size-4" aria-hidden="true" />
            <span>{dict.common.account}</span>
          </Link>
        </div>

        <Separator className="my-5" />

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(['vi', 'en'] as const).map((code) => (
              <Button
                key={code}
                type="button"
                size="sm"
                variant={locale === code ? 'default' : 'outline'}
                onClick={() => setLocale(code)}
              >
                {code === 'vi' ? 'Tiếng Việt' : 'English'}
              </Button>
            ))}
          </div>
          <PWAInstallButton showAlwaysInSettings className="w-full" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
