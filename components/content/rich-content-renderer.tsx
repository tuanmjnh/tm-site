import { sanitizeRichHtml } from '@/lib/sanitize/html';
import { cn } from '@/lib/utils';

export function RichContentRenderer({
  html,
  className,
}: {
  html?: string;
  className?: string;
}) {
  if (!html) return null;
  const cleanHtml = sanitizeRichHtml(html);

  return (
    <div
      className={cn(
        'prose prose-neutral dark:prose-invert max-w-none prose-headings:font-semibold prose-headings:tracking-tight prose-p:leading-relaxed prose-p:text-text-secondary prose-li:text-text-secondary prose-a:text-primary prose-a:underline-offset-4 prose-blockquote:border-border-strong prose-blockquote:text-foreground',
        className
      )}
      dangerouslySetInnerHTML={{ __html: cleanHtml }}
    />
  );
}
