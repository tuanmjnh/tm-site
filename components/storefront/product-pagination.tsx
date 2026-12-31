'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/i18n/locale-provider';

export function ProductPagination({
  page,
  totalPages,
}: {
  page: number;
  totalPages: number;
}) {
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (totalPages <= 1) return null;

  function buildHref(targetPage: number) {
    const next = new URLSearchParams(searchParams.toString());
    if (targetPage <= 1) {
      next.delete('page');
    } else {
      next.set('page', String(targetPage));
    }
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  return (
    <nav
      aria-label={isEn ? 'Product pagination' : 'Phân trang danh sách sản phẩm'}
      className="mt-10 flex items-center justify-between border-t border-border pt-6"
    >
      <p className="text-xs text-text-muted tm-tabular">
        {isEn ? `Page ${page} / ${totalPages}` : `Trang ${page} / ${totalPages}`}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Button asChild variant="outline" size="sm">
            <Link href={buildHref(page - 1)}>
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span>{isEn ? 'Previous' : 'Trước'}</span>
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            <ChevronLeft className="size-4" aria-hidden="true" />
            <span>{isEn ? 'Previous' : 'Trước'}</span>
          </Button>
        )}

        {page < totalPages ? (
          <Button asChild variant="outline" size="sm">
            <Link href={buildHref(page + 1)}>
              <span>{isEn ? 'Next' : 'Sau'}</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            <span>{isEn ? 'Next' : 'Sau'}</span>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </nav>
  );
}
