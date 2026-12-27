import type { PublicProductAttributeDTO } from '@/lib/api/schemas';
import {
  formatAttributeGroupLabel,
  formatAttributeKeyLabel,
  type DisplayLocale,
} from '@/lib/storefront/display-labels';

export function ProductAttributeList({
  attributes,
  locale = 'vi',
}: {
  attributes: PublicProductAttributeDTO[];
  locale?: DisplayLocale;
}) {
  if (!attributes.length) return null;

  const grouped = new Map<string, PublicProductAttributeDTO[]>();
  for (const attr of attributes) {
    const groupName = formatAttributeGroupLabel(attr.group, locale);
    const existing = grouped.get(groupName) ?? [];
    existing.push(attr);
    grouped.set(groupName, existing);
  }

  return (
    <div className="space-y-6">
      {Array.from(grouped.entries()).map(([groupName, rows]) => (
        <div key={groupName} className="space-y-2.5">
          <h3 className="text-xs font-semibold tracking-wide text-text-muted">
            {groupName}
          </h3>
          <dl className="divide-y divide-border rounded-xl border border-border bg-elevated">
            {rows.map((row) => (
              <div
                key={`${groupName}-${row.label}`}
                className="grid grid-cols-1 gap-1 px-4 py-3 text-sm sm:grid-cols-12 sm:gap-4"
              >
                <dt className="text-text-secondary sm:col-span-5">
                  {formatAttributeKeyLabel(row.label, locale)}
                </dt>
                <dd className="font-medium text-foreground tm-tabular sm:col-span-7">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
