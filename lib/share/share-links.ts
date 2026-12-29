export type SharePlatformId =
  | 'facebook'
  | 'x'
  | 'threads'
  | 'linkedin'
  | 'telegram'
  | 'whatsapp'
  | 'reddit'
  | 'pinterest'
  | 'email';

export interface SharePayload {
  url: string;
  title: string;
  description?: string;
  imageUrl?: string;
  brandName?: string;
}

export interface SharePlatformLink {
  id: SharePlatformId;
  label: string;
  href: string;
  isMailto?: boolean;
}

/**
 * Resolves a safe absolute HTTP(S) URL for sharing from either a full URL
 * or a site-relative path (`/...`). Rejects unsafe protocols.
 */
export function resolveAbsoluteShareUrl(
  input: string | undefined | null,
  origin?: string
): string {
  if (!input || typeof input !== 'string') return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.username || parsed.password) return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    const cleanOrigin = (origin ?? '').trim().replace(/\/+$/, '');
    if (!cleanOrigin) return trimmed;
    try {
      const parsed = new URL(`${cleanOrigin}${trimmed}`);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return '';
      }
      return parsed.toString();
    } catch {
      return '';
    }
  }

  return '';
}

export function truncateShareText(text: string, maxLength = 220): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

/**
 * Formats a clean, ready-to-paste social post caption (Title, description,
 * and canonical link) for Threads, WhatsApp, Zalo, Facebook Groups, and Email.
 */
export function formatSharePostText(payload: SharePayload): string {
  const title = payload.title.trim();
  const description = payload.description
    ? truncateShareText(payload.description, 220)
    : '';
  const url = payload.url.trim();
  const brand = payload.brandName?.trim();

  const lines: string[] = [];
  if (title) {
    lines.push(
      brand && !title.toLowerCase().includes(brand.toLowerCase())
        ? `${title} — ${brand}`
        : title
    );
  }
  if (description && description !== title) {
    lines.push(description);
  }
  if (url) {
    lines.push(url);
  }
  return lines.join('\n\n');
}

/**
 * Builds official web share/composer URLs for major social & messaging platforms.
 * All URLs use HTTPS (except `mailto:`) and safely URL-encode user/CMS values.
 */
export function buildSharePlatformLinks(
  payload: SharePayload
): SharePlatformLink[] {
  const url = payload.url.trim();
  const title = payload.title.trim();
  const description = payload.description
    ? truncateShareText(payload.description, 200)
    : '';
  const postText = formatSharePostText(payload);
  const shortLine = description ? `${title} — ${description}` : title;
  const encUrl = encodeURIComponent(url);
  const encTitle = encodeURIComponent(title);
  const encShort = encodeURIComponent(truncateShareText(shortLine, 240));
  const encPost = encodeURIComponent(postText);

  const links: SharePlatformLink[] = [
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encUrl}&quote=${encShort}`,
    },
    {
      id: 'x',
      label: 'X (Twitter)',
      href: `https://twitter.com/intent/tweet?url=${encUrl}&text=${encShort}`,
    },
    {
      id: 'threads',
      label: 'Threads',
      href: `https://www.threads.net/intent/post?text=${encPost}`,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}`,
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encUrl}&text=${encShort}`,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encPost}`,
    },
    {
      id: 'reddit',
      label: 'Reddit',
      href: `https://www.reddit.com/submit?url=${encUrl}&title=${encTitle}`,
    },
  ];

  const safeImage = resolveAbsoluteShareUrl(payload.imageUrl);
  if (safeImage && /^https?:\/\//i.test(safeImage)) {
    links.push({
      id: 'pinterest',
      label: 'Pinterest',
      href: `https://pinterest.com/pin/create/button/?url=${encUrl}&media=${encodeURIComponent(
        safeImage
      )}&description=${encShort}`,
    });
  }

  links.push({
    id: 'email',
    label: 'Email',
    href: `mailto:?subject=${encTitle}&body=${encPost}`,
    isMailto: true,
  });

  return links;
}
