import Link from 'next/link';
import type { BreadcrumbItemDTO } from '@/lib/api/schemas';
import { cn } from '@/lib/utils';

export function Breadcrumbs({
  items,
  className,
  ariaLabel = 'Breadcrumb',
}: {
  items: BreadcrumbItemDTO[];
  className?: string;
  ariaLabel?: string;
}) {
  if (!items.length) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className={cn('mb-6 flex flex-wrap items-center gap-2 text-xs text-text-muted', className)}
    >
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.href}-${idx}`} className="flex items-center gap-2">
              {idx > 0 && (
                <span aria-hidden="true" className="text-text-muted/60">
                  /
                </span>
              )}
              {isLast ? (
                <span
                  aria-current="page"
                  className="font-medium text-foreground truncate max-w-[260px]"
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  href={item.href}
                  className="transition-colors hover:text-foreground whitespace-nowrap"
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
