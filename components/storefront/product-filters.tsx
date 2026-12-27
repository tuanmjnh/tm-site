'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import { SPRING_SNAPPY } from '@/components/motion/motion-primitives';
import {
  ChevronDown,
  ChevronUp,
  Grid3x3,
  LayoutGrid,
  LayoutList,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  PublicFacetGroupDTO,
  PublicPriceRangeDTO,
} from '@/lib/api/schemas';
import {
  CatalogViewProvider,
  useCatalogViewMode,
  type CatalogViewMode,
} from '@/components/storefront/catalog-view-context';
import {
  buildAdaptivePricePresets,
  encodeAttrFilter,
  normalizePriceRange,
  parseAttrFilters,
  parsePriceParam,
} from '@/lib/storefront/catalog-filters';
import {
  formatAttributeKeyLabel,
  formatOptionValueLabel,
} from '@/lib/storefront/display-labels';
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
import { CatalogSearchAutocomplete } from '@/components/search/search-autocomplete';
import { cn } from '@/lib/utils';

function formatMoney(amount: number, currency: string, isEn: boolean): string {
  const cur = (currency || 'VND').toUpperCase();
  if (cur === 'VND') {
    return `${amount.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ₫`;
  }
  return `${amount.toLocaleString(isEn ? 'en-US' : 'vi-VN')} ${cur}`;
}

export function useProductFiltersBar({
  facets,
  priceRange,
  availableSorts,
  appliedSort,
  totalCount,
  lockedCategorySlug,
  showSearchInput = true,
}: {
  facets: PublicFacetGroupDTO[];
  priceRange?: PublicPriceRangeDTO;
  availableSorts: { value: string; label: string }[];
  appliedSort: string;
  totalCount: number;
  lockedCategorySlug?: string;
  showSearchInput?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = React.useTransition();
  const { locale } = useLocale();
  const isEn = locale === 'en';
  const currency = priceRange?.currency ?? 'VND';

  const urlQuery = searchParams.get('q') ?? '';
  const urlMinPrice = searchParams.get('minPrice') ?? '';
  const urlMaxPrice = searchParams.get('maxPrice') ?? '';

  const [searchDraft, setSearchDraft] = React.useState<{
    url: string;
    value: string;
  } | null>(null);
  const [minPriceDraft, setMinPriceDraft] = React.useState<{
    url: string;
    value: string;
  } | null>(null);
  const [maxPriceDraft, setMaxPriceDraft] = React.useState<{
    url: string;
    value: string;
  } | null>(null);

  const searchText =
    searchDraft && searchDraft.url === urlQuery ? searchDraft.value : urlQuery;
  const minPriceInput =
    minPriceDraft && minPriceDraft.url === urlMinPrice
      ? minPriceDraft.value
      : urlMinPrice;
  const maxPriceInput =
    maxPriceDraft && maxPriceDraft.url === urlMaxPrice
      ? maxPriceDraft.value
      : urlMaxPrice;

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [expandedGroups, setExpandedGroups] = React.useState<
    Record<string, boolean>
  >({});

  const activeAttrs = React.useMemo(
    () => parseAttrFilters(searchParams.getAll('attr')),
    [searchParams]
  );

  const activeMinPrice = parsePriceParam(urlMinPrice);
  const activeMaxPrice = parsePriceParam(urlMaxPrice);

  const pricePresets = React.useMemo(
    () => buildAdaptivePricePresets(priceRange, locale),
    [priceRange, locale]
  );

  function pushParams(next: URLSearchParams) {
    next.delete('page');
    const qs = next.toString();
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  function updateParam(key: string, value: string | null) {
    const next = new URLSearchParams(searchParams.toString());
    if (!value) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    pushParams(next);
  }

  function applyPriceRange(minVal?: number, maxVal?: number) {
    const { minPrice, maxPrice } = normalizePriceRange(minVal, maxVal);
    const next = new URLSearchParams(searchParams.toString());
    if (typeof minPrice === 'number' && minPrice > 0) {
      next.set('minPrice', String(minPrice));
    } else {
      next.delete('minPrice');
    }
    if (typeof maxPrice === 'number' && maxPrice > 0) {
      next.set('maxPrice', String(maxPrice));
    } else {
      next.delete('maxPrice');
    }
    pushParams(next);
    setDrawerOpen(false);
  }

  function handlePriceSubmit(event: React.FormEvent) {
    event.preventDefault();
    applyPriceRange(
      parsePriceParam(minPriceInput),
      parsePriceParam(maxPriceInput)
    );
  }

  function toggleAttrFilter(attrKey: string, attrValue: string) {
    const next = new URLSearchParams(searchParams.toString());
    const current = parseAttrFilters(next.getAll('attr'));
    const exists = current.some(
      (item) =>
        item.key.toLowerCase() === attrKey.toLowerCase() &&
        item.value.toLowerCase() === attrValue.toLowerCase()
    );
    next.delete('attr');
    if (exists) {
      for (const item of current) {
        if (
          !(
            item.key.toLowerCase() === attrKey.toLowerCase() &&
            item.value.toLowerCase() === attrValue.toLowerCase()
          )
        ) {
          next.append('attr', encodeAttrFilter(item.key, item.value));
        }
      }
    } else {
      // Allow single active value per attribute group so selecting another value swaps cleanly
      for (const item of current) {
        if (item.key.toLowerCase() !== attrKey.toLowerCase()) {
          next.append('attr', encodeAttrFilter(item.key, item.value));
        }
      }
      next.append('attr', encodeAttrFilter(attrKey, attrValue));
    }
    pushParams(next);
    setDrawerOpen(false);
  }

  function resetAll() {
    startTransition(() => {
      router.push(pathname, { scroll: false });
    });
    setSearchDraft(null);
    setMinPriceDraft(null);
    setMaxPriceDraft(null);
    setDrawerOpen(false);
  }

  function handleSubmitSearchQuery(nextRaw: string) {
    const clean = nextRaw.trim();
    setSearchDraft({ url: clean, value: clean });
    if (clean === urlQuery.trim()) return;
    updateParam('q', clean || null);
  }

  function handleClearSearch() {
    setSearchDraft(null);
    if (urlQuery) {
      updateParam('q', null);
    }
  }

  const activeSortLabel =
    availableSorts.find((sort) => sort.value === appliedSort)?.label ??
    availableSorts[0]?.label ??
    (isEn ? 'Sort' : 'Sắp xếp');

  const visibleFacets = lockedCategorySlug
    ? facets.filter((f) => f.key !== 'category')
    : facets;

  const standardFacets = visibleFacets.filter(
    (f) => f.kind !== 'attribute' && !f.key.startsWith('attr:')
  );
  const attributeFacets = visibleFacets.filter(
    (f) => f.kind === 'attribute' || f.key.startsWith('attr:')
  );

  const hasPriceFilter =
    typeof activeMinPrice === 'number' || typeof activeMaxPrice === 'number';

  const activeFilterCount =
    standardFacets.reduce(
      (acc, group) => acc + (searchParams.get(group.key) ? 1 : 0),
      0
    ) +
    (hasPriceFilter ? 1 : 0) +
    activeAttrs.length;

  const hasAnyActive = activeFilterCount > 0 || Boolean(urlQuery);

  // Build removable active-filter chips for the top strip
  const activeTokens: Array<{
    id: string;
    label: string;
    onRemove: () => void;
  }> = [];

  if (urlQuery) {
    activeTokens.push({
      id: 'q',
      label: `${isEn ? 'Search' : 'Từ khóa'}: "${urlQuery}"`,
      onRemove: () => updateParam('q', null),
    });
  }

  for (const group of standardFacets) {
    const selectedVal = searchParams.get(group.key);
    if (!selectedVal) continue;
    const matchOpt = group.options.find((opt) => opt.value === selectedVal);
    activeTokens.push({
      id: `${group.key}:${selectedVal}`,
      label: `${group.label}: ${matchOpt?.label ?? selectedVal}`,
      onRemove: () => updateParam(group.key, null),
    });
  }

  if (hasPriceFilter) {
    let rangeLabel = '';
    if (typeof activeMinPrice === 'number' && typeof activeMaxPrice === 'number') {
      rangeLabel = `${formatMoney(activeMinPrice, currency, isEn)} – ${formatMoney(activeMaxPrice, currency, isEn)}`;
    } else if (typeof activeMinPrice === 'number') {
      rangeLabel = `${isEn ? 'From' : 'Từ'} ${formatMoney(activeMinPrice, currency, isEn)}`;
    } else if (typeof activeMaxPrice === 'number') {
      rangeLabel = `${isEn ? 'Up to' : 'Đến'} ${formatMoney(activeMaxPrice, currency, isEn)}`;
    }
    activeTokens.push({
      id: 'price-range',
      label: `${isEn ? 'Price' : 'Giá'}: ${rangeLabel}`,
      onRemove: () => applyPriceRange(undefined, undefined),
    });
  }

  for (const pair of activeAttrs) {
    activeTokens.push({
      id: `attr:${pair.key}:${pair.value}`,
      label: `${formatAttributeKeyLabel(pair.key, locale)}: ${formatOptionValueLabel(pair.value, locale)}`,
      onRemove: () => toggleAttrFilter(pair.key, pair.value),
    });
  }

  const filterListContent = (
    <div className="space-y-6">
      {/* Standard facets: Category & Availability */}
      {standardFacets.map((group) => {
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

      {/* Price range filter */}
      <div className="space-y-3 border-t border-border pt-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-text-muted">
            {isEn ? 'Price range' : 'Khoảng giá'}
          </h3>
          {hasPriceFilter && (
            <button
              type="button"
              onClick={() => applyPriceRange(undefined, undefined)}
              className="text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              {isEn ? 'Clear' : 'Bỏ chọn'}
            </button>
          )}
        </div>

        {pricePresets.length > 0 && (
          <div className="grid grid-cols-2 gap-1.5">
            {pricePresets.map((preset) => {
              const isSelected =
                (preset.minPrice ?? undefined) === activeMinPrice &&
                (preset.maxPrice ?? undefined) === activeMaxPrice;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    isSelected
                      ? applyPriceRange(undefined, undefined)
                      : applyPriceRange(preset.minPrice, preset.maxPrice)
                  }
                  className={cn(
                    'rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer whitespace-nowrap truncate',
                    isSelected
                      ? 'border-primary bg-[var(--accent-selected)] text-primary'
                      : 'border-border bg-elevated text-text-secondary hover:border-[var(--border-strong)] hover:text-foreground'
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        )}

        <form onSubmit={handlePriceSubmit} className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              step={100000}
              value={minPriceInput}
              onChange={(e) =>
                setMinPriceDraft({ url: urlMinPrice, value: e.target.value })
              }
              placeholder={isEn ? 'Min' : 'Từ (₫)'}
              aria-label={isEn ? 'Minimum price' : 'Giá tối thiểu'}
              className="h-9 font-mono text-xs tm-tabular"
            />
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              step={100000}
              value={maxPriceInput}
              onChange={(e) =>
                setMaxPriceDraft({ url: urlMaxPrice, value: e.target.value })
              }
              placeholder={isEn ? 'Max' : 'Đến (₫)'}
              aria-label={isEn ? 'Maximum price' : 'Giá tối đa'}
              className="h-9 font-mono text-xs tm-tabular"
            />
          </div>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="w-full h-8 text-xs"
          >
            {isEn ? 'Apply price' : 'Áp dụng mức giá'}
          </Button>
        </form>
      </div>

      {/* Dynamic Technical Attribute Facets */}
      {attributeFacets.length > 0 && (
        <div className="space-y-4 border-t border-border pt-5">
          <p className="text-xs font-semibold tracking-wide text-text-muted">
            {isEn ? 'Technical specifications' : 'Thông số kỹ thuật'}
          </p>
          {attributeFacets.map((group, idx) => {
            const attrKey = group.key.startsWith('attr:')
              ? group.key.slice(5)
              : group.key;
            const activeForGroup = activeAttrs.find(
              (a) => a.key.toLowerCase() === attrKey.toLowerCase()
            );
            const isExpanded =
              expandedGroups[group.key] ?? (idx < 2 || Boolean(activeForGroup));

            return (
              <div key={group.key} className="space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedGroups((prev) => ({
                      ...prev,
                      [group.key]: !isExpanded,
                    }))
                  }
                  aria-expanded={isExpanded}
                  className="flex w-full items-center justify-between gap-2 text-left text-xs font-medium text-foreground hover:text-primary transition-colors cursor-pointer"
                >
                  <span className="truncate">
                    {formatAttributeKeyLabel(group.label || attrKey, locale)}
                    {activeForGroup
                      ? ` · ${formatOptionValueLabel(activeForGroup.value, locale)}`
                      : ''}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="size-3.5 shrink-0 text-text-muted" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="size-3.5 shrink-0 text-text-muted" aria-hidden="true" />
                  )}
                </button>

                {isExpanded && (
                  <div className="flex flex-col gap-1">
                    {group.options.map((opt) => {
                      const isSelected =
                        activeForGroup?.value.toLowerCase() ===
                        opt.value.toLowerCase();
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => toggleAttrFilter(attrKey, opt.value)}
                          className={cn(
                            'flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer',
                            isSelected
                              ? 'bg-[var(--accent-selected)] font-medium text-primary'
                              : 'text-text-secondary hover:bg-subtle hover:text-foreground'
                          )}
                        >
                          <span className="truncate">
                            {formatOptionValueLabel(opt.label || opt.value, locale)}
                          </span>
                          <span className="font-mono text-[11px] text-text-muted tm-tabular">
                            {opt.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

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
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {showSearchInput && (
              <CatalogSearchAutocomplete
                value={searchText}
                onValueChange={(next) =>
                  setSearchDraft({ url: urlQuery, value: next })
                }
                onSubmitQuery={handleSubmitSearchQuery}
                onClear={handleClearSearch}
                placeholder={
                  isEn
                    ? 'Filter by name, SKU, or spec...'
                    : 'Lọc theo tên, SKU hoặc thông số...'
                }
                ariaLabel={isEn ? 'Filter products' : 'Lọc danh sách sản phẩm'}
                className="sm:max-w-sm"
              />
            )}
            <p className="inline-flex items-center gap-1.5 text-xs text-text-muted tm-tabular">
              {isPending && (
                <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
              )}
              <span>
                {totalCount} {isEn ? 'products' : 'sản phẩm'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Mobile filter sheet trigger */}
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
                      ? 'Filter products by category, price range, and technical specifications.'
                      : 'Lọc sản phẩm theo danh mục, khoảng giá và thông số kỹ thuật.'}
                  </SheetDescription>
                </SheetHeader>
                <Separator />
                {filterListContent}
              </SheetContent>
            </Sheet>

            {availableSorts.length > 0 && (
              <Select
                value={appliedSort}
                onValueChange={(value) => updateParam('sort', value)}
              >
                <SelectTrigger
                  aria-label={isEn ? 'Sort products' : 'Sắp xếp sản phẩm'}
                  className="h-9 w-[170px] text-xs sm:text-sm"
                >
                  <SelectValue placeholder={activeSortLabel}>
                    {activeSortLabel}
                  </SelectValue>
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

            <CatalogViewToggle />
          </div>
        </div>

        {/* Interactive active filter bar for fast clearing */}
        {activeTokens.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            {activeTokens.map((token) => (
              <button
                key={token.id}
                type="button"
                onClick={token.onRemove}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/35 bg-[var(--accent-selected)] px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary cursor-pointer"
              >
                <span className="max-w-[220px] truncate">{token.label}</span>
                <X className="size-3 shrink-0 text-primary" aria-hidden="true" />
              </button>
            ))}
            {activeTokens.length >= 2 && (
              <button
                type="button"
                onClick={resetAll}
                className="px-2 py-1 text-xs font-medium text-text-secondary hover:text-foreground transition-colors cursor-pointer"
              >
                {isEn ? 'Clear all' : 'Xóa tất cả'}
              </button>
            )}
          </div>
        )}
      </div>
    ),
    sidebar: filterListContent,
    isPending,
  };
}

function CatalogViewToggle() {
  const { viewMode, setViewMode } = useCatalogViewMode();
  const { locale } = useLocale();
  const isEn = locale === 'en';

  const options: {
    mode: CatalogViewMode;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      mode: 'grid',
      label: isEn ? 'Grid view' : 'Chế độ lưới',
      icon: <LayoutGrid className="size-3.5" aria-hidden="true" />,
    },
    {
      mode: 'compact',
      label: isEn ? 'Compact view' : 'Chế độ gọn',
      icon: <Grid3x3 className="size-3.5" aria-hidden="true" />,
    },
    {
      mode: 'list',
      label: isEn ? 'List view' : 'Danh sách chi tiết',
      icon: <LayoutList className="size-3.5" aria-hidden="true" />,
    },
  ];

  return (
    <div
      role="group"
      aria-label={isEn ? 'Catalog layout view' : 'Chế độ hiển thị sản phẩm'}
      className="inline-flex h-9 items-center gap-0.5 rounded-lg border border-border bg-elevated p-0.5"
    >
      {options.map((item) => {
        const active = viewMode === item.mode;
        return (
          <button
            key={item.mode}
            type="button"
            onClick={() => setViewMode(item.mode)}
            title={item.label}
            aria-label={item.label}
            aria-pressed={active}
            className={cn(
              'relative inline-flex size-7.5 items-center justify-center rounded-md transition-colors cursor-pointer',
              active ? 'text-primary' : 'text-text-muted hover:text-foreground'
            )}
          >
            {active && (
              <motion.span
                layoutId="catalog-view-pill"
                transition={SPRING_SNAPPY}
                aria-hidden="true"
                className="absolute inset-0 rounded-md border border-border bg-surface shadow-xs"
              />
            )}
            <span className="relative z-10 inline-flex items-center justify-center">
              {item.icon}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function ProductCatalogControlsInner(props: {
  facets: PublicFacetGroupDTO[];
  priceRange?: PublicPriceRangeDTO;
  availableSorts: { value: string; label: string }[];
  appliedSort: string;
  totalCount: number;
  lockedCategorySlug?: string;
  showSearchInput?: boolean;
  children: React.ReactNode;
}) {
  const { locale } = useLocale();
  const { toolbar, sidebar, isPending } = useProductFiltersBar(props);

  return (
    <div className="space-y-6">
      {toolbar}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {sidebar && (
          <aside
            aria-label={locale === 'en' ? 'Product filters' : 'Bộ lọc sản phẩm'}
            className="hidden lg:block lg:col-span-3"
          >
            <div className="tm-bento-surface sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto p-5">
              {sidebar}
            </div>
          </aside>
        )}
        <div
          className={cn(
            sidebar ? 'lg:col-span-9' : 'lg:col-span-12',
            'transition-opacity duration-150',
            isPending && 'opacity-70'
          )}
        >
          {props.children}
        </div>
      </div>
    </div>
  );
}

export function ProductCatalogControls(props: {
  facets: PublicFacetGroupDTO[];
  priceRange?: PublicPriceRangeDTO;
  availableSorts: { value: string; label: string }[];
  appliedSort: string;
  totalCount: number;
  lockedCategorySlug?: string;
  showSearchInput?: boolean;
  children: React.ReactNode;
}) {
  return (
    <CatalogViewProvider>
      <ProductCatalogControlsInner {...props} />
    </CatalogViewProvider>
  );
}

