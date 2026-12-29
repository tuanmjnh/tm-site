export interface ExtractedFaqItem {
  id: string;
  question: string;
  answer: string;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
};

function decodeHtmlEntities(raw: string): string {
  return raw.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (full, entity: string) => {
      if (entity.startsWith('#x') || entity.startsWith('#X')) {
        const code = Number.parseInt(entity.slice(2), 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : full;
      }
      if (entity.startsWith('#')) {
        const code = Number.parseInt(entity.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : full;
      }
      return NAMED_ENTITIES[entity.toLowerCase()] ?? full;
    }
  );
}

function toPlainText(htmlFragment: string): string {
  return decodeHtmlEntities(htmlFragment.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Safely extracts plain-text question/answer pairs from the CMS FAQ page HTML
 * (`<h3>Question</h3><p>Answer</p>`). Output is plain text only so React
 * renders it safely without raw HTML injection.
 */
export function extractFaqItemsFromHtml(
  html: string | null | undefined,
  maxItems = 5
): ExtractedFaqItem[] {
  if (!html || maxItems <= 0) return [];
  const items: ExtractedFaqItem[] = [];
  const pairRegex = /<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
  let match: RegExpExecArray | null;

  while ((match = pairRegex.exec(html)) !== null && items.length < maxItems) {
    const question = toPlainText(match[1]);
    const answer = toPlainText(match[2]);
    if (question && answer) {
      items.push({
        id: `faq-${items.length + 1}`,
        question,
        answer,
      });
    }
  }

  return items;
}
