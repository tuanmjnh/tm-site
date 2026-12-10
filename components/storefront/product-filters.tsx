'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SlidersHorizontal, RotateCcw, Search } from 'lucide-react';
import type { PublicFacetGroupDTO } from '@/lib/api/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useLocale } from '@/components/i18n/locale-provider';
import { cn } from '@/lib/utils';

export function ProductFiltersBar({
  facets,
  availableSorts,
  appliedSort,
  totalCount,
  lockedCategorySlug,
  showSearchInput = true,
}: {
  facets: PublicFacetGroupDTO[];
  availableSorts: { value: string; label: string }[];
  appliedSort: string;
  totalCount: number;
  lockedCategorySlug?: string;
  showSearchInput?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const isEn = locale === 'en';

  const [searchText, setSearchText] = React.useState(
    searchParams.get('q') ?? ''
  );
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const urlQuery = searchParams.get('q') ?? '';
  React.useEffect(() => {
    setSearchText(urlQuery);
  }, [urlQuery]);

  function updateParam(key: string, value: string | null) {
    const next = new URLSearchParams(searchParams.toString());
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    next.delete('page');
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  function resetAll() {
    router.push(pathname);
    setSearchText('');
    setDrawerOpen(false);
  }

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    updateParam('q', searchText.trim() || null);
  }

  const visibleFacets = lockedCategorySlug
    ? facets.filter((f) => f.key !== 'category')
    : facets;

  const activeFilterCount = visibleFacets.reduce((acc, group) => {
    return acc + (searchParams.get(group.key) ? 1 : 0);
  }, 0);

  const hasAnyActive =
    activeFilterCount > 0 || Boolean(searchParams.get('q'));

  const filterListContent = (
    <div className="space-y-6">
      {visibleFacets.map((group) => {
        const selected = searchParams.get(group.key);
        return (
          <div key={group.key} className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wide text-text-muted">
              {group.label}
            </h3>
            <div className="flex flex-col gap-1">
              {group.options.map((opt) => {
                const isSelected = selected === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      updateParam(group.key, isSelected ? null : opt.value);
                      setDrawerOpen(false);
                    }}
                    className={cn(
                      'flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer',
                      isSelected
                        ? 'bg-[var(--accent-selected)] font-medium text-primary'
                        : 'text-text-secondary hover:bg-subtle hover:text-foreground'
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="font-mono text-xs text-text-muted tm-tabular">
                      {opt.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {hasAnyActive && (
        <>
          <Separator />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={resetAll}
            className="w-full"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>{isEn ? 'Reset filters' : 'Đặt lại bộ lọc'}</span>
          </Button>
        </>
      )}
    </div>
  );

  return {
    toolbar: (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          {showSearchInput && (
            <form
              onSubmit={handleSearchSubmit}
              className="relative w-full sm:max-w-xs"
            >
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                aria-hidden="true"
              />
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={
                  isEn
                    ? 'Filter by name or SKU...'
                    : 'Lọc theo tên hoặc SKU...'
                }
                aria-label={isEn ? 'Filter products' : 'Lọc danh sách sản phẩm'}
                className="pl-9"
              />
            </form>
          )}
          <p className="text-xs text-text-muted tm-tabular">
            {totalCount} {isEn ? 'products' : 'sản phẩm'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Mobile filter sheet trigger */}
          {visibleFacets.length > 0 && (
            <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden">
                  <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                  <span>
                    {isEn ? 'Filters' : 'Bộ lọc'}
                    {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                  </span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="overflow-y-auto">
                <SheetHeader>
                  <SheetTitle>
                    {isEn ? 'Catalog filters' : 'Bộ lọc danh mục'}
                  </SheetTitle>
                  <SheetDescription>
                    {isEn
                      ? 'Filter products by category and availability.'
                      : 'Lọc sản phẩm theo danh mục và tình trạng sẵn hàng.'}
                  </SheetDescription>
                </SheetHeader>
                <Separator />
                {filterListContent}
              </SheetContent>
            </Sheet>
          )}

          {availableSorts.length > 0 && (
            <Select
              value={appliedSort}
              onValueChange={(value) => updateParam('sort', value)}
            >
              <SelectTrigger
                aria-label={isEn ? 'Sort products' : 'Sắp xếp sản phẩm'}
                className="h-9 w-[170px] text-xs sm:text-sm"
              >
                <SelectValue placeholder={isEn ? 'Sort' : 'Sắp xếp'} />
              </SelectTrigger>
              <SelectContent>
                {availableSorts.map((sort) => (
                  <SelectItem key={sort.value} value={sort.value}>
                    {sort.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>
    ),
    sidebar: visibleFacets.length > 0 ? filterListContent : null,
  };
}

export function ProductCatalogControls(props: {
  facets: PublicFacetGroupDTO[];
  availableSorts: { value: string; label: string }[];
  appliedSort: string;
  totalCount: number;
  lockedCategorySlug?: string;
  showSearchInput?: boolean;
  children: React.ReactNode;
}) {
  const { locale } = useLocale();
  const { toolbar, sidebar } = ProductFiltersBar(props);

  return (
    <div className="space-y-6">
      {toolbar}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {sidebar && (
          <aside
            aria-label={locale === 'en' ? 'Product filters' : 'Bộ lọc sản phẩm'}
            className="hidden lg:block lg:col-span-3"
          >
            <div className="tm-bento-surface sticky top-20 p-5">{sidebar}</div>
          </aside>
        )}
        <div className={sidebar ? 'lg:col-span-9' : 'lg:col-span-12'}>
          {props.children}
        </div>
      </div>
    </div>
  );
}
