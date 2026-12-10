/**
 * Strict allowlist HTML sanitizer for CMS rich content.
 * Supports multi-format editorial elements (headings with safe IDs, tables, figures, images)
 * while stripping dangerous tags, event handlers, inline styles, and unsafe URL schemes.
 */

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'hr',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'strong',
  'b',
  'em',
  'i',
  'blockquote',
  'code',
  'pre',
  'a',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'figure',
  'figcaption',
  'img',
]);

const STRIP_WITH_CONTENT =
  /<(script|style|iframe|object|embed|noscript|svg|math|form|textarea)[^>]*>[\s\S]*?<\/\1>/gi;

function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

function isSafeImageSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function extractAttr(rawAttrs: string, name: string): string {
  const re = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\\x60]+))`,
    'i'
  );
  const match = rawAttrs.match(re);
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? '';
}

export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml) return '';

  const withoutDangerous = rawHtml
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(STRIP_WITH_CONTENT, '');

  return withoutDangerous.replace(
    /<\/?([a-zA-Z0-9-]+)([^>]*)>/g,
    (match, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        return '';
      }

      const isClosing = match.startsWith('</');
      if (isClosing) {
        return `</${tag}>`;
      }

      if (tag === 'br' || tag === 'hr') {
        return `<${tag} />`;
      }

      if (tag === 'h2' || tag === 'h3' || tag === 'h4') {
        const rawId = extractAttr(rawAttrs, 'id').trim();
        if (rawId && /^[a-z0-9-]+$/i.test(rawId)) {
          return `<${tag} id="${escapeAttr(rawId)}">`;
        }
        return `<${tag}>`;
      }

      if (tag === 'img') {
        const rawSrc = extractAttr(rawAttrs, 'src');
        if (!isSafeImageSrc(rawSrc)) return '';
        const rawAlt = extractAttr(rawAttrs, 'alt').slice(0, 200);
        return `<img src="${escapeAttr(rawSrc)}" alt="${escapeAttr(
          rawAlt
        )}" loading="lazy" referrerpolicy="no-referrer" class="rounded-lg border border-border" />`;
      }

      if (tag === 'a') {
        const rawHref = extractAttr(rawAttrs, 'href');
        if (isSafeHref(rawHref)) {
          const escapedHref = escapeAttr(rawHref);
          const isExternal = /^https?:\/\//i.test(rawHref);
          return isExternal
            ? `<a href="${escapedHref}" target="_blank" rel="noopener noreferrer">`
            : `<a href="${escapedHref}">`;
        }
        return '<a>';
      }

      return `<${tag}>`;
    }
  );
}

export const sanitizeHtmlFragment = sanitizeRichHtml;
