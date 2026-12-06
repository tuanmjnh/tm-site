import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CmsBlockSchema } from '@/lib/api/schemas';
import { RichContentRenderer } from '@/components/content/rich-content-renderer';
import { Button } from '@/components/ui/button';

export function SectionRegistry({ blocks }: { blocks: unknown[] }) {
  if (!blocks || blocks.length === 0) return null;

  return (
    <div className="space-y-8">
      {blocks.map((rawBlock, idx) => {
        const parsed = CmsBlockSchema.safeParse(rawBlock);
        if (!parsed.success) {
          // Unknown or malformed CMS blocks fail safely without crashing SSR
          return null;
        }

        const block = parsed.data;
        switch (block.type) {
          case 'rich_text':
            return (
              <section key={block.id || idx} className="space-y-3">
                {block.heading && (
                  <h2 className="text-xl font-semibold tracking-tight text-foreground">
                    {block.heading}
                  </h2>
                )}
                <RichContentRenderer html={block.html} />
              </section>
            );

          case 'spec_list':
            return (
              <section
                key={block.id || idx}
                className="tm-bento-surface rounded-xl p-6 space-y-4"
              >
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  {block.heading}
                </h2>
                <dl className="divide-y divide-border">
                  {block.items.map((item) => (
                    <div
                      key={item.label}
                      className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                    >
                      <dt className="text-text-secondary">{item.label}</dt>
                      <dd className="font-mono font-medium text-foreground tm-tabular">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            );

          case 'callout':
            return (
              <section
                key={block.id || idx}
                className="tm-bento-surface flex flex-col gap-4 rounded-xl p-6 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-foreground">
                    {block.title}
                  </h2>
                  <p className="max-w-xl text-sm text-text-secondary">
                    {block.body}
                  </p>
                </div>
                {block.actionLabel && block.actionHref && (
                  <Button asChild variant="default" className="shrink-0">
                    <Link href={block.actionHref}>
                      <span>{block.actionLabel}</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </section>
            );

          default:
            return null;
        }
      })}
    </div>
  );
}
