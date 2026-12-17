import { removeVietnameseAccents } from '@tuanmjnh/tm-core';
import { sanitizeRichHtml } from '../sanitize/html.ts';

export interface EditorialHeading {
  id: string;
  label: string;
  level: 2 | 3;
}

function slugifyHeading(text: string, index: number): string {
  const ascii = removeVietnameseAccents(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 64);
  return ascii ? `sec-${index}-${ascii}` : `sec-${index}`;
}

/**
 * Sanitizes CMS HTML and guarantees every <h2> and <h3> has a clean, unique `id`
 * so the Table of Contents works reliably even when CMS editors omit explicit heading IDs.
 */
export function prepareEditorialHtml(rawHtml?: string): {
  html: string;
  headings: EditorialHeading[];
} {
  if (!rawHtml) {
    return { html: '', headings: [] };
  }

  const sanitized = sanitizeRichHtml(rawHtml);
  const headings: EditorialHeading[] = [];
  const usedIds = new Set<string>();
  let seq = 0;

  const html = sanitized.replace(
    /<h([23])([^>]*)>([\s\S]*?)<\/h\1>/gi,
    (_match, rawLevel: string, rawAttrs: string, innerHtml: string) => {
      const level = rawLevel === '3' ? 3 : 2;
      const label = innerHtml
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+/g, ' ')
        .trim();

      if (!label) {
        return `<h${level}${rawAttrs}>${innerHtml}</h${level}>`;
      }

      seq += 1;
      const existingIdMatch = /\bid=["']([a-z0-9-]+)["']/i.exec(rawAttrs);
      let resolvedId = existingIdMatch?.[1] ?? slugifyHeading(label, seq);
      while (usedIds.has(resolvedId)) {
        resolvedId = `${resolvedId}-${seq}`;
      }
      usedIds.add(resolvedId);

      headings.push({
        id: resolvedId,
        label,
        level,
      });

      return `<h${level} id="${resolvedId}">${innerHtml}</h${level}>`;
    }
  );

  return { html, headings };
}
